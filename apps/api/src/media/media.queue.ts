import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import { env } from '../config/env';
import { redisConnection } from '../notifications/notification.service';
import { MediaService } from './media.service';

export const MEDIA_QUEUE = 'media';
export type LogoAiJob = { kind: 'school' | 'institution'; id: string; clean: string; original: string };
type Job =
  { name: 'photo'; id: string } | { name: 'material'; id: string } | ({ name: 'logo-ai' } & LogoAiJob);

/**
 * Image variants and PDF previews. Queued on BullMQ in production; QUEUE_MODE=inline runs them in-process
 * (tests and simple setups). Failures never break the request that queued the job.
 */
@Injectable()
export class MediaQueue implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MediaQueue.name);
  private queue?: Queue;
  private worker?: Worker;

  constructor(private readonly media: MediaService) {
    if (env.QUEUE_MODE === 'redis') this.queue = new Queue(MEDIA_QUEUE, { connection: redisConnection() });
  }

  onModuleInit() {
    if (env.QUEUE_MODE !== 'redis' || !(env.RUN_WORKER || process.env.WORKER_PROCESS === '1')) return;
    this.worker = new Worker(MEDIA_QUEUE, (job) => this.run(job.data as Job), {
      connection: redisConnection(),
      concurrency: 2,
    });
    this.worker.on('failed', (job, err) =>
      this.logger.warn(`Media job ${job?.name} ${job?.id} failed: ${err.message}`),
    );
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
  }

  private run(job: Job) {
    if (job.name === 'photo') return this.media.photoVariants(job.id);
    if (job.name === 'logo-ai') return this.media.logoAi(job);
    return this.media.materialPreview(job.id);
  }

  private async add(job: Job) {
    if (this.queue) {
      await this.queue.add(job.name, job, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 10_000 },
        removeOnComplete: 500,
        removeOnFail: 1000,
      });
      return;
    }
    await this.run(job).catch((e: Error) =>
      this.logger.warn(`Media job ${job.name} ${job.id} failed: ${e.message}`),
    );
  }

  photo(photoId: string) {
    return this.add({ name: 'photo', id: photoId });
  }

  /** AI upscale of a small logo (only queued when REPLICATE_API_TOKEN is set). */
  logoAi(job: LogoAiJob) {
    return this.add({ name: 'logo-ai', ...job });
  }

  materialPreview(materialId: string) {
    return this.add({ name: 'material', id: materialId });
  }
}
