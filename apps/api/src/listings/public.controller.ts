import { BadRequestException, Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { CurrentUser } from '../auth/decorators';
import type { RequestUser } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { StatsService } from '../stats/stats.service';
import { PublicService } from './public.service';

const trackSchema = z.object({
  targetType: z.enum(['SCHOOL', 'INSTITUTION', 'PROGRAMME', 'MATERIAL']),
  targetId: z.string().min(1).max(40),
});

@ApiTags('public')
@Controller()
export class PublicController {
  constructor(
    private readonly pub: PublicService,
    private readonly stats: StatsService,
  ) {}

  @Get('home')
  home() {
    return this.pub.home();
  }

  @Get('plans')
  @SkipThrottle()
  plans() {
    return this.pub.plans();
  }

  @Get('lists')
  @SkipThrottle()
  lists() {
    return this.pub.lists();
  }

  @Get('schools/:slug')
  school(@Param('slug') slug: string, @CurrentUser() user?: RequestUser) {
    return this.pub.school(slug, user);
  }

  @Get('institutions/:slug')
  institution(@Param('slug') slug: string, @CurrentUser() user?: RequestUser) {
    return this.pub.institution(slug, user);
  }

  @Get('programmes/:slug')
  programme(@Param('slug') slug: string) {
    return this.pub.programme(slug);
  }

  @Get('materials/:slug')
  material(@Param('slug') slug: string, @CurrentUser() user?: RequestUser) {
    return this.pub.material(slug, user);
  }

  @Get('compare')
  compare(@Query('category') category: string, @Query('ids') ids = '') {
    const cat = z.enum(['schools', 'programmes', 'institutions', 'materials']).safeParse(category);
    if (!cat.success) throw new BadRequestException('Unknown category');
    const list = String(ids).split(',').filter(Boolean);
    if (list.length > 3) throw new BadRequestException('You can compare up to 3 items');
    return this.pub.compare(cat.data, list);
  }

  @Get('sitemap-data')
  sitemap() {
    return this.pub.sitemap();
  }

  @Post('track/view')
  @HttpCode(204)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  async view(@Body(new ZodPipe(trackSchema)) b: z.infer<typeof trackSchema>) {
    await this.stats.bump(b.targetType, b.targetId, 'views');
  }
}
