import { Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';

export interface SendResult {
  ok: boolean;
  response?: unknown;
  costUGX?: number;
  error?: string;
  /** false = the provider rejected the request; retrying will not help. */
  retryable?: boolean;
}

export interface SmsProvider {
  send(to: string, message: string): Promise<SendResult>;
}

/** Development: prints the SMS to the API log. */
export class ConsoleSmsProvider implements SmsProvider {
  private readonly logger = new Logger('SMS');
  async send(to: string, message: string): Promise<SendResult> {
    this.logger.log(`📱 SMS to ${to}: ${message}`);
    return { ok: true, response: { console: true } };
  }
}

/**
 * EgoSMS (Pahappa) Comms API — POST https://comms.egosms.co/api/v1/json/ (developers.pahappa.com).
 * Body: { method: "SendSms", userdata: { username, password }, msgdata: [{ number, message, senderid, priority }] }.
 * Numbers without "+". Always HTTP 200; check body Status === "OK" (Cost, MsgFollowUpUniqueCode) or "Failed" (Message).
 */
export class EgoSmsProvider implements SmsProvider {
  constructor(private readonly fetcher: typeof fetch = fetch) {}

  async send(to: string, message: string): Promise<SendResult> {
    const body = {
      method: 'SendSms',
      userdata: { username: env.EGOSMS_USERNAME, password: env.EGOSMS_PASSWORD },
      msgdata: [
        {
          number: to.replace(/^\+/, ''),
          message,
          senderid: (env.EGOSMS_SENDER_ID ?? '').slice(0, 11) || undefined,
          priority: 0,
        },
      ],
    };
    let res: Response;
    try {
      res = await this.fetcher(env.EGOSMS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (e) {
      return { ok: false, error: `Network error: ${(e as Error).message}`, retryable: true };
    }
    if (res.status >= 500) return { ok: false, error: `HTTP ${res.status}`, retryable: true };
    const json = (await res.json().catch(() => ({}))) as { Status?: string; Message?: string; Cost?: number };
    if (json.Status === 'OK')
      return {
        ok: true,
        response: json,
        costUGX: json.Cost !== undefined ? Math.round(Number(json.Cost)) : undefined,
      };
    return { ok: false, response: json, error: json.Message ?? 'EgoSMS send failed', retryable: false };
  }
}

export function createSmsProvider(): SmsProvider {
  return env.SMS_PROVIDER === 'egosms' ? new EgoSmsProvider() : new ConsoleSmsProvider();
}

export interface EmailProvider {
  send(to: string, subject: string, html: string): Promise<SendResult>;
}

/** SMTP via Nodemailer: Mailpit in development, Brevo (smtp-relay.brevo.com:587) in production. */
export class SmtpEmailProvider implements EmailProvider {
  private readonly transporter: Transporter;
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  async send(to: string, subject: string, html: string): Promise<SendResult> {
    try {
      const info = await this.transporter.sendMail({ from: env.EMAIL_FROM, to, subject, html });
      return { ok: true, response: { messageId: info.messageId } };
    } catch (e) {
      return { ok: false, error: (e as Error).message, retryable: true };
    }
  }
}
