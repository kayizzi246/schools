import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { smsAgreeSchema, smsCountSchema, smsSendSchema, smsStopSchema, smsTestSchema } from '@edu/shared';
import { z } from 'zod';
import { Auth, CurrentUser } from '../auth/decorators';
import type { RequestUser } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { MarketingService } from './marketing.service';

const token = z.string().regex(/^[\w-]{5,12}$/);

/** Dashboard → Marketing: news by SMS to schools. Super admin only. */
@ApiTags('marketing')
@Controller()
export class MarketingController {
  constructor(private readonly marketing: MarketingService) {}

  @Get('admin/marketing')
  @Auth('SUPER_ADMIN')
  overview() {
    return this.marketing.overview();
  }

  @Post('admin/marketing/count')
  @HttpCode(200)
  @Auth('SUPER_ADMIN')
  count(@Body(new ZodPipe(smsCountSchema)) b: z.infer<typeof smsCountSchema>) {
    return this.marketing.count(b.audience, b.body);
  }

  @Post('admin/marketing/agree')
  @HttpCode(200)
  @Auth('SUPER_ADMIN')
  agree(@CurrentUser() u: RequestUser, @Body(new ZodPipe(smsAgreeSchema)) b: z.infer<typeof smsAgreeSchema>) {
    return this.marketing.agree(u, b.audience, b.how);
  }

  @Post('admin/marketing/stop')
  @HttpCode(200)
  @Auth('SUPER_ADMIN')
  stopNumber(
    @CurrentUser() u: RequestUser,
    @Body(new ZodPipe(smsStopSchema)) b: z.infer<typeof smsStopSchema>,
  ) {
    return this.marketing.stopNumber(u, b.phone);
  }

  @Post('admin/marketing/test')
  @HttpCode(200)
  @Auth('SUPER_ADMIN')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  test(@CurrentUser() u: RequestUser, @Body(new ZodPipe(smsTestSchema)) b: z.infer<typeof smsTestSchema>) {
    return this.marketing.test(u, b.body);
  }

  @Post('admin/marketing/send')
  @Auth('SUPER_ADMIN')
  send(@CurrentUser() u: RequestUser, @Body(new ZodPipe(smsSendSchema)) b: z.infer<typeof smsSendSchema>) {
    return this.marketing.start(u, b.audience, b.body);
  }

  @Post('admin/marketing/:id/:to')
  @HttpCode(200)
  @Auth('SUPER_ADMIN')
  change(
    @CurrentUser() u: RequestUser,
    @Param('id') id: string,
    @Param('to', new ZodPipe(z.enum(['pause', 'resume', 'cancel']))) to: 'pause' | 'resume' | 'cancel',
  ) {
    return this.marketing.change(u, id, to);
  }

  @Delete('admin/marketing/:id')
  @Auth('SUPER_ADMIN')
  remove(@CurrentUser() u: RequestUser, @Param('id') id: string) {
    return this.marketing.remove(u, id);
  }

  /** The "Stop" link in every SMS: no login. */
  @Get('sms-stop/:token')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  stopPage(@Param('token', new ZodPipe(token)) t: string) {
    return this.marketing.stopPage(t);
  }

  @Post('sms-stop/:token')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  stop(@Param('token', new ZodPipe(token)) t: string) {
    return this.marketing.stopByLink(t);
  }
}
