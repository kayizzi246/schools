import { Injectable } from '@nestjs/common';
import { Prisma } from '@edu/db';
import {
  AREAS_ON_MAP,
  areaKey,
  CATEGORIES,
  DEFAULT_SETTINGS,
  FILTER_KEYS,
  INSTITUTION_TYPES,
  kmBetween,
  MATERIAL_LEVELS,
  MATERIAL_TYPES,
  PAGE_SIZE,
  SCHOOL_LEVELS,
  searchParamsSchema,
  type Area,
  type AreaCount,
  type Category,
  type NotSaid,
  type SearchParams,
  type SearchMatches,
  type SearchResponse,
  type SearchResult,
  type Suggestion,
} from '@edu/shared';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { nameKey } from '../admin/access-file';
import { PlacesService, type PlaceRow } from './places.service';
import { understand, guessCategory, type Understood } from './understand';
import { cacheKey, getCached, setCached } from './search-cache';
import { publicUrl } from '../storage/storage.util';
import { PLATFORM_SELLER } from '../auth/ownership.service';

const sql = Prisma.sql;
const join = Prisma.join;
const empty = Prisma.empty;

interface Ctx {
  p: SearchParams;
  /** Second try at reading the words: repairs spelling (see understand.ts). */
  loose?: boolean;
  /** Also the schools that have not said their fees, day or boarding, or gender (see asksFor). */
  unsure?: boolean;
  /** Point used for distance (GPS or district centre); null when unknown. */
  point: { lat: number; lng: number } | null;
  radiusKm: number | null;
  /** District ids from ?where= when it names a district. */
  whereDistrictIds: string[] | null;
  /** Free-text place from ?where= when it is not a district (matched against address). */
  wherePlace: string | null;
  /** That place on the map (Google Maps or OpenStreetMap): listings within its radius match too. */
  placeArea: { lat: number; lng: number; radiusKm: number } | null;
}

type Row = Record<string, unknown> & { id: string; score?: number };

/** How far the search goes when nothing is as close as asked. */
const WIDER_KM = [3, 5, 10, 20, 50, 100];
/** An address that names the place counts only this close to it: there is a Ntinda in Mukono too. */
const SAME_NAME_KM = 20;
/** Parents' reviews first; then the schools without one by their rank in the national exams (owner, 2026-12-30). */
const SCHOOL_RATING = sql`CASE WHEN "reviewCount" > 0 THEN rating * 10 + LEAST("reviewCount", 50) / 50.0
  WHEN "examRank" IS NOT NULL THEN 1.0 / ("examRank" + CASE LEFT("examRankIn", 3) WHEN 'UAC' THEN 0 WHEN 'UCE' THEN 0.3 ELSE 0.6 END)
  ELSE 0 END`;
/** An international school: its type, its curriculum or its name says so (owner, 2026-12-30). */
const INTERNATIONAL = sql`(s.type = 'INTERNATIONAL_SCHOOL' OR s.curricula && ARRAY['CAMBRIDGE','OXFORD','IB']::"Curriculum"[]
  OR s.name ~* ${"\\m(international|internatinal|internatioal|int['’]?l|int|inter)\\M"})`;

const HAS_FEES = sql`EXISTS (SELECT 1 FROM "SchoolFee" f0 WHERE f0."schoolId" = s.id)`;

/** "3.4", or about "3" when only the village or sub-county is known. */
function distanceOf(r: Row) {
  if (r.distanceKm === null || r.distanceKm === undefined) return { distanceKm: null };
  const km = Number(r.distanceKm);
  const about = r.lat === null && r.placeLevel !== 'SCHOOL';
  return about
    ? { distanceKm: Math.max(1, Math.round(km)), distanceAbout: true }
    : { distanceKm: Math.round(km * 10) / 10 };
}

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly places: PlacesService,
  ) {}

  // ───────────── public entry points ─────────────

  async search(p: SearchParams, meta: { userId?: string; sessionId?: string } = {}): Promise<SearchResponse> {
    const started = Date.now();
    const key = p.lat === undefined && p.lng === undefined ? await cacheKey(p) : null;
    const cached = await getCached<SearchResponse>(key);
    const response = cached ?? (await this.compute(p));
    if (!cached) await setCached(key, response);
    if (p.preview) return response;

    const log = await this.prisma.searchLog.create({
      data: {
        category: p.category,
        query: p.q ?? null,
        filters: this.activeFilters(p) as Prisma.InputJsonValue,
        sort: p.sort,
        page: p.page,
        resultsCount: response.total,
        userId: meta.userId,
        sessionId: meta.sessionId,
        tookMs: Date.now() - started,
      },
    });
    return { ...response, searchId: log.id };
  }

  /** Highest-rated results (institutions, not programmes), for the home page. Not logged; never Featured. */
  async topRated(category: 'schools' | 'institutions' | 'materials', limit: number) {
    // limit can exceed one page (PAGE_SIZE): read pages in order until we have enough. Each page is cached.
    const results: SearchResponse['results'] = [];
    for (let page = 1; results.length < limit; page++) {
      const p = searchParamsSchema.parse({
        category,
        sort: 'rating',
        page,
        ...(category === 'institutions' ? { view: 'institutions' } : {}),
      });
      const key = await cacheKey(p);
      const cached = await getCached<SearchResponse>(key);
      const response = cached ?? (await this.compute(p));
      if (!cached) await setCached(key, response);
      results.push(...response.results);
      if (response.results.length < PAGE_SIZE) break; // last page
    }
    return { category, results: results.slice(0, limit) };
  }

  /**
   * The well-known areas with the number of schools of this search in each ("Ntinda 24"), for the Location box and
   * the area buttons. The place in the search is left out: the areas are the other choices.
   */
  async areaCounts(asked: SearchParams): Promise<AreaCount[]> {
    const p: SearchParams = {
      ...asked,
      category: 'schools',
      page: 1,
      sort: 'relevance',
      district: undefined,
      where: undefined,
      lat: undefined,
      lng: undefined,
      radiusKm: undefined,
    };
    const key = await cacheKey({ areas: 1, ...p });
    const cached = await getCached<AreaCount[]>(key);
    if (cached) return cached;
    const w = this.schoolWhere(await this.context(p));
    const rows = await this.prisma.$queryRaw<
      { lat: number | null; lng: number | null; address: string | null; vague: boolean }[]
    >(sql`SELECT COALESCE(s.lat, s."placeLat") AS lat, COALESCE(s.lng, s."placeLng") AS lng, lower(s.address) AS address,
        COALESCE(s."placeLevel" = 'DISTRICT', false) AS vague
      FROM "School" s JOIN "District" d ON d.id = s."districtId" WHERE ${join(w, ' AND ')}`);
    // The same rule as placeSql, for all areas at once.
    const out = AREAS_ON_MAP.map((a) => {
      const named = new RegExp(`\\b${a.name.toLowerCase()}\\b`);
      const schools = rows.filter((r) => {
        if (r.lat === null || r.lng === null) return Boolean(r.address && named.test(r.address));
        if (Math.abs(r.lat - a.lat) > 0.2) return false;
        const km = kmBetween(a, { lat: r.lat, lng: r.lng });
        return (
          (!r.vague && km <= a.radiusKm) ||
          (km <= SAME_NAME_KM && Boolean(r.address && named.test(r.address)))
        );
      }).length;
      return { ...a, schools };
    });
    await setCached(key, out);
    return out;
  }

  private async compute(p: SearchParams): Promise<SearchResponse> {
    let ctx = await this.context(p);
    const featuredPerPage = await this.settings.get('featuredPerPage', DEFAULT_SETTINGS.featuredPerPage);

    let { total, results } = await this.runCategory(ctx, featuredPerPage);
    // Nothing found: read the words once more, with the spelling repaired.
    if (total === 0 && p.q) {
      const loose = { ...ctx, loose: true };
      if (JSON.stringify(this.read(ctx)) !== JSON.stringify(this.read(loose))) {
        // Also when it finds nothing: the suggestions then know the place ("secondry gulu").
        ctx = loose;
        ({ total, results } = await this.runCategory(ctx, featuredPerPage));
      }
    }
    // "No boarding schools in Kira" is not true when they have only not told us: show them, and say so.
    const about = p.category === 'schools' ? this.asksFor(ctx) : [];
    if (total === 0 && about.length && !ctx.unsure) {
      ctx = { ...ctx, unsure: true };
      ({ total, results } = await this.runCategory(ctx, featuredPerPage));
    }
    // Nothing that close: the nearest ones instead of an empty page (owner, 2026-12-30: "make sure locations work well").
    let widerKm: number | undefined;
    if (total === 0 && ctx.point && p.category !== 'materials' && !p.preview) {
      const asked = ctx.placeArea?.radiusKm ?? ctx.radiusKm;
      for (const km of asked ? WIDER_KM.filter((k) => k > asked) : []) {
        const wider: Ctx = ctx.placeArea
          ? { ...ctx, placeArea: { ...ctx.placeArea, radiusKm: km } }
          : { ...ctx, radiusKm: km };
        const more = await this.runCategory(wider, featuredPerPage);
        if (!more.total) continue;
        ctx = wider;
        ({ total, results } = more);
        widerKm = km;
        break;
      }
    }
    if (p.preview)
      return {
        category: p.category,
        total,
        page: p.page,
        pageSize: PAGE_SIZE,
        counts: { [p.category]: total },
        results: [],
      };
    let notSaid: SearchResponse['notSaid'];
    if (about.length && total > 0) {
      const other = await this.countSchools({ ...ctx, unsure: !ctx.unsure });
      const count = Math.abs(other - total);
      if (count) notSaid = { count, about, shown: Boolean(ctx.unsure) };
    }
    const counts = await this.categoryCounts(ctx);
    counts[p.category] = total;

    const response: SearchResponse = {
      category: p.category,
      total,
      page: p.page,
      pageSize: PAGE_SIZE,
      counts,
      results,
    };
    const readAs = this.read(ctx).readAs;
    if (readAs.length) response.readAs = readAs;
    if (widerKm) response.widerKm = widerKm;
    if (notSaid) response.notSaid = notSaid;
    if (total === 0) response.suggestions = await this.emptySuggestions(ctx, featuredPerPage);

    return response;
  }

  async logClick(searchId: string, clickedId: string) {
    await this.prisma.searchLog.updateMany({ where: { id: searchId, clickedId: null }, data: { clickedId } });
  }

  /**
   * Autocomplete: grouped, typo-tolerant (trigram), max 8. A name that starts with the words comes first, then a school
   * that has every word in its name, address or district ("hillside naalya"), then names that are nearly the same.
   */
  async suggest(q: string): Promise<Suggestion[]> {
    const term = q.trim().slice(0, 60);
    if (term.length < 2) return [];
    const like = `%${term}%`;
    const flat = (t: Prisma.Sql) => sql`regexp_replace(lower(${t}), '[^a-z0-9 ]', '', 'g')`;
    const plain = term.toLowerCase().replace(/[^a-z0-9 ]/g, '');
    const words = plain.split(' ').filter((w) => w.length > 1);
    const starts = (t: Prisma.Sql) =>
      plain ? sql`CASE WHEN starts_with(${flat(t)}, ${plain}) THEN 3 ELSE 0 END` : sql`0`;
    const everyWord =
      words.length > 1
        ? join(
            words.map((w) => sql`${flat(sql`concat_ws(' ', s.name, s.address, d.name)`)} LIKE ${`%${w}%`}`),
            ' AND ',
          )
        : sql`FALSE`;
    const rows = await this.prisma.$queryRaw<
      {
        type: Suggestion['type'];
        label: string;
        value: string;
        href: string | null;
        sim: number;
        hint: string | null;
      }[]
    >(sql`
      (SELECT 'district' AS type, d.name AS label, d.slug AS value, NULL AS href, ${starts(sql`d.name`)} + 0.5 + GREATEST(similarity(d.name, ${term}), word_similarity(${term}, d.name)) AS sim, NULL AS hint
         FROM "District" d WHERE d.name % ${term} OR d.name ILIKE ${like} OR word_similarity(${term}, d.name) > 0.5 ORDER BY sim DESC LIMIT 3)
      UNION ALL
      (SELECT 'school', s.name, s.slug, '/schools/' || s.slug,
              ${starts(sql`s.name`)} + CASE WHEN ${everyWord} THEN 2 ELSE 0 END + GREATEST(similarity(s.name, ${term}), word_similarity(${term}, s.name)) AS sim,
              concat_ws(', ', nullif(left(s.address, 60), ''), CASE WHEN s.address ILIKE '%' || d.name || '%' THEN NULL ELSE d.name END)
         FROM "School" s JOIN "District" d ON d.id = s."districtId"
        WHERE s.status = 'VERIFIED' AND (s.name % ${term} OR s.name ILIKE ${like} OR word_similarity(${term}, s.name) > 0.5 OR (${everyWord}))
        ORDER BY sim DESC, (s."minFeeUGX" IS NOT NULL) DESC, s."examRank" ASC NULLS LAST, s."popularity30d" DESC, s.id LIMIT 5)
      UNION ALL
      (SELECT 'institution', i.name, i.slug, '/institutions/' || i.slug, ${starts(sql`i.name`)} + GREATEST(similarity(i.name, ${term}), word_similarity(${term}, i.name), similarity(coalesce(i."shortName", ''), ${term})), d.name
         FROM "Institution" i JOIN "District" d ON d.id = i."districtId" WHERE i.status = 'VERIFIED' AND (i.name % ${term} OR i.name ILIKE ${like} OR i."shortName" ILIKE ${like} OR word_similarity(${term}, i.name) > 0.5) ORDER BY 5 DESC LIMIT 2)
      UNION ALL
      (SELECT DISTINCT ON (p.name) 'programme', p.name, p.name, NULL, GREATEST(similarity(p.name, ${term}), word_similarity(${term}, p.name)), NULL
         FROM "Programme" p JOIN "Institution" i ON i.id = p."institutionId"
        WHERE p.status = 'PUBLISHED' AND i.status = 'VERIFIED' AND (p.name % ${term} OR p.name ILIKE ${like} OR word_similarity(${term}, p.name) > 0.5) ORDER BY p.name, 5 DESC LIMIT 3)
      UNION ALL
      (SELECT 'subject', sb.name, sb.slug, NULL, GREATEST(similarity(sb.name, ${term}), word_similarity(${term}, sb.name)), NULL
         FROM "Subject" sb WHERE sb.name % ${term} OR sb.name ILIKE ${like} OR word_similarity(${term}, sb.name) > 0.5 ORDER BY 5 DESC LIMIT 2)
    `);
    return rows
      .sort((a, b) => b.sim - a.sim)
      .slice(0, 8)
      .map(({ type, label, value, href, hint }) => ({
        type,
        label,
        value,
        href: href ?? undefined,
        hint: hint || undefined,
      }));
  }

  /**
   * Google Maps knows schools too: one that is here gets the address of its page, so a tap opens the school itself and
   * not the schools round it (owner, 2026-12-30). The same name in the same district, or the only one with that name.
   */
  async withOurPages(rows: PlaceRow[]): Promise<PlaceRow[]> {
    const schools = rows.filter((r) =>
      /school|college|academy|kindergarten|nursery|\b[ps]\W?s\b/i.test(r.name),
    );
    if (!schools.length) return rows;
    const found = await Promise.all(
      schools.map(async (r) => {
        const near = await this.prisma.$queryRaw<{ name: string; slug: string; district: string }[]>(
          sql`SELECT s.name, s.slug, d.name AS district FROM "School" s JOIN "District" d ON d.id = s."districtId"
               WHERE s.status = 'VERIFIED' AND s.name % ${r.name} ORDER BY similarity(s.name, ${r.name}) DESC LIMIT 20`,
        );
        const same = near.filter((s) => nameKey(s.name) === nameKey(r.name));
        const there = same.filter((s) => r.area.toLowerCase().includes(s.district.toLowerCase()));
        const one = there.length === 1 ? there[0] : !there.length && same.length === 1 ? same[0] : null;
        return [r, one && `/schools/${one.slug}`] as const;
      }),
    );
    const page = new Map(found);
    return rows.map((r) => (page.get(r) ? { ...r, href: page.get(r)! } : r));
  }

  /** How many schools, courses and materials match, and the directory the words most likely mean (header search). */
  async matches(q: string): Promise<SearchMatches> {
    const p = searchParamsSchema.parse({ q });
    const key = await cacheKey({ matches: p.q });
    const hit = await getCached<SearchMatches>(key);
    if (hit) return hit;
    const ctx = await this.context(p);
    const [strict, loose] = [
      await this.categoryCounts(ctx),
      await this.categoryCounts({ ...ctx, loose: true }),
    ];
    const counts = Object.fromEntries(CATEGORIES.map((c) => [c, strict[c] || loose[c] || 0])) as Record<
      Category,
      number
    >;
    const guess = guessCategory(p.q ?? '');
    const best = counts[guess] ? guess : [...CATEGORIES].sort((a, b) => counts[b] - counts[a])[0]!;
    const result = { counts, best };
    await setCached(key, result);
    return result;
  }

  // ───────────── the words of a search ─────────────

  private read(ctx: Ctx, category: Category = ctx.p.category): Understood {
    return understand(ctx.p.q, category, ctx.loose);
  }

  /** What the words mean, or a listing that simply has this name ("Day Star School", "Kira College"). */
  private readOrNamed(u: Understood, cond: Prisma.Sql[], t: Prisma.Sql, q: string) {
    // With an area ("namugongo primary") only the name itself: the search text holds the address too, and there is a
    // Namugongo in Kaliro.
    const words = u.area
      ? sql`to_tsvector('simple', ${t}.name) @@ websearch_to_tsquery('simple', ${q})`
      : sql`${t}."searchVector" @@ ${this.textQuery(q)}`;
    const named = sql`(${words} OR ${t}.name ILIKE ${`%${q}%`})`;
    if (!cond.length) return u.readAs.length || !u.rest ? sql`TRUE` : named;
    return sql`((${join(cond, ' AND ')}) OR ${named})`;
  }

  /** What this search asks that many schools have not told us. */
  private asksFor(ctx: Ctx): NotSaid[] {
    const { p } = ctx;
    const u = this.read(ctx, 'schools');
    const out: NotSaid[] = [];
    if (p.feesMin !== undefined || p.feesMax !== undefined || u.maxUGX) out.push('fees');
    if (p.boarding || u.day || u.boarding) out.push('boarding');
    if (p.gender || u.gender) out.push('gender');
    return out;
  }

  /** The school has told us all of it. */
  private saidSql(about: NotSaid[]) {
    const c: Prisma.Sql[] = [];
    if (about.includes('fees')) c.push(HAS_FEES);
    if (about.includes('boarding') || about.includes('gender')) c.push(sql`s."categoryKnown"`);
    return c.length ? join(c, ' AND ') : sql`TRUE`;
  }

  private async countSchools(ctx: Ctx) {
    const [r] = await this.prisma.$queryRaw<{ n: number }[]>(
      sql`SELECT count(*)::int n FROM "School" s JOIN "District" d ON d.id = s."districtId" WHERE ${join(this.schoolWhere(ctx), ' AND ')}`,
    );
    return r?.n ?? 0;
  }

  /** A well-known area: near its middle on the map, or its name in the address. */
  private areaSql(area: Area, t: Prisma.Sql) {
    // Whole words: "Kira" is not "Kakira".
    const byText = sql`${t}.address ~* ${`\\m${area.name}\\M`}`;
    if (area.lat === undefined || area.lng === undefined) return byText;
    const pt = this.pointSql({ lat: area.lat, lng: area.lng });
    // Not a place of the same name far away (as in placeSql).
    return sql`(${this.within(t, pt, Math.max(3, area.radiusKm ?? 3))} OR (${byText}
      AND (${t}.location IS NULL OR ST_DWithin(${t}.location, ${pt}, ${SAME_NAME_KM * 1000}))))`;
  }

  // ───────────── context ─────────────

  private async context(asked: SearchParams): Promise<Ctx> {
    // "Cheap schools", "best schools": the order comes from the words, unless one was picked.
    const sort = understand(asked.q, asked.category).sort;
    const p = sort && asked.sort === 'relevance' ? { ...asked, sort } : asked;
    const unsure = p.unsure;
    let point = p.lat !== undefined && p.lng !== undefined ? { lat: p.lat, lng: p.lng } : null;
    let whereDistrictIds: string[] | null = null;
    let wherePlace: string | null = null;
    // A place picked in the Location box comes with its own point: search round it, whatever its name looks like
    // ("Kampala Road" is not all of Kampala).
    if (p.where && point)
      return {
        p,
        unsure,
        point,
        radiusKm: null,
        whereDistrictIds,
        wherePlace: p.where,
        placeArea: { ...point, radiusKm: p.radiusKm ?? 3 },
      };
    // One of our own areas ("Ntinda"): its point is known, and it is the one in Kampala.
    const own = p.where && AREAS_ON_MAP.find((a) => areaKey(a.name) === areaKey(p.where!));
    if (own) {
      const at = { lat: own.lat, lng: own.lng };
      return {
        p,
        unsure,
        point: at,
        radiusKm: null,
        whereDistrictIds,
        wherePlace: p.where!,
        placeArea: { ...at, radiusKm: p.radiusKm ?? own.radiusKm },
      };
    }
    if (p.where && !['near me', 'anywhere', 'uganda'].includes(p.where)) {
      const d = await this.prisma.$queryRaw<{ id: string; lat: number | null; lng: number | null }[]>(sql`
        SELECT id, lat, lng FROM "District"
         WHERE slug = ${p.where.replace(/\s+/g, '-')} OR lower(name) = ${p.where} OR similarity(name, ${p.where}) > 0.45
         ORDER BY (slug = ${p.where.replace(/\s+/g, '-')}) DESC, similarity(name, ${p.where}) DESC LIMIT 1`);
      if (d[0]) {
        whereDistrictIds = [d[0].id];
        if (!point && d[0].lat !== null && d[0].lng !== null) point = { lat: d[0].lat, lng: d[0].lng };
      } else wherePlace = p.where;
    }
    // A place that is not a district ("Mengo"): look it up on the map, so the search covers that area only.
    let placeArea: Ctx['placeArea'] = null;
    if (wherePlace) {
      const found = await this.places.first(wherePlace).catch(() => null);
      if (found) {
        placeArea = { lat: found.lat, lng: found.lng, radiusKm: p.radiusKm ?? found.radiusKm };
        point ??= { lat: found.lat, lng: found.lng };
      }
    }
    return { p, unsure, point, radiusKm: p.radiusKm ?? null, whereDistrictIds, wherePlace, placeArea };
  }

  private activeFilters(p: SearchParams) {
    const out: Record<string, unknown> = {};
    for (const k of FILTER_KEYS) if (p[k] !== undefined) out[k] = p[k];
    if (p.lat !== undefined && !p.where) out.nearMe = true; // never store coordinates
    return out;
  }

  private runCategory(ctx: Ctx, featuredPerPage: number) {
    switch (ctx.p.category) {
      case 'institutions':
        return ctx.p.view === 'institutions'
          ? this.institutions(ctx, featuredPerPage)
          : this.programmes(ctx, featuredPerPage);
      case 'materials':
        return this.materials(ctx);
      default:
        return this.schools(ctx, featuredPerPage);
    }
  }

  // ───────────── shared scoring pieces ─────────────

  private textQuery(q: string) {
    return sql`(websearch_to_tsquery('simple', ${q}) || websearch_to_tsquery('english', ${q}))`;
  }

  private ratingScore(alias: string) {
    const a = Prisma.raw(alias);
    // Bayesian average with m = 5 and prior 3.8, normalised to 0–1
    return sql`((${a}."reviewCount" * ${a}."avgRating" + 5 * 3.8) / (${a}."reviewCount" + 5) / 5.0)`;
  }

  /** A named place: within its radius on the map, or its name in the address (listings without a map pin). */
  private placeSql(ctx: Ctx, t: Prisma.Sql) {
    if (!ctx.placeArea) return sql`${t}.address ILIKE ${`%${ctx.wherePlace}%`}`;
    const pt = this.pointSql(ctx.placeArea);
    // Whole words ("Kira" is not "Kakira"), and not a place of the same name far away.
    const word = `\\m${ctx.wherePlace!.replace(/[^\p{L}\p{N} ]/gu, '.')}\\M`;
    return sql`(${this.within(t, pt, ctx.placeArea.radiusKm)} OR (${t}.address ~* ${word}
      AND (${t}.location IS NULL OR ST_DWithin(${t}.location, ${pt}, ${SAME_NAME_KM * 1000}))))`;
  }

  /** A listing of which only the district is known counts only when the search is wide enough for that to be true. */
  private within(t: Prisma.Sql, pt: Prisma.Sql, km: number) {
    const near = sql`ST_DWithin(${t}.location, ${pt}, ${km * 1000})`;
    return km >= 20 ? near : sql`(${near} AND ${t}."placeLevel" IS DISTINCT FROM 'DISTRICT')`;
  }

  private pointSql(pt: { lat: number; lng: number }) {
    return sql`ST_SetSRID(ST_MakePoint(${pt.lng}, ${pt.lat}), 4326)::geography`;
  }

  private distanceExpr(t: Prisma.Sql, ctx: Ctx) {
    return ctx.point
      ? sql`(CASE WHEN ${t}."placeLevel" = 'DISTRICT' THEN NULL ELSE ST_Distance(${t}.location, ${this.pointSql(ctx.point)}) / 1000.0 END)`
      : sql`NULL::float`;
  }

  private orderBy(
    ctx: Ctx,
    map: {
      price: Prisma.Sql;
      rating: Prisma.Sql;
      newest: Prisma.Sql;
      popular: Prisma.Sql;
      distance?: Prisma.Sql;
    },
  ) {
    switch (ctx.p.sort) {
      case 'price_asc':
        return sql`${map.price} ASC NULLS LAST, id ASC`;
      case 'price_desc':
        return sql`${map.price} DESC NULLS LAST, id ASC`;
      case 'rating':
        return sql`${map.rating} DESC, id ASC`;
      case 'newest':
        return sql`${map.newest} DESC NULLS LAST, id ASC`;
      case 'popular':
        return sql`${map.popular} DESC, id ASC`;
      case 'distance':
        return map.distance && ctx.point
          ? sql`${map.distance} ASC NULLS LAST, id ASC`
          : sql`score DESC, id ASC`;
      default:
        return sql`score DESC, id ASC`;
    }
  }

  private async paged(
    ctx: Ctx,
    featuredPerPage: number,
    build: (opts: { featuredOnly: boolean; excludeIds: string[] }) => {
      count: Prisma.Sql;
      rows: Prisma.Sql;
      order: Prisma.Sql;
    },
  ) {
    // Featured: ≤ N, matching all filters, page 1 only, daily rotation; never repeated in the organic list.
    // Featured are pinned only for "Best match"; an explicit sort (price, distance…) is always respected.
    let featured: Row[] = [];
    if (featuredPerPage > 0 && ctx.p.sort === 'relevance') {
      const f = build({ featuredOnly: true, excludeIds: [] });
      featured = await this.prisma.$queryRaw<Row[]>(
        sql`SELECT * FROM (${f.rows}) x ORDER BY md5(x.id || current_date::text) LIMIT ${featuredPerPage}`,
      );
    }
    const excludeIds = featured.map((r) => r.id);
    const o = build({ featuredOnly: false, excludeIds });
    const [countRow, rows] = await Promise.all([
      this.prisma.$queryRaw<{ n: number }[]>(sql`SELECT count(*)::int AS n FROM (${o.count}) c`),
      this.prisma.$queryRaw<Row[]>(
        sql`SELECT * FROM (${o.rows}) x ORDER BY ${o.order} LIMIT ${PAGE_SIZE} OFFSET ${(ctx.p.page - 1) * PAGE_SIZE}`,
      ),
    ]);
    const total = (countRow[0]?.n ?? 0) + featured.length;
    const page: Row[] =
      ctx.p.page === 1 ? [...featured.map((r) => ({ ...r, featured: true })), ...rows] : rows;
    return { total, rows: page };
  }

  // ───────────── schools ─────────────

  schoolWhere(ctx: Ctx, opts: { skip?: string } = {}) {
    const p = ctx.p;
    const w: Prisma.Sql[] = [sql`s.status = 'VERIFIED'`];
    const skip = (k: string) => opts.skip === k;
    // "unsure": a school that has not said counts too.
    const kind = (is: Prisma.Sql) =>
      ctx.unsure ? sql`(NOT s."categoryKnown" OR ${is})` : sql`(s."categoryKnown" AND ${is})`;
    const fees = () => {
      const fits = sql`EXISTS (SELECT 1 FROM "SchoolFee" f WHERE ${this.feeCond(ctx)})`;
      return ctx.unsure ? sql`(NOT ${HAS_FEES} OR ${fits})` : fits;
    };
    if (p.q) {
      const u = this.read(ctx, 'schools');
      const c: Prisma.Sql[] = [];
      for (const l of u.levels) c.push(sql`s.levels && ${l}::"SchoolLevel"[]`);
      if (u.day) c.push(kind(sql`s."boardingType" IN ('DAY','BOTH')`));
      if (u.boarding) c.push(kind(sql`s."boardingType" IN ('BOARDING','BOTH')`));
      if (u.gender) c.push(kind(sql`s.gender = ${u.gender}::"Gender"`));
      if (u.religion) c.push(sql`s.religion = ${u.religion}::"Religion"`);
      if (u.international) c.push(INTERNATIONAL);
      if (u.curricula) c.push(sql`s.curricula && ${u.curricula}::"Curriculum"[]`);
      if (u.maxUGX) c.push(fees());
      if (u.district) c.push(sql`d.slug = ${u.district.slug}`);
      if (u.area) c.push(this.areaSql(u.area, sql`s`));
      if (u.rest)
        c.push(
          sql`(s."searchVector" @@ ${this.textQuery(u.rest)} OR s.name % ${u.rest} OR s.name ILIKE ${`%${u.rest}%`} OR s.address ILIKE ${`%${u.rest}%`})`,
        );
      w.push(this.readOrNamed(u, c, sql`s`, p.q));
    }
    if (ctx.whereDistrictIds && !skip('where'))
      w.push(sql`s."districtId" IN (${join(ctx.whereDistrictIds)})`);
    if (ctx.wherePlace && !skip('where')) w.push(this.placeSql(ctx, sql`s`));
    if (p.district?.length && !skip('district')) w.push(sql`d.slug IN (${join(p.district)})`);
    if (ctx.point && ctx.radiusKm && !skip('radiusKm'))
      w.push(this.within(sql`s`, this.pointSql(ctx.point), ctx.radiusKm));
    const levels = p.level?.filter((l) => (SCHOOL_LEVELS as readonly string[]).includes(l));
    if (levels?.length && !skip('level')) w.push(sql`s.levels && ${levels}::"SchoolLevel"[]`);
    if (p.boarding && !skip('boarding'))
      w.push(
        kind(
          p.boarding === 'BOTH'
            ? sql`s."boardingType" = 'BOTH'`
            : sql`s."boardingType" IN (${p.boarding}::"BoardingType", 'BOTH')`,
        ),
      );
    if (p.gender && !skip('gender')) w.push(kind(sql`s.gender = ${p.gender}::"Gender"`));
    if (p.curriculum?.length && !skip('curriculum'))
      w.push(sql`s.curricula && ${p.curriculum}::"Curriculum"[]`);
    if (p.religion?.length && !skip('religion'))
      w.push(sql`s.religion IN (${join(p.religion.map((r) => sql`${r}::"Religion"`))})`);
    if (p.schoolType?.length && !skip('schoolType'))
      w.push(
        sql`(s.type IN (${join(p.schoolType.map((t) => sql`${t}::"SchoolType"`))})${p.schoolType.includes('INTERNATIONAL_SCHOOL') ? sql` OR ${INTERNATIONAL}` : empty})`,
      );
    if (p.ownership?.length && !skip('ownership'))
      w.push(sql`s.ownership IN (${join(p.ownership.map((o) => sql`${o}::"SchoolOwnership"`))})`);
    if (p.ratingMin && !skip('ratingMin')) w.push(sql`s."avgRating" >= ${p.ratingMin}`);
    if (p.facilities?.length && !skip('facilities'))
      w.push(
        sql`(SELECT count(*) FROM "_FacilityToSchool" fs JOIN "Facility" f ON f.id = fs."A" WHERE fs."B" = s.id AND f.slug IN (${join(p.facilities)})) = ${p.facilities.length}`,
      );
    if ((p.feesMin !== undefined || p.feesMax !== undefined) && !skip('feesMin') && !skip('feesMax'))
      w.push(fees());
    return w;
  }

  /** Fee rows that count for "fees from": the chosen boarding type and fee range. */
  private feeCond(ctx: Ctx) {
    const p = ctx.p;
    const c: Prisma.Sql[] = [sql`f."schoolId" = s.id`];
    const u = this.read(ctx, 'schools');
    const boarding = p.boarding ?? (u.boarding === u.day ? undefined : u.boarding ? 'BOARDING' : 'DAY');
    if (boarding === 'DAY' || boarding === 'BOARDING')
      c.push(sql`f."boardingType" = ${boarding}::"BoardingType"`);
    if (u.maxUGX) c.push(sql`f."tuitionUGX" <= ${u.maxUGX}`);
    if (p.feesMin !== undefined) c.push(sql`f."tuitionUGX" >= ${p.feesMin}`);
    if (p.feesMax !== undefined) c.push(sql`f."tuitionUGX" <= ${p.feesMax}`);
    return join(c, ' AND ');
  }

  private async schools(ctx: Ctx, featuredPerPage: number) {
    const p = ctx.p;
    const dist = this.distanceExpr(sql`s`, ctx);
    const u = this.read(ctx);
    const words = u.rest || p.q || '';
    const textScore = p.q
      ? sql`GREATEST(LEAST(1, ts_rank_cd(s."searchVector", ${this.textQuery(words)}) * 4), similarity(s.name, ${p.q}), similarity(s.name, ${words}), CASE WHEN s.name ILIKE ${`%${p.q}%`} THEN 0.8 ELSE 0.5 END)`
      : sql`0`;
    const radius = ctx.radiusKm ?? 25;
    const distScore = ctx.point ? sql`GREATEST(0, 1 - LEAST(${dist}, ${radius}) / ${radius})` : sql`0`;
    const score = sql`(40 * ${textScore} + 15 * ${distScore} + 15 * s."profileScore" / 100.0 + 15 * ${this.ratingScore('s')}
      + 5 * CASE WHEN s."responseTimeMins" IS NULL THEN 0.5 ELSE GREATEST(0, LEAST(1, 1 - (s."responseTimeMins" - 120) / 4200.0)) END
      + 10 * LEAST(1, ln(1 + s."popularity30d") / ln(501)))`;
    const feesFrom =
      p.feesMin !== undefined ||
      p.feesMax !== undefined ||
      p.boarding === 'DAY' ||
      p.boarding === 'BOARDING' ||
      u.day ||
      u.boarding ||
      u.maxUGX
        ? // A school found by its name alone may have no such fee: show its lowest.
          sql`COALESCE((SELECT min(f."tuitionUGX") FROM "SchoolFee" f WHERE ${this.feeCond(ctx)}), s."minFeeUGX")`
        : sql`s."minFeeUGX"`;

    // The schools that did say come first; a paid place is only for one that is known to fit.
    const said = ctx.unsure ? this.saidSql(this.asksFor(ctx)) : sql`TRUE`;
    // Somebody who types the name of a school gets that school first, with or without fees.
    const flat = (t: Prisma.Sql) => sql`regexp_replace(lower(${t}), '[^a-z0-9 ]', '', 'g')`;
    const typed = (p.q ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, '')
      .trim();
    const named = !typed
      ? sql`FALSE`
      : u.rest && typed.includes(' ')
        ? sql`starts_with(${flat(sql`s.name`)}, ${typed})`
        : sql`${flat(sql`s.name`)} = ${typed}`;
    const { total, rows } = await this.paged(ctx, featuredPerPage, ({ featuredOnly, excludeIds }) => {
      const w = this.schoolWhere(ctx);
      if (featuredOnly) w.push(said);
      if (featuredOnly)
        w.push(sql`s."isFeatured" AND (s."featuredUntil" IS NULL OR s."featuredUntil" > now())`);
      if (excludeIds.length) w.push(sql`s.id NOT IN (${join(excludeIds)})`);
      const from = sql`FROM "School" s JOIN "District" d ON d.id = s."districtId" WHERE ${join(w, ' AND ')}`;
      return {
        count: sql`SELECT s.id ${from}`,
        rows: sql`SELECT s.id, s.slug, s.name, s.type::text AS type, s.levels::text[] AS levels, CASE WHEN s."categoryKnown" THEN s."boardingType"::text ELSE '' END AS "boardingType", CASE WHEN s."categoryKnown" THEN s.gender::text ELSE '' END AS gender,
            s.curricula::text[] AS curricula, s."avgRating" AS rating, s."reviewCount", s.lat, s.lng, s."placeLevel", s."examRank", s."examRankIn", d.name AS district, s.address,
            ${feesFrom} AS "feesFrom", ${dist} AS "distanceKm", ${score} AS score, s."verifiedAt", s."popularity30d", (${said}) AS said, (${named}) AS named,
            s."logoKey", (NOT s."needsClaim" OR EXISTS (SELECT 1 FROM "Membership" m WHERE m."schoolId" = s.id)) AS badge,
            (SELECT COALESCE(ph.variants->>'sm', ph.variants->>'md', ph.key) FROM "Photo" ph WHERE ph."schoolId" = s.id ORDER BY ph."isCover" DESC, ph."sortOrder" LIMIT 1) AS "imageKey"
            ${from}`,
        // Schools with fees first, in every order (owner, 2026-12-31).
        order: sql`${p.sort === 'relevance' ? sql`named DESC, ` : empty}said DESC, ("feesFrom" IS NOT NULL) DESC, ${this.orderBy(
          ctx,
          {
            price: sql`"feesFrom"`,
            rating: SCHOOL_RATING,
            newest: sql`"verifiedAt"`,
            popular: sql`"popularity30d"`,
            distance: sql`"distanceKm"`,
          },
        )}`,
      };
    });
    const results: SearchResult[] = rows.map((r) => ({
      kind: 'school',
      id: r.id,
      slug: r.slug as string,
      name: r.name as string,
      featured: Boolean(r.featured),
      rating: Number(r.rating ?? 0),
      reviewCount: Number(r.reviewCount ?? 0),
      ...distanceOf(r),
      imageUrl: r.imageKey ? publicUrl(r.imageKey as string) : null,
      logoUrl: r.logoKey ? publicUrl(r.logoKey as string) : null,
      lat: r.lat as number | null,
      lng: r.lng as number | null,
      district: r.district as string,
      address: (r.address as string | null) || null,
      type: r.type as string | null,
      levels: r.levels as string[],
      boardingType: r.boardingType as string,
      gender: r.gender as string,
      curricula: r.curricula as string[],
      feesFrom: r.feesFrom === null ? null : Number(r.feesFrom),
      verified: Boolean(r.badge),
      exam: r.examRank && r.examRankIn ? { rank: Number(r.examRank), name: String(r.examRankIn) } : null,
    }));
    return { total, results };
  }

  // ───────────── programmes / institutions ─────────────

  programmeWhere(ctx: Ctx, opts: { skip?: string } = {}) {
    const p = ctx.p;
    const skip = (k: string) => opts.skip === k;
    const w: Prisma.Sql[] = [sql`i.status = 'VERIFIED'`, sql`pr.status = 'PUBLISHED'`];
    if (p.q) w.push(this.courseWords(ctx));
    if (ctx.whereDistrictIds && !skip('where'))
      w.push(
        sql`(i."districtId" IN (${join(ctx.whereDistrictIds)}) OR EXISTS (SELECT 1 FROM "Campus" c WHERE c."institutionId" = i.id AND c."districtId" IN (${join(ctx.whereDistrictIds)})))`,
      );
    if (ctx.wherePlace && !skip('where')) w.push(this.placeSql(ctx, sql`i`));
    if (p.district?.length && !skip('district')) w.push(sql`d.slug IN (${join(p.district)})`);
    if (ctx.point && ctx.radiusKm && !skip('radiusKm'))
      w.push(this.within(sql`i`, this.pointSql(ctx.point), ctx.radiusKm));
    const types = p.type?.filter((t) => (INSTITUTION_TYPES as readonly string[]).includes(t));
    if (types?.length && !skip('type'))
      w.push(sql`i.type IN (${join(types.map((t) => sql`${t}::"InstitutionType"`))})`);
    if (p.instituteType?.length && !skip('instituteType'))
      w.push(sql`i."instituteType" IN (${join(p.instituteType)})`);
    if (p.awarding?.length && !skip('awarding')) w.push(sql`i.category IN (${join(p.awarding)})`);
    if (p.ownership?.length && !skip('ownership'))
      w.push(sql`i.ownership IN (${join(p.ownership.map((o) => sql`${o}::"SchoolOwnership"`))})`);
    if (p.courseCategory?.length && !skip('courseCategory'))
      w.push(sql`pr.category IN (${join(p.courseCategory)})`);
    if (p.award?.length && !skip('award'))
      w.push(sql`pr."awardLevel" IN (${join(p.award.map((a) => sql`${a}::"AwardLevel"`))})`);
    if (p.faculty?.length && !skip('faculty'))
      w.push(
        sql`EXISTS (SELECT 1 FROM "Faculty" fa WHERE fa.id = pr."facultyId" AND fa.field IN (${join(p.faculty)}))`,
      );
    if (p.mode?.length && !skip('mode')) w.push(sql`pr."studyModes" && ${p.mode}::"StudyMode"[]`);
    if (p.intake?.length && !skip('intake')) w.push(sql`pr.intakes && ${p.intake}::"Intake"[]`);
    if (p.tuitionMin !== undefined && !skip('tuitionMin'))
      w.push(sql`pr."tuitionPerSemesterUGX" >= ${p.tuitionMin}`);
    if (p.tuitionMax !== undefined && !skip('tuitionMax'))
      w.push(sql`pr."tuitionPerSemesterUGX" BETWEEN 1 AND ${p.tuitionMax}`);
    if (p.durationMax !== undefined && !skip('durationMax'))
      w.push(sql`pr."durationMonths" BETWEEN 1 AND ${p.durationMax}`);
    if (p.accredited && !skip('accredited')) w.push(sql`i."isAccredited"`);
    if (p.hostels && !skip('hostels')) w.push(sql`i.hostels`);
    if (p.ratingMin && !skip('ratingMin')) w.push(sql`i."avgRating" >= ${p.ratingMin}`);
    return w;
  }

  /** The words of a search against one programme (`pr`) of one institution (`i`, in district `d`). */
  private courseWords(ctx: Ctx) {
    const q = ctx.p.q ?? '';
    const u = this.read(ctx, 'institutions');
    const c: Prisma.Sql[] = [];
    if (u.types.length) c.push(sql`i.type IN (${join(u.types.map((t) => sql`${t}::"InstitutionType"`))})`);
    if (u.awards.length)
      c.push(sql`pr."awardLevel" IN (${join(u.awards.map((a) => sql`${a}::"AwardLevel"`))})`);
    if (u.modes.length) c.push(sql`pr."studyModes" && ${u.modes}::"StudyMode"[]`);
    if (u.maxUGX) c.push(sql`pr."tuitionPerSemesterUGX" BETWEEN 1 AND ${u.maxUGX}`);
    if (u.district)
      c.push(
        sql`(d.slug = ${u.district.slug} OR EXISTS (SELECT 1 FROM "Campus" cp JOIN "District" cd ON cd.id = cp."districtId" WHERE cp."institutionId" = i.id AND cd.slug = ${u.district.slug}))`,
      );
    if (u.area) c.push(this.areaSql(u.area, sql`i`));
    if (u.rest)
      c.push(
        sql`(pr."searchVector" @@ ${this.textQuery(u.rest)} OR pr.name % ${u.rest} OR pr.name ILIKE ${`%${u.rest}%`} OR i."searchVector" @@ ${this.textQuery(u.rest)} OR i.name % ${u.rest} OR i."shortName" ILIKE ${u.rest})`,
      );
    return sql`(${this.readOrNamed(u, c, sql`pr`, q)} OR i."searchVector" @@ ${this.textQuery(q)} OR i.name ILIKE ${`%${q}%`} OR i."shortName" ILIKE ${q})`;
  }

  private async programmes(ctx: Ctx, featuredPerPage: number) {
    const p = ctx.p;
    const dist = this.distanceExpr(sql`i`, ctx);
    const words = this.read(ctx).rest || p.q || '';
    const textScore = p.q
      ? sql`GREATEST(LEAST(1, ts_rank_cd(pr."searchVector", ${this.textQuery(words)}) * 4), similarity(pr.name, ${p.q}), similarity(pr.name, ${words}), LEAST(0.7, ts_rank_cd(i."searchVector", ${this.textQuery(words)}) * 3))`
      : sql`0`;
    const radius = ctx.radiusKm ?? 25;
    const score = sql`(40 * ${textScore} + 15 * ${ctx.point ? sql`GREATEST(0, 1 - LEAST(${dist}, ${radius}) / ${radius})` : sql`0`}
      + 15 * i."profileScore" / 100.0 + 15 * ${this.ratingScore('i')}
      + 5 * CASE WHEN i."responseTimeMins" IS NULL THEN 0.5 ELSE GREATEST(0, LEAST(1, 1 - (i."responseTimeMins" - 120) / 4200.0)) END
      + 10 * LEAST(1, ln(1 + pr."popularity30d" + i."popularity30d" / 10.0) / ln(501)))`;

    const { total, rows } = await this.paged(ctx, featuredPerPage, ({ featuredOnly, excludeIds }) => {
      const w = this.programmeWhere(ctx);
      if (featuredOnly)
        w.push(sql`i."isFeatured" AND (i."featuredUntil" IS NULL OR i."featuredUntil" > now())`);
      if (excludeIds.length) w.push(sql`pr.id NOT IN (${join(excludeIds)})`);
      // Featured: at most one programme per institution so one institution can't take all slots.
      const from = sql`FROM "Programme" pr JOIN "Institution" i ON i.id = pr."institutionId" JOIN "District" d ON d.id = i."districtId" WHERE ${join(w, ' AND ')}`;
      const select = sql`SELECT ${featuredOnly ? sql`DISTINCT ON (i.id)` : empty} pr.id, pr.slug, pr.name, pr."awardLevel"::text AS "awardLevel", pr."durationMonths", pr.duration,
          pr."studyModes"::text[] AS "studyModes", pr.intakes::text[] AS intakes, pr."tuitionPerSemesterUGX", pr."createdAt", pr."popularity30d",
          i.name AS "institutionName", i.slug AS "institutionSlug", i."avgRating" AS rating, i."reviewCount", i.lat, i.lng, i."placeLevel", d.name AS district,
          ${dist} AS "distanceKm", ${score} AS score,
          i."logoKey",
            (SELECT COALESCE(ph.variants->>'sm', ph.variants->>'md', ph.key) FROM "Photo" ph WHERE ph."institutionId" = i.id ORDER BY ph."isCover" DESC, ph."sortOrder" LIMIT 1) AS "imageKey"`;
      return {
        count: sql`SELECT pr.id ${from}`,
        rows: featuredOnly ? sql`${select} ${from} ORDER BY i.id, score DESC` : sql`${select} ${from}`,
        order: this.orderBy(ctx, {
          price: sql`NULLIF("tuitionPerSemesterUGX", 0)`,
          rating: sql`rating * 10 + LEAST("reviewCount", 50) / 50.0`,
          newest: sql`"createdAt"`,
          popular: sql`"popularity30d"`,
          distance: sql`"distanceKm"`,
        }),
      };
    });
    const results: SearchResult[] = rows.map((r) => ({
      kind: 'programme',
      id: r.id,
      slug: r.slug as string,
      name: r.name as string,
      featured: Boolean(r.featured),
      rating: Number(r.rating ?? 0),
      reviewCount: Number(r.reviewCount ?? 0),
      ...distanceOf(r),
      imageUrl: r.imageKey ? publicUrl(r.imageKey as string) : null,
      logoUrl: r.logoKey ? publicUrl(r.logoKey as string) : null,
      lat: r.lat as number | null,
      lng: r.lng as number | null,
      institutionName: r.institutionName as string,
      institutionSlug: r.institutionSlug as string,
      awardLevel: r.awardLevel as string,
      durationMonths: Number(r.durationMonths),
      duration: r.duration as string | null,
      studyModes: r.studyModes as string[],
      intakes: r.intakes as string[],
      tuitionPerSemester: Number(r.tuitionPerSemesterUGX),
      district: r.district as string,
    }));
    return { total, results };
  }

  private async institutions(ctx: Ctx, featuredPerPage: number) {
    const p = ctx.p;
    const dist = this.distanceExpr(sql`i`, ctx);
    const textScore = p.q
      ? sql`GREATEST(LEAST(1, ts_rank_cd(i."searchVector", ${this.textQuery(this.read(ctx).rest || p.q)}) * 4), similarity(i.name, ${p.q}))`
      : sql`0`;
    const score = sql`(40 * ${textScore} + 15 * i."profileScore" / 100.0 + 15 * ${this.ratingScore('i')} + 10 * LEAST(1, ln(1 + i."popularity30d") / ln(501)))`;

    const { total, rows } = await this.paged(ctx, featuredPerPage, ({ featuredOnly, excludeIds }) => {
      // Institution matches when it has at least one programme matching the programme-level filters.
      const pw = this.programmeWhere(ctx);
      const w: Prisma.Sql[] = [
        sql`i.status = 'VERIFIED'`,
        sql`EXISTS (SELECT 1 FROM "Programme" pr WHERE pr."institutionId" = i.id AND ${join(pw, ' AND ')})`,
      ];
      if (featuredOnly)
        w.push(sql`i."isFeatured" AND (i."featuredUntil" IS NULL OR i."featuredUntil" > now())`);
      if (excludeIds.length) w.push(sql`i.id NOT IN (${join(excludeIds)})`);
      const from = sql`FROM "Institution" i JOIN "District" d ON d.id = i."districtId" WHERE ${join(w, ' AND ')}`;
      return {
        count: sql`SELECT i.id ${from}`,
        rows: sql`SELECT i.id, i.slug, i.name, i.type::text AS type, i.hostels, i."isAccredited", i."avgRating" AS rating, i."reviewCount", i.lat, i.lng, i."placeLevel",
            d.name AS district, i.address, i."verifiedAt", i."popularity30d", ${dist} AS "distanceKm", ${score} AS score,
            (SELECT count(*)::int FROM "Programme" x WHERE x."institutionId" = i.id AND x.status = 'PUBLISHED') AS "programmeCount",
            (SELECT min(NULLIF(pr."tuitionPerSemesterUGX", 0)) FROM "Programme" pr WHERE pr."institutionId" = i.id AND ${join(pw, ' AND ')}) AS "tuitionFrom",
            i."logoKey",
            (SELECT COALESCE(ph.variants->>'sm', ph.variants->>'md', ph.key) FROM "Photo" ph WHERE ph."institutionId" = i.id ORDER BY ph."isCover" DESC, ph."sortOrder" LIMIT 1) AS "imageKey"
            ${from}`,
        order: this.orderBy(ctx, {
          price: sql`"tuitionFrom"`,
          rating: sql`rating * 10 + LEAST("reviewCount", 50) / 50.0`,
          newest: sql`"verifiedAt"`,
          popular: sql`"popularity30d"`,
          distance: sql`"distanceKm"`,
        }),
      };
    });
    const results: SearchResult[] = rows.map((r) => ({
      kind: 'institution',
      id: r.id,
      slug: r.slug as string,
      name: r.name as string,
      featured: Boolean(r.featured),
      rating: Number(r.rating ?? 0),
      reviewCount: Number(r.reviewCount ?? 0),
      ...distanceOf(r),
      imageUrl: r.imageKey ? publicUrl(r.imageKey as string) : null,
      logoUrl: r.logoKey ? publicUrl(r.logoKey as string) : null,
      lat: r.lat as number | null,
      lng: r.lng as number | null,
      type: r.type as string,
      district: r.district as string,
      address: (r.address as string | null) || null,
      programmeCount: Number(r.programmeCount),
      hostels: Boolean(r.hostels),
      accredited: Boolean(r.isAccredited),
      tuitionFrom: r.tuitionFrom === null ? null : Number(r.tuitionFrom),
    }));
    return { total, results };
  }

  // ───────────── materials ─────────────

  materialWhere(ctx: Ctx, opts: { skip?: string } = {}) {
    const p = ctx.p;
    const skip = (k: string) => opts.skip === k;
    const w: Prisma.Sql[] = [sql`m.status = 'PUBLISHED'`];
    if (p.q) {
      const u = this.read(ctx, 'materials');
      const c: Prisma.Sql[] = [];
      if (u.classLabel) c.push(sql`m."classLabel" = ${u.classLabel}`);
      else if (u.levels[0]) c.push(sql`m.level = ${u.levels[0][0]}::"MaterialLevel"`);
      if (u.types.length) c.push(sql`m.type = ${u.types[0]}::"MaterialType"`);
      if (u.subject) c.push(sql`sb.slug = ${u.subject}`);
      if (u.price === 'FREE') c.push(sql`m."priceUGX" = 0`);
      if (u.maxUGX) c.push(sql`m."priceUGX" <= ${u.maxUGX}`);
      if (u.rest)
        c.push(
          sql`(m."searchVector" @@ ${this.textQuery(u.rest)} OR m.title % ${u.rest} OR m.title ILIKE ${`%${u.rest}%`})`,
        );
      const named = sql`(m."searchVector" @@ ${this.textQuery(p.q)} OR m.title ILIKE ${`%${p.q}%`})`;
      if (c.length) w.push(sql`((${join(c, ' AND ')}) OR ${named})`);
    }
    const levels = p.level?.filter((l) => (MATERIAL_LEVELS as readonly string[]).includes(l));
    if (levels?.length && !skip('level'))
      w.push(sql`m.level IN (${join(levels.map((l) => sql`${l}::"MaterialLevel"`))})`);
    // "where" on the materials tab is the level dropdown (see SEARCH_SPEC §1)
    if (p.where && !levels?.length && !skip('where')) {
      const lvl = MATERIAL_LEVELS.find(
        (l) => l.toLowerCase().replace('_', '-') === p.where || l.toLowerCase() === p.where,
      );
      if (lvl) w.push(sql`m.level = ${lvl}::"MaterialLevel"`);
    }
    if (p.class?.length && !skip('class')) w.push(sql`m."classLabel" IN (${join(p.class)})`);
    if (p.subject?.length && !skip('subject')) w.push(sql`sb.slug IN (${join(p.subject)})`);
    const types = p.type?.filter((t) => (MATERIAL_TYPES as readonly string[]).includes(t));
    if (types?.length && !skip('type'))
      w.push(sql`m.type IN (${join(types.map((t) => sql`${t}::"MaterialType"`))})`);
    if (p.curriculum?.length && !skip('curriculum'))
      w.push(sql`m.curriculum IN (${join(p.curriculum.map((c) => sql`${c}::"Curriculum"`))})`);
    if (p.price === 'FREE' && !skip('price')) w.push(sql`m."priceUGX" = 0`);
    if (p.price === 'PAID' && !skip('price')) w.push(sql`m."priceUGX" > 0`);
    if (p.priceMin !== undefined && !skip('priceMin')) w.push(sql`m."priceUGX" >= ${p.priceMin}`);
    if (p.priceMax !== undefined && !skip('priceMax')) w.push(sql`m."priceUGX" <= ${p.priceMax}`);
    if (p.providerType?.length && !skip('providerType'))
      w.push(sql`pv.type IN (${join(p.providerType.map((t) => sql`${t}::"ProviderType"`))})`);
    if (p.ratingMin && !skip('ratingMin')) w.push(sql`m."avgRating" >= ${p.ratingMin}`);
    if (p.yearMin !== undefined && !skip('yearMin')) w.push(sql`m.year >= ${p.yearMin}`);
    if (p.yearMax !== undefined && !skip('yearMax')) w.push(sql`m.year <= ${p.yearMax}`);
    return w;
  }

  private async materials(ctx: Ctx) {
    const p = ctx.p;
    const textScore = p.q
      ? sql`GREATEST(LEAST(1, ts_rank_cd(m."searchVector", ${this.textQuery(this.read(ctx).rest || p.q)}) * 4), similarity(m.title, ${p.q}))`
      : sql`0`;
    const score = sql`(40 * ${textScore} + 15 * ${this.ratingScore('m')} + 15 * LEAST(1, ln(1 + m."salesCount" + m."downloadCount" / 5.0) / ln(201)) + 10 * LEAST(1, ln(1 + m."popularity30d") / ln(301)))`;
    const { total, rows } = await this.paged(ctx, 0, ({ excludeIds }) => {
      const w = this.materialWhere(ctx);
      if (excludeIds.length) w.push(sql`m.id NOT IN (${join(excludeIds)})`);
      const from = sql`FROM "Material" m JOIN "Subject" sb ON sb.id = m."subjectId" JOIN "ProviderProfile" pv ON pv.id = m."providerId" WHERE ${join(w, ' AND ')}`;
      return {
        count: sql`SELECT m.id ${from}`,
        rows: sql`SELECT m.id, m.slug, m.title AS name, m.type::text AS type, m.level::text AS level, m."classLabel", sb.name AS subject, m."priceUGX",
            pv."displayName" AS "providerName", m.pages, m."videoDurationSec", m."avgRating" AS rating, m."reviewCount", m."coverKey" AS "imageKey",
            m."publishedAt", m."salesCount", m."downloadCount", m."popularity30d", ${score} AS score ${from}`,
        order: this.orderBy(ctx, {
          price: sql`"priceUGX"`,
          rating: sql`rating * 10 + LEAST("reviewCount", 50) / 50.0`,
          newest: sql`"publishedAt"`,
          popular: sql`("salesCount" + "downloadCount" / 5 + "popularity30d")`,
        }),
      };
    });
    const results: SearchResult[] = rows.map((r) => ({
      kind: 'material',
      id: r.id,
      slug: r.slug as string,
      name: r.name as string,
      featured: false,
      rating: Number(r.rating ?? 0),
      reviewCount: Number(r.reviewCount ?? 0),
      distanceKm: null,
      imageUrl: r.imageKey ? publicUrl(r.imageKey as string) : null,
      lat: null,
      lng: null,
      type: r.type as string,
      level: r.level as string,
      classLabel: (r.classLabel as string | null) ?? null,
      subject: r.subject as string,
      priceUGX: Number(r.priceUGX),
      providerName: PLATFORM_SELLER, // the platform sells every material (owner, 2026-12-18)
      pages: (r.pages as number | null) ?? null,
      videoDurationSec: (r.videoDurationSec as number | null) ?? null,
    }));
    return { total, results };
  }

  // ───────────── counts & empty state ─────────────

  /** Tab counts: same query and place, without category-specific filters. */
  private async categoryCounts(ctx: Ctx): Promise<Record<string, number>> {
    const base: Ctx = {
      ...ctx,
      radiusKm: null,
      p: {
        ...ctx.p,
        ...Object.fromEntries(FILTER_KEYS.filter((k) => k !== 'where').map((k) => [k, undefined])),
      } as SearchParams,
    };
    const [s, pr, m] = await Promise.all([
      this.prisma.$queryRaw<{ n: number }[]>(
        sql`SELECT count(*)::int n FROM "School" s JOIN "District" d ON d.id = s."districtId" WHERE ${join(this.schoolWhere(base), ' AND ')}`,
      ),
      this.prisma.$queryRaw<{ n: number }[]>(
        sql`SELECT count(*)::int n FROM "Programme" pr JOIN "Institution" i ON i.id = pr."institutionId" JOIN "District" d ON d.id = i."districtId" WHERE ${join(this.programmeWhere(base), ' AND ')}`,
      ),
      this.prisma.$queryRaw<{ n: number }[]>(
        sql`SELECT count(*)::int n FROM "Material" m JOIN "Subject" sb ON sb.id = m."subjectId" JOIN "ProviderProfile" pv ON pv.id = m."providerId" WHERE ${join(this.materialWhere({ ...base, p: { ...base.p, where: undefined } }), ' AND ')}`,
      ),
    ]);
    return { schools: s[0]?.n ?? 0, institutions: pr[0]?.n ?? 0, materials: m[0]?.n ?? 0 };
  }

  private async emptySuggestions(ctx: Ctx, featuredPerPage: number): Promise<SearchResponse['suggestions']> {
    const out: NonNullable<SearchResponse['suggestions']> = {};
    if (ctx.p.q) {
      const found = async (q: string) =>
        (
          await this.runCategory(
            await this.context({ ...ctx.p, q: q || undefined, page: 1 }),
            featuredPerPage,
          )
        ).total;
      // "S1 in Gulu", and no school in Gulu yet: offer the same search without the place.
      const { withoutPlace: q, district, area } = this.read(ctx);
      if (q !== undefined) {
        const count = await found(q);
        if (count > 0) out.elsewhere = { place: (district ?? area)!.name, q, count };
      }
      const r = await this.prisma.$queryRaw<{ word: string }[]>(sql`
        SELECT word FROM (
          SELECT name AS word, similarity(name, ${ctx.p.q}) s FROM "School" WHERE status = 'VERIFIED'
          UNION ALL SELECT name, similarity(name, ${ctx.p.q}) FROM "Programme" WHERE status = 'PUBLISHED'
            AND "institutionId" IN (SELECT id FROM "Institution" WHERE status = 'VERIFIED')
          UNION ALL SELECT name, similarity(name, ${ctx.p.q}) FROM "District"
          UNION ALL SELECT name, similarity(name, ${ctx.p.q}) FROM "Subject"
        ) x WHERE s > 0.25 AND lower(word) <> lower(${ctx.p.q}) ORDER BY s DESC LIMIT 3`);
      // Only a word that does find something here; otherwise the visitor goes round in circles.
      for (const { word } of r)
        if (await found(word)) {
          out.didYouMean = word;
          break;
        }
    }
    // Which single filter, if removed, gives the most results?
    const active = FILTER_KEYS.filter((k) => ctx.p[k] !== undefined);
    let best: { key: string; count: number } | undefined;
    for (const key of active) {
      const table =
        ctx.p.category === 'materials'
          ? sql`"Material" m JOIN "Subject" sb ON sb.id = m."subjectId" JOIN "ProviderProfile" pv ON pv.id = m."providerId" WHERE ${join(this.materialWhere(ctx, { skip: key }), ' AND ')}`
          : ctx.p.category === 'institutions'
            ? sql`"Programme" pr JOIN "Institution" i ON i.id = pr."institutionId" JOIN "District" d ON d.id = i."districtId" WHERE ${join(this.programmeWhere(ctx, { skip: key }), ' AND ')}`
            : sql`"School" s JOIN "District" d ON d.id = s."districtId" WHERE ${join(this.schoolWhere(ctx, { skip: key }), ' AND ')}`;
      const n =
        (await this.prisma.$queryRaw<{ n: number }[]>(sql`SELECT count(*)::int n FROM ${table}`))[0]?.n ?? 0;
      if (n > 0 && (!best || n > best.count)) best = { key, count: n };
    }
    if (best) out.relaxFilter = best;
    return out;
  }
}
