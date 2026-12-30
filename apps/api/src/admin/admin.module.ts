import { Module } from '@nestjs/common';
import { BursariesModule } from '../bursaries/bursaries.module';
import { ManageModule } from '../manage/manage.module';
import { SettingsModule } from '../settings/settings.module';
import { StorageModule } from '../storage/storage.module';
import { AdminSchoolsService } from './admin-schools.service';
import { AccessImportService } from './access-import.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminUsersService } from './admin-users.service';
import { ModerationService } from './moderation.service';
import { ReportsService } from './reports.service';

@Module({
  imports: [BursariesModule, ManageModule, SettingsModule, StorageModule],
  controllers: [AdminController],
  providers: [
    AdminService,
    AdminSchoolsService,
    AdminUsersService,
    AccessImportService,
    ModerationService,
    ReportsService,
  ],
})
export class AdminModule {}
