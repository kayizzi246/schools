import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import { env } from '../config/env';
import { redisConnection } from '../notifications/notification.service';
import { PaymentsService } from './payments.service';
import { SubscriptionsService } from './subscriptions.service';

export const JOBS_QUEUE = 'scheduled';
export type JobName = 'subscriptions' | 'reconcile';

/**
 * Scheduled jobs (BullMQ repeatable jobs, run only by the worker process):
 *  - subscriptions: daily 06:00 Kampala (03:00 UTC) — reminders and downgrade on expiry
 *  - reconcile: every 30 minutes — ask Pesapal about payments whose IPN never arrived
 * With QUEUE_MODE=inline nothing is scheduled; a super admin can run either job from the API (and tests do).
 */
@Injectable()
export class Scheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(Scheduler.name);
  private queue?: Queue;
  private worker?: Worker;

  constructor(
    private readonly payments: PaymentsService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  async onModuleInit() {
    if (env.QUEUE_MODE !== 'redis' || !(env.RUN_WORKER || process.env.WORKER_PROCESS === '1')) return;
    this.queue = new Queue(JOBS_QUEUE, { connection: redisConnection() });
    await this.queue.upsertJobScheduler(
      'subscriptions-daily',
      { pattern: '0 3 * * *', tz: 'UTC' },
      { name: 'subscriptions' },
    );
    await this.queue.upsertJobScheduler('reconcile-30m', { every: 30 * 60_000 }, { name: 'reconcile' });
    this.worker = new Worker(JOBS_QUEUE, (job) => this.run(job.name as JobName), {
      connection: redisConnection(),
      concurrency: 1,
    });
    this.worker.on('failed', (job, err) => this.logger.error(`Job ${job?.name} failed: ${err.message}`));
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
  }

  run(name: JobName) {
    return name === 'subscriptions' ? this.subscriptions.daily() : this.payments.reconcilePending();
  }
}
