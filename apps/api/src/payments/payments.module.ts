import { Module } from '@nestjs/common';
import { env } from '../config/env';
import { HttpPesapalClient, MockPesapalClient, PesapalClient } from './pesapal.client';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { Scheduler } from './scheduler';
import { SubscriptionsService } from './subscriptions.service';

@Module({
  controllers: [PaymentsController],
  providers: [
    { provide: PesapalClient, useClass: env.PESAPAL_ENV === 'mock' ? MockPesapalClient : HttpPesapalClient },
    PaymentsService,
    SubscriptionsService,
    Scheduler,
  ],
  exports: [PaymentsService, SubscriptionsService, Scheduler],
})
export class PaymentsModule {}
