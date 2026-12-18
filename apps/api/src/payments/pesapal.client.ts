import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { env } from '../config/env';

/**
 * Pesapal API 3.0 (https://developer.pesapal.com/how-to-integrate/e-commerce/api-30-json/api-reference).
 *  - POST /api/Auth/RequestToken            → bearer token (valid 5 minutes)
 *  - POST /api/URLSetup/RegisterIPN         → ipn_id (once per environment: scripts/pesapal-register-ipn.mjs)
 *  - POST /api/Transactions/SubmitOrderRequest → order_tracking_id + redirect_url (hosted checkout: MoMo + card)
 *  - GET  /api/Transactions/GetTransactionStatus?orderTrackingId=…
 *    status_code: 0 INVALID, 1 COMPLETED, 2 FAILED, 3 REVERSED
 *
 * PESAPAL_ENV=mock replaces Pesapal with an in-process fake (development and tests): the "checkout" is a page in
 * our web app (/payments/mock) whose buttons call POST /payments/mock/:trackingId.
 */
export interface SubmitOrder {
  merchantRef: string;
  amountUGX: number;
  description: string;
  callbackUrl: string;
  customer: { phone: string; email?: string | null; firstName: string; lastName: string };
}
export interface PesapalStatus {
  status: 'COMPLETED' | 'FAILED' | 'REVERSED' | 'INVALID' | 'PENDING';
  statusCode: number | null;
  amount: number;
  currency: string;
  method: string | null;
  confirmationCode: string | null;
  merchantRef: string | null;
  raw: unknown;
}
export abstract class PesapalClient {
  abstract submitOrder(o: SubmitOrder): Promise<{ trackingId: string; redirectUrl: string }>;
  abstract getStatus(trackingId: string): Promise<PesapalStatus>;
}

const BASE = { sandbox: 'https://cybqa.pesapal.com/pesapalv3', live: 'https://pay.pesapal.com/v3' } as const;

/** Maps Pesapal's answer to our status. Only 1/2/3 are final; anything else means "not paid yet". */
export function mapStatus(
  code: number | null | undefined,
  description?: string | null,
): PesapalStatus['status'] {
  if (code === 1) return 'COMPLETED';
  if (code === 2) return 'FAILED';
  if (code === 3) return 'REVERSED';
  if (/pending/i.test(description ?? '')) return 'PENDING';
  return code === 0 ? 'INVALID' : 'PENDING';
}

@Injectable()
export class HttpPesapalClient extends PesapalClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Pesapal');
  private token?: { value: string; until: number };
  private pending?: Promise<string>;
  private warmer?: ReturnType<typeof setInterval>;

  /**
   * A token is always ready, so "Pay" goes straight to the order request instead of logging in to Pesapal first
   * (owner, 2026-12-18: "make the payments very fast"). Tokens last 5 minutes; a fresh one every 3.5.
   */
  onModuleInit() {
    if (!env.PESAPAL_CONSUMER_KEY || !env.PESAPAL_CONSUMER_SECRET || env.NODE_ENV === 'test') return;
    const warm = () =>
      this.getToken(true).catch((e: Error) => this.logger.warn(`Token warm-up failed: ${e.message}`));
    void warm();
    this.warmer = setInterval(() => void warm(), 3.5 * 60_000);
    this.warmer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.warmer);
  }

  private get base() {
    return `${BASE[env.PESAPAL_ENV === 'live' ? 'live' : 'sandbox']}/api`;
  }

  private async call<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    if (auth) headers.Authorization = `Bearer ${await this.getToken()}`;
    const res = await fetch(`${this.base}${path}`, { ...init, headers, signal: AbortSignal.timeout(20_000) });
    const body = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } | null };
    if (!res.ok || (body.error && body.error.message)) {
      this.logger.error(`Pesapal ${path} failed: ${res.status} ${JSON.stringify(body.error ?? body)}`);
      throw new ServiceUnavailableException('The payment service is not available. Please try again.');
    }
    return body;
  }

  private async getToken(fresh = false): Promise<string> {
    if (!fresh && this.token && this.token.until > Date.now() + 30_000) return this.token.value;
    // Several payments at once share one token request.
    this.pending ??= this.requestToken().finally(() => (this.pending = undefined));
    return this.pending;
  }

  private async requestToken(): Promise<string> {
    if (!env.PESAPAL_CONSUMER_KEY || !env.PESAPAL_CONSUMER_SECRET)
      throw new ServiceUnavailableException('Payments are not configured');
    const r = await this.call<{ token: string; expiryDate: string }>(
      '/Auth/RequestToken',
      {
        method: 'POST',
        body: JSON.stringify({
          consumer_key: env.PESAPAL_CONSUMER_KEY,
          consumer_secret: env.PESAPAL_CONSUMER_SECRET,
        }),
      },
      false,
    );
    this.token = { value: r.token, until: Math.min(Date.parse(r.expiryDate) || 0, Date.now() + 4 * 60_000) };
    return r.token;
  }

  async submitOrder(o: SubmitOrder) {
    if (!env.PESAPAL_IPN_ID)
      throw new ServiceUnavailableException('Payments are not configured (IPN id missing)');
    const r = await this.call<{ order_tracking_id: string; redirect_url: string }>(
      '/Transactions/SubmitOrderRequest',
      {
        method: 'POST',
        body: JSON.stringify({
          id: o.merchantRef,
          currency: 'UGX',
          amount: o.amountUGX,
          description: o.description.slice(0, 100),
          callback_url: o.callbackUrl,
          notification_id: env.PESAPAL_IPN_ID,
          billing_address: {
            phone_number: o.customer.phone.replace(/^\+/, ''),
            email_address: o.customer.email ?? '',
            country_code: 'UG',
            first_name: o.customer.firstName,
            last_name: o.customer.lastName,
          },
        }),
      },
    );
    return { trackingId: r.order_tracking_id, redirectUrl: r.redirect_url };
  }

  async getStatus(trackingId: string): Promise<PesapalStatus> {
    const r = await this.call<{
      status_code: number | null;
      payment_status_description: string | null;
      amount: number;
      currency: string;
      payment_method: string | null;
      confirmation_code: string | null;
      merchant_reference: string | null;
    }>(`/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(trackingId)}`, {
      method: 'GET',
    });
    return {
      status: mapStatus(r.status_code, r.payment_status_description),
      statusCode: r.status_code,
      amount: Math.round(Number(r.amount) || 0),
      currency: r.currency ?? 'UGX',
      method: r.payment_method,
      confirmationCode: r.confirmation_code,
      merchantRef: r.merchant_reference,
      raw: r,
    };
  }
}

/** In-process fake Pesapal. State lives in memory: fine for one dev/test process, never used in production. */
@Injectable()
export class MockPesapalClient extends PesapalClient {
  private readonly orders = new Map<
    string,
    { merchantRef: string; amount: number; status: PesapalStatus['status']; method: string | null }
  >();

  async submitOrder(o: SubmitOrder) {
    const trackingId = `mock-${o.merchantRef}`;
    this.orders.set(trackingId, {
      merchantRef: o.merchantRef,
      amount: o.amountUGX,
      status: 'PENDING',
      method: null,
    });
    const web = env.WEB_ORIGIN.split(',')[0]!;
    const q = new URLSearchParams({
      tracking: trackingId,
      ref: o.merchantRef,
      amount: String(o.amountUGX),
      callback: o.callbackUrl,
    });
    return { trackingId, redirectUrl: `${web}/payments/mock?${q}` };
  }

  /** What the mock checkout page (or a test) does: the customer pays or fails. amount lets tests simulate a mismatch. */
  settle(trackingId: string, result: 'COMPLETED' | 'FAILED' | 'REVERSED', amount?: number) {
    const o = this.orders.get(trackingId);
    if (!o) return false;
    o.status = result;
    o.method = result === 'COMPLETED' ? 'MTN Mobile Money (mock)' : null;
    if (amount !== undefined) o.amount = amount;
    return true;
  }

  async getStatus(trackingId: string): Promise<PesapalStatus> {
    const o = this.orders.get(trackingId);
    const code = { COMPLETED: 1, FAILED: 2, REVERSED: 3, INVALID: 0, PENDING: null }[o?.status ?? 'INVALID'];
    return {
      status: o?.status ?? 'INVALID',
      statusCode: code,
      amount: o?.amount ?? 0,
      currency: 'UGX',
      method: o?.method ?? null,
      confirmationCode: o?.status === 'COMPLETED' ? `MOCK${trackingId.slice(-6).toUpperCase()}` : null,
      merchantRef: o?.merchantRef ?? null,
      raw: { mock: true, ...o },
    };
  }
}
