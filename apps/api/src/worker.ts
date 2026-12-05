import 'reflect-metadata';
process.env.WORKER_PROCESS = '1';
import { writeFile } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import IORedis from 'ioredis';
import { Logger } from 'nestjs-pino';
import { env } from './config/env';
import { installProcessHandlers } from './common/error-reporter';
import { WorkerModule } from './worker.module';

/** Docker healthcheck (scripts/worker-health.cjs) reads this file: fresh = the worker can reach Redis. */
export const HEARTBEAT_FILE = process.env.WORKER_HEARTBEAT_FILE ?? '/tmp/worker-heartbeat';

async function main() {
  installProcessHandlers();
  const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();

  const redis = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: 1, lazyConnect: true });
  const beat = async () => {
    try {
      if ((await redis.ping()) === 'PONG') await writeFile(HEARTBEAT_FILE, new Date().toISOString());
    } catch {
      // no heartbeat: the healthcheck marks the container unhealthy
    }
  };
  await redis.connect().catch(() => undefined);
  await beat();
  const timer = setInterval(() => void beat(), 30_000);
  process.once('SIGTERM', () => {
    clearInterval(timer);
    redis.disconnect();
  });
}
void main();
