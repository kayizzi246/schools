import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Worker } from 'bullmq';
import { env } from '../config/env';
import { NOTIFY_QUEUE, NotificationService, redisConnection } from './notification.service';

/** BullMQ worker for SMS/email delivery. Runs in the API when RUN_WORKER=true, or in dist/worker.js. */
@Injectable()
export class NotificationWorker implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;
  private readonly logger = new Logger(NotificationWorker.name);
  constructor(private readonly notifications: NotificationService) {}

  onModuleInit() {
    if (env.QUEUE_MODE !== 'redis' || !(env.RUN_WORKER || process.env.WORKER_PROCESS === '1')) return;
    this.worker = new Worker(
      NOTIFY_QUEUE,
      async (job) => {
        const { logId, data } = job.data as { logId: string; data: Record<string, string> };
        await this.notifications.deliver(logId, data, job.attemptsMade + 1, job.opts.attempts ?? 1);
      },
      { connection: redisConnection(), concurrency: 5 },
    );
    this.worker.on('failed', (job, err) => this.logger.warn(`Job ${job?.id} failed: ${err.message}`));
    this.logger.log('Notification worker started');
  }

  async onModuleDestroy() {
    await this.worker?.close();
  }
}
