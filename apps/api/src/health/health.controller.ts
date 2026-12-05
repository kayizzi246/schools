import { Controller, Get, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import IORedis from 'ioredis';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('health')
@SkipThrottle()
@Controller('health')
export class HealthController implements OnModuleDestroy {
  private redis = new IORedis(env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
  });
  constructor(private readonly prisma: PrismaService) {}

  onModuleDestroy() {
    this.redis.disconnect();
  }

  @Get()
  async health() {
    const checks: Record<string, 'ok' | 'down'> = { db: 'down', redis: 'down' };
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.db = 'ok';
    } catch {
      /* reported below */
    }
    try {
      if (this.redis.status === 'wait') await this.redis.connect();
      if ((await this.redis.ping()) === 'PONG') checks.redis = 'ok';
    } catch {
      /* reported below */
    }
    const status = Object.values(checks).every((c) => c === 'ok') ? 'ok' : 'degraded';
    const body = { status, checks, time: new Date().toISOString() };
    if (checks.db !== 'ok') throw new ServiceUnavailableException(body);
    return body;
  }
}
