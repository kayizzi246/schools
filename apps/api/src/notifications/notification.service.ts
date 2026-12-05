import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import type { NotificationChannel } from '@edu/db';
import { Queue } from 'bullmq';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { createSmsProvider, EmailProvider, SmsProvider, SmtpEmailProvider } from './providers';
import { renderEmail, TEMPLATES, type TemplateData, type TemplateName } from './templates';

export const NOTIFY_QUEUE = 'notifications';
export type Channel = 'sms' | 'email' | 'inApp';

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
      if (input.userId && (!phone || !email)) {
        const u = await this.prisma.user.findUnique({
          where: { id: input.userId },
          select: { phone: true, email: true },
        });
        phone ??= u?.phone;
        email ??= u?.email ?? undefined;
      }
      const wanted = input.channels ?? (['sms', 'email', 'inApp'] as Channel[]);

      if (wanted.includes('inApp') && 'inApp' in tpl && tpl.inApp && input.userId) {
        const n = (tpl.inApp as (d: TemplateData) => { title: string; body: string; link?: string })(data);
        await this.prisma.notification.create({ data: { userId: input.userId, type: input.template, ...n } });
      }
      const jobs: { channel: NotificationChannel; to: string }[] = [];
      if (wanted.includes('sms') && 'sms' in tpl && tpl.sms && phone)
        jobs.push({ channel: 'SMS', to: phone });
      if (wanted.includes('email') && 'email' in tpl && tpl.email && email)
        jobs.push({ channel: 'EMAIL', to: email });

      for (const j of jobs) {
        const log = await this.prisma.notificationLog.create({
          data: {
            userId: input.userId,
            channel: j.channel,
            to: j.to,
            template: input.template,
            providerResponse: { data: redact(data) },
          },
        });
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
    } catch (e) {
      this.logger.error(`Failed to queue ${input.template}: ${(e as Error).message}`);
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
    } else {
      const e = (
        tpl.email as (d: TemplateData) => {
          subject: string;
          heading: string;
          body: string;
          cta?: { label: string; href: string };
        }
      )(data);
      result = await this.email.send(log.to, e.subject, renderEmail(e));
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
    if (!result.ok && !final) throw new Error(result.error ?? 'Delivery failed');
  }
}

/** Never store OTP codes or reset tokens in logs. */
function redact(d: TemplateData): TemplateData {
  const copy = { ...d };
  if ('code' in copy) copy.code = '••••••';
  return copy;
}
