import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import {
  materialSchema,
  payoutRequestSchema,
  providerProfileSchema,
  uploadRequestSchema,
  type MaterialInput,
} from '@edu/shared';
import { z } from 'zod';
import { Auth, CurrentUser } from '../auth/decorators';
import type { RequestUser } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { ProviderService } from './provider.service';

const attachSchema = z.object({ kind: z.enum(['materialFile', 'cover']), key: z.string().min(5).max(300) });

/** Content provider portal. Teachers/publishers, and school/institution admins who also sell materials. */
@ApiTags('provider')
@Controller('provider')
@Auth('PROVIDER', 'SCHOOL_ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN')
export class ProviderController {
  constructor(private readonly provider: ProviderService) {}

  @Get('me')
  me(@CurrentUser() user: RequestUser) {
    return this.provider.me(user);
  }

  @Put('profile')
  profile(
    @CurrentUser() user: RequestUser,
    @Body(new ZodPipe(providerProfileSchema)) b: z.infer<typeof providerProfileSchema>,
  ) {
    return this.provider.saveProfile(user, b);
  }

  @Get('overview')
  overview(@CurrentUser() user: RequestUser) {
    return this.provider.overview(user);
  }

  @Post('materials')
  create(@CurrentUser() user: RequestUser, @Body(new ZodPipe(materialSchema)) b: MaterialInput) {
    return this.provider.create(user, b);
  }

  @Get('materials/:id')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.provider.material(user, id);
  }

  @Put('materials/:id')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodPipe(materialSchema)) b: MaterialInput,
  ) {
    return this.provider.update(user, id, b);
  }

  @Post('materials/:id/uploads')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  presign(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodPipe(uploadRequestSchema)) b: z.infer<typeof uploadRequestSchema>,
  ) {
    return this.provider.presign(user, id, b);
  }

  @Post('materials/:id/attach')
  attach(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodPipe(attachSchema)) b: z.infer<typeof attachSchema>,
  ) {
    return this.provider.attach(user, id, b.kind, b.key);
  }

  @Post('materials/:id/submit')
  submit(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.provider.submit(user, id);
  }

  @Delete('materials/:id')
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.provider.remove(user, id);
  }

  @Post('payouts')
  payout(
    @CurrentUser() user: RequestUser,
    @Body(new ZodPipe(payoutRequestSchema)) b: z.infer<typeof payoutRequestSchema>,
  ) {
    return this.provider.requestPayout(user, b.amountUGX);
  }
}
