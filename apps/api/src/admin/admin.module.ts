import { Module } from '@nestjs/common';
import { ManageModule } from '../manage/manage.module';
import { SettingsModule } from '../settings/settings.module';
import { StorageModule } from '../storage/storage.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { ModerationService } from './moderation.service';
import { ReportsService } from './reports.service';

@Module({
  imports: [ManageModule, SettingsModule, StorageModule],
  controllers: [AdminController],
  providers: [AdminService, ModerationService, ReportsService],
})
export class AdminModule {}
