import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { env } from './config/env';
import { NotificationsModule } from './notifications/notifications.module';
import { PrismaModule } from './prisma/prisma.module';
import { MediaModule } from './media/media.module';
import { AuditModule } from './audit/audit.service';
import { AuthModule } from './auth/auth.module';
import { PaymentsModule } from './payments/payments.module';
import { MarketingModule } from './marketing/marketing.module';
import { PointsModule } from './places/points.module';
import { SettingsModule } from './settings/settings.module';

/** Background worker: BullMQ jobs (notifications, media; payments: subscription reminders/expiry, payment reconciliation). */
@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: env.LOG_LEVEL,
        transport: env.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
      },
    }),
    PrismaModule,
    NotificationsModule,
    MediaModule,
    SettingsModule,
    AuditModule,
    AuthModule,
    PaymentsModule,
    MarketingModule,
    PointsModule,
  ],
})
export class WorkerModule {}
