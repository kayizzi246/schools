import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { installProcessHandlers } from './common/error-reporter';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';
import { env } from './config/env';

async function main() {
  installProcessHandlers();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    rawBody: true,
  });
  app.set('trust proxy', 1);
  configureApp(app);
  await app.listen(env.PORT);
}
void main();
