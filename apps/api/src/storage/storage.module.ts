import { Global, Module } from '@nestjs/common';
import { ScanService } from './scan.service';
import { StorageService } from './storage.service';

@Global()
@Module({ providers: [StorageService, ScanService], exports: [StorageService, ScanService] })
export class StorageModule {}
