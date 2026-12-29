import { Body, Controller, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  APPLICATION_STATUSES,
  applicationUpdateSchema,
  schoolApplicationSchema,
  type ApplicationUpdateInput,
  type SchoolApplicationInput,
} from '@edu/shared';
import { z } from 'zod';
import { Auth, CurrentUser } from '../auth/decorators';
import { OwnershipService } from '../auth/ownership.service';
import type { RequestUser } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { throttleFactor } from '../config/env';
import { ApplicationsService } from './applications.service';

const T = throttleFactor(100);
const statusQuery = z.enum(APPLICATION_STATUSES).optional();
const openSchema = z.object({ on: z.boolean() });
const ADMIN = new Set(['MODERATOR', 'SUPER_ADMIN']);

@ApiTags('applications')
@Controller('applications')
export class ApplicationsController {
  constructor(
    private readonly applications: ApplicationsService,
    private readonly own: OwnershipService,
  ) {}

  /** A parent applies online to a school on a paid plan. */
  @Post()
  @Auth()
  @Throttle({ default: { limit: 10 * T, ttl: 60 * 60_000 } })
  create(
    @CurrentUser() user: RequestUser,
    @Body(new ZodPipe(schoolApplicationSchema)) b: SchoolApplicationInput,
  ) {
    return this.applications.create(user, b);
  }

  @Get('mine')
  @Auth()
  mine(@CurrentUser() user: RequestUser) {
    return this.applications.mine(user);
  }

  /** The school's applications (its own team; admins pass ?id= to help a school). */
  private async schoolId(user: RequestUser, id?: string) {
    if (id && ADMIN.has(user.role)) return id;
    const schoolId = await this.own.mySchoolId(user);
    await this.own.assertSchool(user, schoolId);
    return schoolId;
  }

  @Get('school')
  @Auth('SCHOOL_ADMIN', 'SCHOOL_STAFF', 'MODERATOR', 'SUPER_ADMIN')
  async list(@CurrentUser() user: RequestUser, @Query('status') status?: string, @Query('id') id?: string) {
    return this.applications.list(await this.schoolId(user, id), statusQuery.parse(status || undefined));
  }

  /** Online applications without a paid plan, on or off. */
  @Put('school/open')
  @Auth('SUPER_ADMIN')
  setOpen(
    @CurrentUser() user: RequestUser,
    @Query('id') id: string,
    @Body(new ZodPipe(openSchema)) b: z.infer<typeof openSchema>,
  ) {
    return this.applications.setOpen(user, id ?? '', b.on);
  }

  @Patch('school/:appId')
  @Auth('SCHOOL_ADMIN', 'SCHOOL_STAFF', 'MODERATOR', 'SUPER_ADMIN')
  async update(
    @CurrentUser() user: RequestUser,
    @Param('appId') appId: string,
    @Body(new ZodPipe(applicationUpdateSchema)) b: ApplicationUpdateInput,
    @Query('id') id?: string,
  ) {
    return this.applications.update(user, await this.schoolId(user, id), appId, b);
  }
}
