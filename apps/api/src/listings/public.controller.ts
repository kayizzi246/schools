import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { CurrentUser } from '../auth/decorators';
import type { RequestUser } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { SettingsService } from '../settings/settings.service';
import { StatsService } from '../stats/stats.service';
import { PublicService } from './public.service';

const trackSchema = z.object({
  targetType: z.enum(['SCHOOL', 'INSTITUTION', 'PROGRAMME', 'MATERIAL']),
  targetId: z.string().min(1).max(40),
});

const contactSchema = z.object({
  targetType: z.enum(['SCHOOL', 'INSTITUTION']),
  targetId: z.string().min(1).max(40),
});

/** Same for every visitor: browsers keep 1 minute, Cloudflare 5 minutes (stale while it refreshes). */
const SHARED = 'public, max-age=60, s-maxage=300, stale-while-revalidate=600';
@ApiTags('public')
@Controller()
export class PublicController {
  constructor(
    private readonly pub: PublicService,
    private readonly stats: StatsService,
    private readonly settings: SettingsService,
  ) {}

  @Get('home')
  @Header('Cache-Control', SHARED)
  home() {
    return this.pub.home();
  }

  @Get('plans')
  @Header('Cache-Control', SHARED)
  @SkipThrottle()
  plans() {
    return this.pub.plans();
  }

  /** The website's words and contacts, edited by the super admin. */
  @Get('site-content')
  @Header('Cache-Control', 'public, max-age=60')
  @SkipThrottle()
  siteContent() {
    return this.settings.siteContent();
  }

  @Get('lists')
  @Header('Cache-Control', SHARED)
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
  programme(@Param('slug') slug: string, @CurrentUser() user?: RequestUser) {
    return this.pub.programme(slug, user);
  }

  @Get('materials/:slug')
  material(@Param('slug') slug: string, @CurrentUser() user?: RequestUser) {
    return this.pub.material(slug, user);
  }

  @Get('compare')
  compare(@Query('category') category: string, @Query('ids') ids = '', @CurrentUser() user?: RequestUser) {
    const cat = z.enum(['schools', 'programmes', 'institutions', 'materials']).safeParse(category);
    if (!cat.success) throw new BadRequestException('Unknown category');
    const list = String(ids).split(',').filter(Boolean);
    if (list.length > 3) throw new BadRequestException('You can compare up to 3 items');
    return this.pub.compare(cat.data, list, user);
  }

  /** Every district with schools and how many: the town buttons of the home page and the "Schools by district" page. */
  @Get('districts')
  @Header('Cache-Control', SHARED)
  @SkipThrottle()
  districts() {
    return this.pub.districts();
  }

  @Get('sitemap-data')
  @Header('Cache-Control', SHARED)
  sitemap() {
    return this.pub.sitemap();
  }

  @Post('track/view')
  @HttpCode(204)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  async view(@Body(new ZodPipe(trackSchema)) b: z.infer<typeof trackSchema>) {
    await this.stats.bump(b.targetType, b.targetId, 'views');
  }

  /** A tap on Call or WhatsApp on a school or institution page. */
  @Post('track/contact')
  @HttpCode(204)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async contact(@Body(new ZodPipe(contactSchema)) b: z.infer<typeof contactSchema>) {
    await this.stats.bump(b.targetType, b.targetId, 'clicks');
  }
}
