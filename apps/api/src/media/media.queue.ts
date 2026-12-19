import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import { env } from '../config/env';
import { redisConnection } from '../notifications/notification.service';
import { MediaService } from './media.service';

export const MEDIA_QUEUE = 'media';
/** On its own, one at a time: compressing a video takes minutes and must not hold up photos or fill the server. */
const VIDEO_QUEUE = 'video';
/** The AI on photos and logos: one at a time as well, it uses two processor cores for up to a minute. */
const AI_QUEUE = 'image-ai';
export type LogoAiJob = { kind: 'school' | 'institution'; id: string; clean: string; original: string };
type Job =
  | { name: 'photo'; id: string }
  | { name: 'photo-ai'; id: string }
  | { name: 'material'; id: string }
  | { name: 'school-video'; id: string; key: string }
  | ({ name: 'logo-ai' } & LogoAiJob);

/**
 * Image variants and PDF previews. Queued on BullMQ in production; QUEUE_MODE=inline runs them in-process
 * (tests and simple setups). Failures never break the request that queued the job.
 */
@Injectable()
export class MediaQueue implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MediaQueue.name);
  private queue?: Queue;
  private videoQueue?: Queue;
  private aiQueue?: Queue;
  private workers: Worker[] = [];

  constructor(private readonly media: MediaService) {
    if (env.QUEUE_MODE !== 'redis') return;
    this.queue = new Queue(MEDIA_QUEUE, { connection: redisConnection() });
    this.videoQueue = new Queue(VIDEO_QUEUE, { connection: redisConnection() });
    this.aiQueue = new Queue(AI_QUEUE, { connection: redisConnection() });
  }

  onModuleInit() {
    this.logger.log(`Image AI ${MediaService.aiEnabled() ? 'on' : 'off'}`);
    if (env.QUEUE_MODE !== 'redis' || !(env.RUN_WORKER || process.env.WORKER_PROCESS === '1')) return;
    for (const [name, concurrency] of [
      [MEDIA_QUEUE, 2],
      [VIDEO_QUEUE, 1],
      [AI_QUEUE, 1],
    ] as const) {
      const worker = new Worker(name, (job) => this.run(job.data as Job), {
        connection: redisConnection(),
        concurrency,
      });
      worker.on('failed', (job, err) =>
        this.logger.warn(`Media job ${job?.name} ${job?.id} failed: ${err.message}`),
      );
      this.workers.push(worker);
    }
    void this.renewPreviews();
  }

  /** Make previews from before the hidden-pages fix again. Once they are done, this finds nothing. */
  private async renewPreviews() {
    try {
      const ids = await this.media.oldPreviews();
      for (const id of ids) await this.materialPreview(id);
      if (ids.length) this.logger.log(`Making ${ids.length} previews again`);
    } catch (e) {
      this.logger.warn(`Could not renew the previews: ${(e as Error).message}`);
    }
  }

  async onModuleDestroy() {
    await Promise.all(this.workers.map((w) => w.close()));
    await this.queue?.close();
    await this.videoQueue?.close();
    await this.aiQueue?.close();
  }

  private async run(job: Job): Promise<unknown> {
    if (job.name === 'photo') {
      if (await this.media.photoVariants(job.id)) await this.add({ name: 'photo-ai', id: job.id });
      return;
    }
    if (job.name === 'photo-ai') return this.media.photoAi(job.id);
    if (job.name === 'school-video') return this.media.schoolVideo(job.id, job.key);
    if (job.name === 'logo-ai') return this.media.logoAi(job);
    return this.media.materialPreview(job.id);
  }

  private async add(job: Job) {
    const queue =
      job.name === 'school-video'
        ? this.videoQueue
        : job.name === 'photo-ai' || job.name === 'logo-ai'
          ? this.aiQueue
          : this.queue;
    if (queue) {
      await queue.add(job.name, job, {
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

  /** Compress an uploaded school video and put it on the school page. */
  schoolVideo(schoolId: string, key: string) {
    return this.add({ name: 'school-video', id: schoolId, key });
  }

  /** Queue the AI step for pictures from before it was switched on (scripts/image-ai.cjs). Returns how many. */
  async aiOld({ dryRun }: { dryRun: boolean }) {
    const { photos, logos } = await this.media.aiOld();
    if (!dryRun) {
      for (const id of photos) await this.add({ name: 'photo-ai', id });
      for (const logo of logos) await this.logoAi(logo);
    }
    return { photos: photos.length, logos: logos.length };
  }

  /** AI version of a logo (only queued when the AI is on). */
  logoAi(job: LogoAiJob) {
    return this.add({ name: 'logo-ai', ...job });
  }

  materialPreview(materialId: string) {
    return this.add({ name: 'material', id: materialId });
  }
}
