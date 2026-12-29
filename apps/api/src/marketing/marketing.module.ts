import { Injectable, Logger, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { env } from '../config/env';
import { MarketingController } from './marketing.controller';
import { MarketingService } from './marketing.service';

/** A round of news every minute, in the worker process only. The rounds themselves check the hour. */
@Injectable()
export class MarketingRounds implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MarketingRounds.name);
  private timer?: NodeJS.Timeout;
  constructor(private readonly marketing: MarketingService) {}

  onModuleInit() {
    if (env.QUEUE_MODE !== 'redis' || !(env.RUN_WORKER || process.env.WORKER_PROCESS === '1')) return;
    this.timer = setInterval(
      () =>
        void this.marketing.round().catch((e: Error) => this.logger.error(`SMS round failed: ${e.message}`)),
      60_000,
    );
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
}

@Module({
  controllers: [MarketingController],
  providers: [MarketingService, MarketingRounds],
  exports: [MarketingService],
})
export class MarketingModule {}
