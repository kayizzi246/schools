import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { z } from 'zod';
import { Auth, CurrentUser } from '../auth/decorators';
import type { RequestUser } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { env } from '../config/env';
import { MockPesapalClient, PesapalClient } from './pesapal.client';
import { PaymentsService } from './payments.service';
import { Scheduler } from './scheduler';

const ordersSchema = z.object({ materialIds: z.array(z.string().min(1).max(40)).min(1).max(20) });
const planSchema = z.object({
  kind: z.enum(['school', 'institution']),
  planCode: z.enum(['STANDARD', 'FEATURED']),
});
const kindQuery = z.enum(['school', 'institution']);
const ipnSchema = z.object({
  OrderTrackingId: z.string().min(1).max(100),
  OrderMerchantReference: z.string().max(100).optional(),
  OrderNotificationType: z.string().max(40).optional(),
});
const mockSchema = z.object({
  result: z.enum(['COMPLETED', 'FAILED', 'REVERSED']),
  amount: z.number().int().min(0).optional(),
});

@ApiTags('payments')
@Controller()
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly pesapal: PesapalClient,
    private readonly scheduler: Scheduler,
  ) {}

  @Post('orders')
  @Auth()
  buy(@CurrentUser() user: RequestUser, @Body(new ZodPipe(ordersSchema)) b: z.infer<typeof ordersSchema>) {
    return this.payments.buyMaterials(user, b.materialIds);
  }

  @Get('orders/mine')
  @Auth()
  mine(@CurrentUser() user: RequestUser) {
    return this.payments.myOrders(user);
  }

  /** Return page after checkout. Accepts Pesapal's callback parameters. */
  @Get('payments/status')
  @Auth()
  status(
    @CurrentUser() user: RequestUser,
    @Query('OrderTrackingId') trackingId?: string,
    @Query('OrderMerchantReference') merchantRef?: string,
  ) {
    if (!trackingId && !merchantRef) throw new BadRequestException('Missing payment reference');
    return this.payments.status(user, {
      trackingId: trackingId?.slice(0, 100),
      merchantRef: merchantRef?.slice(0, 100),
    });
  }

  @Post('subscriptions')
  @Auth('SCHOOL_ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN')
  subscribe(
    @CurrentUser() user: RequestUser,
    @Body(new ZodPipe(planSchema)) b: z.infer<typeof planSchema>,
    @Query('id') id?: string,
  ) {
    return this.payments.buyPlan(user, b.kind, b.planCode, id);
  }

  /** Sign-up: paid already, before there is a school? */
  @Get('subscriptions/waiting')
  @Auth()
  waiting(@CurrentUser() user: RequestUser) {
    return this.payments.waitingWithoutListing(user);
  }

  @Get('subscriptions/mine')
  @Auth('SCHOOL_ADMIN', 'SCHOOL_STAFF', 'INSTITUTION_ADMIN', 'INSTITUTION_STAFF', 'SUPER_ADMIN')
  mySubscriptions(@CurrentUser() user: RequestUser, @Query('kind') kind?: string, @Query('id') id?: string) {
    return this.payments.mySubscriptionPayments(user, kindQuery.parse(kind), id);
  }

  /**
   * Pesapal IPN (registered as GET or POST). Public: it carries no secret, so we never trust its content — we
   * only use the tracking id to ask Pesapal for the real status. Pesapal expects this JSON answer.
   */
  @Get('payments/ipn')
  @SkipThrottle()
  ipnGet(@Query() q: Record<string, string>) {
    return this.ipn(q);
  }

  @Post('payments/ipn')
  @HttpCode(200)
  @SkipThrottle()
  ipnPost(@Body() b: Record<string, string>) {
    return this.ipn(b);
  }

  private async ipn(input: Record<string, string>) {
    const p = ipnSchema.parse(input);
    let status = 200;
    try {
      await this.payments.handle(p.OrderTrackingId);
    } catch {
      status = 500; // Pesapal retries
    }
    return {
      orderNotificationType: p.OrderNotificationType ?? 'IPNCHANGE',
      orderTrackingId: p.OrderTrackingId,
      orderMerchantReference: p.OrderMerchantReference ?? '',
      status,
    };
  }

  /** Mock checkout only (PESAPAL_ENV=mock): the fake payment page settles the payment, then the "IPN" arrives. */
  @Post('payments/mock/:trackingId')
  @Auth()
  async mockSettle(
    @Param('trackingId') trackingId: string,
    @Body(new ZodPipe(mockSchema)) b: z.infer<typeof mockSchema>,
  ) {
    if (env.PESAPAL_ENV !== 'mock' || !(this.pesapal instanceof MockPesapalClient))
      throw new NotFoundException();
    if (!this.pesapal.settle(trackingId, b.result, b.amount))
      throw new NotFoundException('Unknown mock payment');
    const r = await this.payments.handle(trackingId);
    return { status: r.payment.status };
  }

  /** Run a scheduled job now (super admin; also used by tests and when QUEUE_MODE=inline). */
  @Post('admin/jobs/:name/run')
  @Auth('SUPER_ADMIN')
  runJob(@Param('name') name: string) {
    const n = z.enum(['subscriptions', 'reconcile']).safeParse(name);
    if (!n.success) throw new ForbiddenException('Unknown job');
    return this.scheduler.run(n.data);
  }
}
