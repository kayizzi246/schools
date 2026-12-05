import { Global, Module } from '@nestjs/common';
import { StorageModule } from '../storage/storage.module';
import { MediaQueue } from './media.queue';
import { MediaService } from './media.service';

@Global()
@Module({
  imports: [StorageModule],
  providers: [MediaService, MediaQueue],
  exports: [MediaQueue, MediaService],
})
export class MediaModule {}
