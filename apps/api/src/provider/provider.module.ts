import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SettingsModule } from '../settings/settings.module';
import { StorageModule } from '../storage/storage.module';
import { ProviderController } from './provider.controller';
import { ProviderService } from './provider.service';

@Module({
  imports: [AuthModule, SettingsModule, StorageModule],
  controllers: [ProviderController],
  providers: [ProviderService],
})
export class ProviderModule {}
