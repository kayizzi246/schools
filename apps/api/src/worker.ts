import 'reflect-metadata';
process.env.WORKER_PROCESS = '1';
import { NestFactory } from '@nestjs/core';
import { installProcessHandlers } from './common/error-reporter';
import { Logger } from 'nestjs-pino';
import { WorkerModule } from './worker.module';

async function main() {
  installProcessHandlers();
  const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
}
void main();
