import { Global, Module } from '@nestjs/common';
import { StorageModule } from '../storage/storage.module';
import { MediaQueue } from './media.queue';
import { LogoController } from './logo.controller';
import { MediaService } from './media.service';

@Global()
@Module({
  imports: [StorageModule],
  controllers: [LogoController],
  providers: [MediaService, MediaQueue],
  exports: [MediaQueue, MediaService],
})
export class MediaModule {}
