import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import type { NotificationChannel } from '@edu/db';
import { Queue } from 'bullmq';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import {
  createSmsProvider,
  createWhatsAppProvider,
  EmailProvider,
  emailReady,
  SmsProvider,
  SmtpEmailProvider,
  whatsappReady,
  type WhatsAppMessage,
  type WhatsAppProvider,
} from './providers';
import { escapeHtml, renderEmail, TEMPLATES, type TemplateData, type TemplateName } from './templates';

export const NOTIFY_QUEUE = 'notifications';
export type Channel = 'sms' | 'email' | 'inApp' | 'whatsapp';

/**
 * School and institution teams get their notices by WhatsApp + in-app instead of email / SMS (owner, 2026-12-11),
 * whenever the template has a WhatsApp version and WhatsApp is set up. Everyone else keeps the asked channels.
 */
export function routeChannels(
  wanted: Channel[],
  opts: { team: boolean; hasWhatsApp: boolean; ready: boolean },
) {
  if (!opts.team || !opts.hasWhatsApp || !opts.ready)
    return wanted.filter((c) => c !== 'whatsapp' || opts.ready);
  const out = wanted.filter((c) => c === 'inApp' || c === 'whatsapp');
  if (!out.includes('whatsapp') && wanted.some((c) => c === 'sms' || c === 'email')) out.push('whatsapp');
  return out;
}

export interface SendInput {
  userId?: string;
  phone?: string;
  email?: string;
  template: TemplateName;
  data?: TemplateData;
  /** Defaults to every channel the template supports. */
  channels?: Channel[];
}

export function redisConnection() {
  const u = new URL(env.REDIS_URL);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    password: u.password || undefined,
    maxRetriesPerRequest: null,
  };
}

@Injectable()
export class NotificationService implements OnModuleDestroy {
  private readonly logger = new Logger(NotificationService.name);
  private queue?: Queue;
  sms: SmsProvider = createSmsProvider();
  email: EmailProvider = new SmtpEmailProvider();
  whatsapp: WhatsAppProvider = createWhatsAppProvider();

  constructor(private readonly prisma: PrismaService) {
    if (env.QUEUE_MODE === 'redis') {
      this.queue = new Queue(NOTIFY_QUEUE, { connection: redisConnection() });
    }
  }

  async onModuleDestroy() {
    await this.queue?.close();
  }

  /**
   * Queue a notification. Never throws and never waits for SMS/email delivery.
   * In-app notifications are written immediately; SMS/email become NotificationLog rows + BullMQ jobs.
   */
  async send(input: SendInput): Promise<void> {
    try {
      const tpl = TEMPLATES[input.template] as (typeof TEMPLATES)[TemplateName] & Record<string, unknown>;
      const data = input.data ?? {};
      let { phone, email } = input;
      let team = false;
      if (input.userId) {
        const u = await this.prisma.user.findUnique({
          where: { id: input.userId },
          select: { phone: true, email: true, memberships: { select: { id: true }, take: 1 } },
        });
        phone ??= u?.phone;
        email ??= u?.email ?? undefined;
        team = Boolean(u?.memberships.length);
      }
      const wanted = routeChannels(input.channels ?? (['sms', 'email', 'inApp'] as Channel[]), {
        team,
        hasWhatsApp: 'whatsapp' in tpl && Boolean(tpl.whatsapp),
        ready: whatsappReady(),
      });

      if (wanted.includes('inApp') && 'inApp' in tpl && tpl.inApp && input.userId) {
        const n = (tpl.inApp as (d: TemplateData) => { title: string; body: string; link?: string })(data);
        await this.prisma.notification.create({ data: { userId: input.userId, type: input.template, ...n } });
      }
      const jobs: { channel: NotificationChannel; to: string }[] = [];
      if (env.SMS_ENABLED && wanted.includes('sms') && 'sms' in tpl && tpl.sms && phone)
        jobs.push({ channel: 'SMS', to: phone });
      if (emailReady() && wanted.includes('email') && 'email' in tpl && tpl.email && email)
        jobs.push({ channel: 'EMAIL', to: email });
      if (wanted.includes('whatsapp') && 'whatsapp' in tpl && tpl.whatsapp && phone)
        jobs.push({ channel: 'WHATSAPP', to: phone });

      for (const j of jobs) await this.enqueue(input.userId, j.channel, j.to, input.template, data);
    } catch (e) {
      this.logger.error(`Failed to queue ${input.template}: ${(e as Error).message}`);
    }
  }

  /** A page that nobody manages yet got a message or an application: the super admin sees it in the dashboard. */
  async tellAdmins(
    template: TemplateName,
    data: TemplateData,
    channels: Channel[] = ['inApp'],
  ): Promise<void> {
    const admins = await this.prisma.user.findMany({
      where: { role: 'SUPER_ADMIN', status: 'ACTIVE' },
      select: { id: true },
    });
    for (const a of admins) await this.send({ userId: a.id, template, data, channels });
  }

  private async enqueue(
    userId: string | undefined,
    channel: NotificationChannel,
    to: string,
    template: TemplateName,
    data: TemplateData,
  ) {
    const log = await this.prisma.notificationLog.create({
      data: { userId, channel, to, template, providerResponse: { data: redact(data) } },
    });
    // Sign-in codes are sent from here at once, not through the worker: the worker also runs the image AI and
    // can be busy for seconds (owner, 2026-12-18: "sms take longer to come"). A failed try goes to the queue.
    if (this.queue && URGENT.has(template)) {
      void this.deliver(log.id, data, 1, 3).catch((e: Error) => {
        this.logger.warn(`Instant send failed (${e.message}); queued for retry`);
        return this.queue
          ?.add(
            'deliver',
            { logId: log.id, data },
            {
              attempts: 2,
              delay: 3000,
              backoff: { type: 'fixed', delay: 5000 },
              removeOnComplete: 1000,
              removeOnFail: 5000,
            },
          )
          .catch((err: Error) => this.logger.error(`Queue failed: ${err.message}`));
      });
      return;
    }
    if (this.queue) {
      await this.queue.add(
        'deliver',
        { logId: log.id, data },
        {
          attempts: 3,
          backoff: { type: 'exponential', delay: 5000 },
          removeOnComplete: 1000,
          removeOnFail: 5000,
        },
      );
    } else {
      await this.deliver(log.id, data, 1, 1);
    }
  }

  /** Deliver one queued message (called by the worker). Throws on retryable failure so BullMQ retries. */
  async deliver(logId: string, data: TemplateData, attempt: number, maxAttempts: number) {
    const log = await this.prisma.notificationLog.findUnique({ where: { id: logId } });
    if (!log || log.status === 'SENT') return;
    const tpl = TEMPLATES[log.template as TemplateName] as Record<string, unknown>;
    let result;
    if (log.channel === 'SMS') {
      const text = (tpl.sms as (d: TemplateData) => string)(data);
      result = await this.sms.send(log.to, text);
    } else if (log.channel === 'WHATSAPP') {
      result = await this.whatsapp.send(log.to, (tpl.whatsapp as (d: TemplateData) => WhatsAppMessage)(data));
    } else {
      const email = tpl.email as (d: TemplateData) => {
        subject: string;
        heading: string;
        body: string;
        cta?: { label: string; href: string };
      };
      const e = email(data);
      // What people typed (names, messages) is shown as text in the mail, never as HTML.
      const { heading, body } = email(escapeHtml(data));
      result = await this.email.send(log.to, e.subject, renderEmail({ heading, body, cta: e.cta }));
    }
    const final = result.ok || result.retryable === false || attempt >= maxAttempts;
    await this.prisma.notificationLog.update({
      where: { id: logId },
      data: {
        attempts: { increment: 1 },
        status: result.ok ? 'SENT' : final ? 'FAILED' : 'QUEUED',
        sentAt: result.ok ? new Date() : undefined,
        providerResponse: (result.response ?? undefined) as object | undefined,
        error: result.error ?? null,
        costUGX: result.costUGX,
      },
    });
    // A WhatsApp alert that cannot be delivered (number not on WhatsApp, template not approved…) goes by SMS.
    if (!result.ok && final && log.channel === 'WHATSAPP' && tpl.sms && env.SMS_ENABLED)
      await this.enqueue(log.userId ?? undefined, 'SMS', log.to, log.template as TemplateName, data);
    if (!result.ok && !final) throw new Error(result.error ?? 'Delivery failed');
  }
}

/** Messages someone is waiting for on the screen right now. */
const URGENT = new Set<TemplateName>(['otp']);

/** Never store OTP codes or reset tokens in logs. */
function redact(d: TemplateData): TemplateData {
  const copy = { ...d };
  if ('code' in copy) copy.code = '••••••';
  return copy;
}
