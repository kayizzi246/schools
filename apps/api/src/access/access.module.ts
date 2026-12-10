import { Global, Module } from '@nestjs/common';
import { PaymentsModule } from '../payments/payments.module';
import { AccessController } from './access.controller';
import { AccessService } from './access.service';

/** Global so the public profile endpoints can check the pass. */
@Global()
@Module({
  imports: [PaymentsModule],
  controllers: [AccessController],
  providers: [AccessService],
  exports: [AccessService],
})
export class AccessModule {}
