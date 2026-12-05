import { Global, Module } from '@nestjs/common';
import { EngagementController } from './engagement.controller';
import { EngagementService } from './engagement.service';
import { RatingsService } from './ratings.service';

@Global()
@Module({
  controllers: [EngagementController],
  providers: [EngagementService, RatingsService],
  exports: [RatingsService],
})
export class EngagementModule {}
