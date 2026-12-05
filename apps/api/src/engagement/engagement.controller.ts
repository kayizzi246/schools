import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { reviewSchema, type ReviewInput } from '@edu/shared';
import { z } from 'zod';
import { Auth, CurrentUser } from '../auth/decorators';
import type { RequestUser } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { EngagementService } from './engagement.service';

const toggleSchema = z.object({
  targetType: z.enum(['SCHOOL', 'INSTITUTION', 'PROGRAMME', 'MATERIAL']),
  targetId: z.string().min(1).max(40),
});

@ApiTags('engagement')
@Controller()
export class EngagementController {
  constructor(private readonly svc: EngagementService) {}

  @Post('shortlist/toggle')
  @Auth()
  toggle(@CurrentUser() user: RequestUser, @Body(new ZodPipe(toggleSchema)) b: z.infer<typeof toggleSchema>) {
    return this.svc.toggleShortlist(user, b.targetType, b.targetId);
  }

  @Get('shortlist')
  @Auth()
  list(@CurrentUser() user: RequestUser) {
    return this.svc.shortlist(user);
  }

  @Get('shortlist/ids')
  @Auth()
  ids(@CurrentUser() user: RequestUser) {
    return this.svc.shortlistIds(user);
  }

  @Post('reviews')
  @Auth()
  @Throttle({ default: { limit: 10, ttl: 60 * 60_000 } })
  review(@CurrentUser() user: RequestUser, @Body(new ZodPipe(reviewSchema)) b: ReviewInput) {
    return this.svc.createReview(user, b);
  }

  @Get('reviews/mine')
  @Auth()
  mine(@CurrentUser() user: RequestUser) {
    return this.svc.myReviews(user);
  }
}
