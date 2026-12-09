import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BursariesModule } from '../bursaries/bursaries.module';
import { StatsModule } from '../stats/stats.module';
import { StorageModule } from '../storage/storage.module';
import { ManageController } from './manage.controller';
import { ManageService } from './manage.service';

@Module({
  imports: [AuthModule, BursariesModule, StatsModule, StorageModule],
  controllers: [ManageController],
  providers: [ManageService],
  exports: [ManageService],
})
export class ManageModule {}
