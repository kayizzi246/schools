import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ENQUIRY_STATUSES, enquirySchema, type EnquiryInput } from '@edu/shared';
import type { EnquiryStatus } from '@edu/db';
import { z } from 'zod';
import { Auth, CurrentUser } from '../auth/decorators';
import { OwnershipService } from '../auth/ownership.service';
import type { RequestUser } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { throttleFactor } from '../config/env';
import { EnquiriesService } from './enquiries.service';

const T = throttleFactor(100);
const replySchema = z.object({ body: z.string().trim().min(1).max(3000) });
const statusSchema = z.object({ status: z.enum(ENQUIRY_STATUSES) });

@ApiTags('enquiries')
@Controller('enquiries')
export class EnquiriesController {
  constructor(
    private readonly enquiries: EnquiriesService,
    private readonly own: OwnershipService,
  ) {}

  @Post()
  @Auth()
  @Throttle({ default: { limit: 10 * T, ttl: 60 * 60_000 } })
  create(@CurrentUser() user: RequestUser, @Body(new ZodPipe(enquirySchema)) body: EnquiryInput) {
    return this.enquiries.create(user, body);
  }

  @Get('mine')
  @Auth()
  mine(@CurrentUser() user: RequestUser) {
    return this.enquiries.mine(user);
  }

  @Get('inbox/school')
  @Auth('SCHOOL_ADMIN', 'SCHOOL_STAFF', 'SUPER_ADMIN')
  async schoolInbox(
    @CurrentUser() user: RequestUser,
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('id') id?: string,
  ) {
    // The super admin opens any school's messages to help it; nobody else may choose.
    const schoolId = id && user.role === 'SUPER_ADMIN' ? id : await this.own.mySchoolId(user);
    return this.enquiries.inbox(user, { schoolId }, this.status(status), q);
  }

  @Get('inbox/institution')
  @Auth('INSTITUTION_ADMIN', 'INSTITUTION_STAFF', 'SUPER_ADMIN')
  async institutionInbox(
    @CurrentUser() user: RequestUser,
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('id') id?: string,
  ) {
    const institutionId = id && user.role === 'SUPER_ADMIN' ? id : await this.own.myInstitutionId(user);
    return this.enquiries.inbox(user, { institutionId }, this.status(status), q);
  }

  private status(s?: string): EnquiryStatus | undefined {
    return (ENQUIRY_STATUSES as readonly string[]).includes(s ?? '') ? (s as EnquiryStatus) : undefined;
  }

  @Get(':id')
  @Auth()
  thread(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.enquiries.thread(user, id);
  }

  @Post(':id/messages')
  @Auth()
  @Throttle({ default: { limit: 30 * T, ttl: 60_000 } })
  reply(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodPipe(replySchema)) b: z.infer<typeof replySchema>,
  ) {
    return this.enquiries.reply(user, id, b.body);
  }

  @Patch(':id/status')
  @Auth()
  status_(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodPipe(statusSchema)) b: z.infer<typeof statusSchema>,
  ) {
    return this.enquiries.setStatus(user, id, b.status);
  }
}
