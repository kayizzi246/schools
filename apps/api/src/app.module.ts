import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { ClientIpThrottlerGuard } from './common/client-ip.throttler.guard';
import { LoggerModule } from 'nestjs-pino';
import { AuthModule } from './auth/auth.module';
import { env, throttleFactor } from './config/env';
import { HealthController } from './health/health.controller';
import { NotificationsModule } from './notifications/notifications.module';
import { PrismaModule } from './prisma/prisma.module';
import { SettingsModule } from './settings/settings.module';
import { StorageModule } from './storage/storage.module';
import { StatsModule } from './stats/stats.module';
import { SearchModule } from './search/search.module';
import { ListingsModule } from './listings/listings.module';
import { EnquiriesModule } from './enquiries/enquiries.module';
import { ApplicationsModule } from './applications/applications.module';
import { EngagementModule } from './engagement/engagement.module';
import { AuditModule } from './audit/audit.service';
import { MediaModule } from './media/media.module';
import { BursariesModule } from './bursaries/bursaries.module';
import { ManageModule } from './manage/manage.module';
import { ProviderModule } from './provider/provider.module';
import { AdminModule } from './admin/admin.module';
import { LibraryModule } from './library/library.module';
import { PaymentsModule } from './payments/payments.module';
import { AccessModule } from './access/access.module';
import { MarketingModule } from './marketing/marketing.module';

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: env.NODE_ENV === 'test' ? 'warn' : env.LOG_LEVEL,
        transport:
          env.NODE_ENV === 'development'
            ? { target: 'pino-pretty', options: { singleLine: true } }
            : undefined,
        redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
        autoLogging: env.NODE_ENV !== 'test',
      },
    }),
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 120 * throttleFactor(84) }],
      errorMessage: 'Too many tries. Please wait one minute and try again.',
    }),
    PrismaModule,
    NotificationsModule,
    AuthModule,
    SettingsModule,
    StorageModule,
    StatsModule,
    SearchModule,
    ListingsModule,
    EnquiriesModule,
    ApplicationsModule,
    EngagementModule,
    AuditModule,
    MediaModule,
    ManageModule,
    BursariesModule,
    ProviderModule,
    AdminModule,
    LibraryModule,
    PaymentsModule,
    AccessModule,
    MarketingModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ClientIpThrottlerGuard }],
})
export class AppModule {}
