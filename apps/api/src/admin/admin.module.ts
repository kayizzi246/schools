import { Module } from '@nestjs/common';
import { BursariesModule } from '../bursaries/bursaries.module';
import { MediaModule } from '../media/media.module';
import { ManageModule } from '../manage/manage.module';
import { PointsModule } from '../places/points.module';
import { SettingsModule } from '../settings/settings.module';
import { StorageModule } from '../storage/storage.module';
import { AdminSchoolsService } from './admin-schools.service';
import { AccessImportService } from './access-import.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminUsersService } from './admin-users.service';
import { ModerationService } from './moderation.service';
import { OldSiteImportService } from './old-site-import.service';
import { ReportsService } from './reports.service';

@Module({
  imports: [BursariesModule, ManageModule, MediaModule, PointsModule, SettingsModule, StorageModule],
  controllers: [AdminController],
  providers: [
    AdminService,
    AdminSchoolsService,
    AdminUsersService,
    AccessImportService,
    ModerationService,
    OldSiteImportService,
    ReportsService,
  ],
})
export class AdminModule {}
