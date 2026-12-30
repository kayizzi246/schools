import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  NotFoundException,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { FREE_RESULTS, searchParamsSchema, type SearchParams, type SearchResponse } from '@edu/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { AccessService } from '../access/access.service';
import { randomToken } from '../common/crypto';
import type { AppRequest } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { env, throttleFactor } from '../config/env';
import { PlacesService } from './places.service';
import { SearchService } from './search.service';

const T = throttleFactor(100);
const topSchema = z.object({
  category: z.enum(['schools', 'institutions', 'materials']),
  limit: z.coerce.number().int().min(1).max(50).default(5),
});

const session = z
  .string()
  .regex(/^[\w-]{8,36}$/)
  .optional();
const placesSchema = z.object({ q: z.string().trim().min(1).max(60), session });
const matchesSchema = z.object({ q: z.string().trim().min(2).max(100) });
const pointSchema = z.object({ id: z.string().regex(/^[\w-]{10,300}$/), session });

@ApiTags('search')
@Controller('search')
export class SearchController {
  constructor(
    private readonly search: SearchService,
    private readonly access: AccessService,
    private readonly places: PlacesService,
  ) {}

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

  /** Without a pass: the first few institutions or programmes, whatever page is asked for. The rest is free. */
  @Get()
  @Throttle({ default: { limit: 60 * T, ttl: 60_000 } })
  async run(
    @Query(new ZodPipe(searchParamsSchema)) params: SearchParams,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SearchResponse> {
    const meta = { userId: req.user?.id, sessionId: this.sessionId(req, res) };
    if (params.category !== 'institutions' || (await this.access.canView(req.user)))
      return this.search.search(params, meta);
    const r = await this.search.search({ ...params, page: 1 }, meta);
    const results = r.results.slice(0, FREE_RESULTS);
    const locked = params.preview ? 0 : r.total - results.length;
    return { ...r, results, ...(locked > 0 ? { locked } : {}) };
  }

  /** Top-rated verified listings for the home page table. Ranked by reviews only (no Featured), not logged. */
  @Get('top')
  @Header('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600')
  top(@Query(new ZodPipe(topSchema)) q: z.infer<typeof topSchema>) {
    // The same answer for everyone (cached), so it must not be a way around the pass.
    const few = env.ACCESS_PASS_REQUIRED && q.category === 'institutions';
    return this.search.topRated(q.category, few ? Math.min(q.limit, FREE_RESULTS) : q.limit);
  }

  /** The well-known areas (Ntinda, Kisaasi…) with the number of schools of this search in each. */
  @Get('areas')
  @Header('Cache-Control', 'public, max-age=60, s-maxage=120')
  @Throttle({ default: { limit: 60 * T, ttl: 60_000 } })
  areas(@Query(new ZodPipe(searchParamsSchema)) params: SearchParams) {
    return this.search.areaCounts(params);
  }

  /** Places in Uganda for the Location box ("Mengo" → Mengo, Kampala), from Google Maps or OpenStreetMap. */
  @Get('places')
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 30 * T, ttl: 60_000 } })
  async placeList(@Query(new ZodPipe(placesSchema)) q: z.infer<typeof placesSchema>) {
    return this.search.withOurPages(await this.places.suggest(q.q, q.session));
  }

  /** Where a picked Google place is. */
  @Get('places/point')
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 30 * T, ttl: 60_000 } })
  async placePoint(@Query(new ZodPipe(pointSchema)) q: z.infer<typeof pointSchema>) {
    const point = await this.places.point(q.id, q.session);
    if (!point) throw new NotFoundException('Place not found');
    return point;
  }

  /** Numbers for the header search: schools, courses and materials that match the words. */
  @Get('matches')
  @Throttle({ default: { limit: 120 * T, ttl: 60_000 } })
  matches(@Query(new ZodPipe(matchesSchema)) { q }: z.infer<typeof matchesSchema>) {
    return this.search.matches(q);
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
