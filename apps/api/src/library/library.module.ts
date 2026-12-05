import { Module } from '@nestjs/common';
import { StatsModule } from '../stats/stats.module';
import { StorageModule } from '../storage/storage.module';
import { LibraryController } from './library.controller';
import { LibraryService } from './library.service';

@Module({
  imports: [StatsModule, StorageModule],
  controllers: [LibraryController],
  providers: [LibraryService],
  exports: [LibraryService],
})
export class LibraryModule {}
