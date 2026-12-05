import { Global, Module } from '@nestjs/common';
import { NotificationService } from './notification.service';
import { NotificationWorker } from './notification.worker';
import { NotificationsController } from './notifications.controller';

@Global()
@Module({
  providers: [NotificationService, NotificationWorker],
  controllers: [NotificationsController],
  exports: [NotificationService],
})
export class NotificationsModule {}
