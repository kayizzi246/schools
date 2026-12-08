import { Body, Controller, Get, Header, HttpCode, Post, Query, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { searchParamsSchema, type SearchParams } from '@edu/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { randomToken } from '../common/crypto';
import type { AppRequest } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { env, throttleFactor } from '../config/env';
import { SearchService } from './search.service';

const T = throttleFactor(100);
const topSchema = z.object({
  category: z.enum(['schools', 'institutions', 'materials']),
  limit: z.coerce.number().int().min(1).max(50).default(5),
});

@ApiTags('search')
@Controller('search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  /** Anonymous random session id for search analytics (no IP stored). */
  private sessionId(req: AppRequest, res: Response) {
    let sid = req.cookies?.sid as string | undefined;
    if (!sid) {
      sid = randomToken(12);
      res.cookie('sid', sid, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.COOKIE_SECURE,
        domain: env.COOKIE_DOMAIN,
        maxAge: 180 * 86400000,
      });
    }
    return sid;
  }

  @Get()
  @Throttle({ default: { limit: 60 * T, ttl: 60_000 } })
  run(
    @Query(new ZodPipe(searchParamsSchema)) params: SearchParams,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.search.search(params, { userId: req.user?.id, sessionId: this.sessionId(req, res) });
  }

  /** Top-rated verified listings for the home page table. Ranked by reviews only (no Featured), not logged. */
  @Get('top')
  @Header('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600')
  top(@Query(new ZodPipe(topSchema)) q: z.infer<typeof topSchema>) {
    return this.search.topRated(q.category, q.limit);
  }

  @Get('suggest')
  @Throttle({ default: { limit: 120 * T, ttl: 60_000 } })
  suggest(@Query('q') q = '') {
    return this.search.suggest(String(q));
  }

  @Post('click')
  @HttpCode(204)
  async click(
    @Body(
      new ZodPipe(z.object({ searchId: z.string().min(1).max(40), clickedId: z.string().min(1).max(40) })),
    )
    b: {
      searchId: string;
      clickedId: string;
    },
  ) {
    await this.search.logClick(b.searchId, b.clickedId);
  }
}
