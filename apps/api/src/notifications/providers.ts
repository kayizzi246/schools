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
 * EgoSMS (Pahappa) — POST EGOSMS_URL. Accounts live on one of two systems with the same request format: www.egosms.co
 * (ours) or comms.egosms.co. The wrong one answers "Wrong Username or Password."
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
          senderid: env.EGOSMS_SENDER_ID.slice(0, 11) || undefined,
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

/** One WhatsApp template message: the approved template's name, its body values in order, and the button link. */
export interface WhatsAppMessage {
  /** Template name exactly as approved in WhatsApp Manager (docs/WHATSAPP.md). */
  template: string;
  /** Values for {{1}}, {{2}}… in the template body. */
  params: string[];
  /** Dynamic part of the template's URL button (the button URL ends in {{1}}), e.g. "dashboard/school/enquiries/x". */
  button?: string;
  /** Plain-text preview: what the console provider prints and what the log keeps. */
  preview: string;
}

export interface WhatsAppProvider {
  send(to: string, message: WhatsAppMessage): Promise<SendResult>;
}

/** Development: prints the WhatsApp message to the API log. */
export class ConsoleWhatsAppProvider implements WhatsAppProvider {
  private readonly logger = new Logger('WhatsApp');
  async send(to: string, m: WhatsAppMessage): Promise<SendResult> {
    this.logger.log(`🟢 WhatsApp to ${to} [${m.template}]: ${m.preview}`);
    return { ok: true, response: { console: true } };
  }
}

/** WhatsApp text parameters may not contain new lines, tabs or more than 4 spaces in a row, max 1024 chars. */
const waText = (v: string) =>
  v
    .replace(/[\n\t]+/g, ' ')
    .replace(/ {4,}/g, '   ')
    .slice(0, 1000) || '-';

/**
 * Meta WhatsApp Cloud API: POST https://graph.facebook.com/<version>/<phone-number-id>/messages, Bearer token.
 * Business-started messages must use an approved template. Numbers in international form without "+".
 * Errors: 4xx = our request or the number is wrong (no retry, except 429 rate limit); 5xx / network = retry.
 */
export class CloudWhatsAppProvider implements WhatsAppProvider {
  constructor(private readonly fetcher: typeof fetch = fetch) {}

  async send(to: string, m: WhatsAppMessage): Promise<SendResult> {
    const components: object[] = [
      { type: 'body', parameters: m.params.map((p) => ({ type: 'text', text: waText(p) })) },
    ];
    if (m.button)
      components.push({
        type: 'button',
        sub_type: 'url',
        index: '0',
        parameters: [{ type: 'text', text: m.button.replace(/^\//, '') }],
      });
    const body = {
      messaging_product: 'whatsapp',
      to: to.replace(/\D/g, ''),
      type: 'template',
      template: { name: m.template, language: { code: env.WHATSAPP_LANG }, components },
    };
    let res: Response;
    try {
      res = await this.fetcher(
        `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.WHATSAPP_TOKEN}` },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(15_000),
        },
      );
    } catch (e) {
      return { ok: false, error: `Network error: ${(e as Error).message}`, retryable: true };
    }
    const json = (await res.json().catch(() => ({}))) as {
      messages?: { id: string }[];
      error?: { message?: string; code?: number };
    };
    if (res.ok && json.messages?.length) return { ok: true, response: json };
    const error = json.error?.message ?? `HTTP ${res.status}`;
    return { ok: false, response: json, error, retryable: res.status >= 500 || res.status === 429 };
  }
}

/** Email can be sent: always in development (Mailpit), in production only with a real mail server. */
export function emailReady() {
  return env.NODE_ENV !== 'production' || env.SMTP_HOST !== 'localhost';
}

/** WhatsApp can be used: in development (console), in production only with a token and number id. */
export function whatsappReady() {
  if (env.WHATSAPP_PROVIDER === 'console') return env.NODE_ENV !== 'production';
  return Boolean(env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID);
}

export function createWhatsAppProvider(): WhatsAppProvider {
  return env.WHATSAPP_PROVIDER === 'cloud' ? new CloudWhatsAppProvider() : new ConsoleWhatsAppProvider();
}
