import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import sharp from 'sharp';
import { StorageService } from '../src/storage/storage.service';
import { AccessService } from '../src/access/access.service';
import { PointsService } from '../src/places/points.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { SearchService } from '../src/search/search.service';
import { createTestApp } from './helpers';

type Result = { id: string; name: string; featured: boolean; feesFrom: number; district: string };

describe('Search (e2e) — SEARCH_SPEC §9', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const get = (qs: string, path = '/search') => request(app.getHttpServer()).get(`${path}?${qs}`).expect(200);

  beforeAll(async () => {
    ({ app } = await createTestApp());
    prisma = app.get(PrismaService);
    // These tests are about the full results, as someone with a pass sees them.
    jest.spyOn(app.get(AccessService), 'canView').mockResolvedValue(true);
  });
  afterAll(() => app.close());

  it('AT-12 PENDING and REJECTED schools never appear in results, suggestions, map or sitemap', async () => {
    const hidden = await prisma.school.findMany({
      where: { status: { in: ['PENDING', 'REJECTED'] } },
      select: { id: true, name: true, slug: true },
    });
    expect(hidden.length).toBeGreaterThan(0);
    for (const s of hidden) {
      const byName = await get(`category=schools&q=${encodeURIComponent(s.name)}`);
      expect((byName.body.results as Result[]).map((r) => r.id)).not.toContain(s.id);
      const map = await get(`category=schools&display=map&q=${encodeURIComponent(s.name)}`);
      expect((map.body.results as Result[]).map((r) => r.id)).not.toContain(s.id);
      const sug = await request(app.getHttpServer())
        .get(`/search/suggest?q=${encodeURIComponent(s.name)}`)
        .expect(200);
      expect(JSON.stringify(sug.body)).not.toContain(s.slug);
      await request(app.getHttpServer()).get(`/schools/${s.slug}`).expect(404);
    }
    const sitemap = await request(app.getHttpServer()).get('/sitemap-data').expect(200);
    const slugs = (sitemap.body.schools as { slug: string }[]).map((x) => x.slug);
    for (const s of hidden) expect(slugs).not.toContain(s.slug);
  });

  it('districts: only schools in public are counted, the largest first', async () => {
    const { body } = await request(app.getHttpServer()).get('/districts').expect(200);
    const rows = body as { slug: string; schools: number }[];
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.map((r) => r.schools)).toEqual(rows.map((r) => r.schools).sort((a, b) => b - a));
    for (const r of rows.slice(0, 3))
      expect(r.schools).toBe(
        await prisma.school.count({ where: { status: 'VERIFIED', district: { slug: r.slug } } }),
      );
  });

  it('AT-10 zero results are logged with resultsCount = 0 and suggestions are returned', async () => {
    const res = await get('category=schools&q=zzqxw');
    expect(res.body.total).toBe(0);
    expect(res.body.suggestions).toBeDefined();
    const log = await prisma.searchLog.findUnique({ where: { id: res.body.searchId } });
    expect(log?.query).toBe('zzqxw');
    expect(log?.resultsCount).toBe(0);
  });

  it('preview requests are counted but not logged', async () => {
    const before = await prisma.searchLog.count();
    const res = await get('category=schools&boarding=BOARDING&preview=1');
    expect(res.body.total).toBeGreaterThan(0);
    expect(res.body.results).toEqual([]);
    expect(await prisma.searchLog.count()).toBe(before);
  });

  it('home "top rated": verified only, ranked by reviews, never Featured, not logged', async () => {
    const before = await prisma.searchLog.count();
    for (const category of ['schools', 'institutions', 'materials']) {
      const res = await request(app.getHttpServer()).get(`/search/top?category=${category}`).expect(200);
      const rows = res.body.results as (Result & { rating: number; kind: string })[];
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.length).toBeLessThanOrEqual(5);
      expect(rows.some((r) => r.featured)).toBe(false);
      const ratings = rows.map((r) => r.rating);
      expect(ratings).toEqual([...ratings].sort((a, b) => b - a));
      if (category === 'institutions') expect(rows.every((r) => r.kind === 'institution')).toBe(true);
    }
    const schools = await request(app.getHttpServer()).get('/search/top?category=schools&limit=10');
    const live = await prisma.school.findMany({
      where: { id: { in: (schools.body.results as Result[]).map((r) => r.id) } },
      select: { status: true },
    });
    expect(live.every((s) => s.status === 'VERIFIED')).toBe(true);
    // More than one page (PAGE_SIZE 20): still verified-only, never Featured, best first, no duplicates.
    const many = (await request(app.getHttpServer()).get('/search/top?category=schools&limit=40').expect(200))
      .body.results as (Result & { rating: number })[];
    expect(many.length).toBeLessThanOrEqual(40);
    expect(new Set(many.map((r) => r.id)).size).toBe(many.length);
    expect(many.some((r) => r.featured)).toBe(false);
    expect(many.map((r) => r.rating)).toEqual([...many.map((r) => r.rating)].sort((a, b) => b - a));
    await request(app.getHttpServer()).get('/search/top?category=schools&limit=51').expect(400);
    expect(await prisma.searchLog.count()).toBe(before);
  });

  it('home testimonials: published 4–5 star reviews on live items only, author shortened', async () => {
    const res = await request(app.getHttpServer()).get('/home').expect(200);
    type T = { id: string; rating: number; comment: string; author: string; about: { href: string } };
    const rows = res.body.testimonials as T[];
    expect(rows.length).toBeLessThanOrEqual(9);
    if (rows.length === 0) return;
    const reviews = await prisma.review.findMany({
      where: { id: { in: rows.map((r) => r.id) } },
      select: {
        status: true,
        rating: true,
        user: { select: { name: true } },
        school: { select: { status: true } },
        institution: { select: { status: true } },
        material: { select: { status: true } },
      },
    });
    expect(reviews).toHaveLength(rows.length);
    for (const r of reviews) {
      expect(r.status).toBe('PUBLISHED');
      expect(r.rating).toBeGreaterThanOrEqual(4);
      const live = r.school?.status ?? r.institution?.status ?? r.material?.status;
      expect(['VERIFIED', 'PUBLISHED']).toContain(live);
    }
    // Never a full surname on the home page.
    for (const t of rows) expect(t.author).toMatch(/^\S+( \S\.)?$/);
  });

  it('AT-08 featured: ≤ 3, page 1 only, best match only, always matching the filters', async () => {
    const p1 = await get('category=schools');
    const featured = (p1.body.results as Result[]).filter((r) => r.featured);
    expect(featured.length).toBeGreaterThan(0);
    expect(featured.length).toBeLessThanOrEqual(3);
    const ids = (p1.body.results as Result[]).map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length); // not repeated lower on the page
    const p2 = await get('category=schools&page=2');
    expect((p2.body.results as Result[]).some((r) => r.featured)).toBe(false);
    const priced = await get('category=schools&sort=price_asc');
    expect((priced.body.results as Result[]).some((r) => r.featured)).toBe(false);
    for (const d of ['mbarara', 'jinja', 'mukono']) {
      const r = await get(`category=schools&district=${d}`);
      for (const x of r.body.results as Result[]) expect(x.district.toLowerCase()).toBe(d);
    }
  });

  it('without a pass: 5 institutions or courses and the number that is left', async () => {
    jest.spyOn(app.get(AccessService), 'canView').mockResolvedValueOnce(false);
    const r = await get('category=institutions&page=2');
    expect(r.body.results).toHaveLength(5);
    expect(r.body.locked).toBe(r.body.total - 5);
  });

  it('a school that has not said its fees or boarding is never counted as "no"', async () => {
    const district = await prisma.district.findFirstOrThrow({ where: { slug: 'kalangala' } });
    const make = (name: string, known: boolean) =>
      prisma.school.create({
        data: {
          name,
          slug: name.toLowerCase().replace(/ /g, '-'),
          districtId: district.id,
          levels: ['PRIMARY'],
          status: 'VERIFIED',
          categoryKnown: known,
          boardingType: 'BOARDING',
          gender: 'MIXED',
        },
      });
    const silent = await make('Zzsilent Primary School', false);
    const names = (b: { results: Result[] }) => b.results.map((r) => r.name);
    const ids = [silent.id];
    try {
      // Only a school that has not said: it is shown, with the reason.
      const q = 'category=schools&boarding=BOARDING&level=PRIMARY&q=zzsilent';
      const first = await get(q);
      expect(names(first.body)).toEqual(['Zzsilent Primary School']);
      expect(first.body.notSaid).toEqual({ count: 1, about: ['boarding'], shown: true });
      expect((await get(`${q}&feesMax=500000`)).body.notSaid.about).toEqual(['fees', 'boarding']);
      // One that did say: only that one, and the number of the others.
      ids.push((await make('Zzsilent Boarding School', true)).id);
      const both = 'category=schools&boarding=BOARDING&level=PRIMARY&q=zzsilent&sort=newest';
      const two = await get(both);
      expect(names(two.body)).toEqual(['Zzsilent Boarding School']);
      expect(two.body.notSaid).toEqual({ count: 1, about: ['boarding'], shown: false });
      // Asked for: after the one that did say.
      const all = await get(`${both}&unsure=1`);
      expect(names(all.body)).toEqual(['Zzsilent Boarding School', 'Zzsilent Primary School']);
      expect(all.body.notSaid).toMatchObject({ count: 1, shown: true });
      // A school that said "day" is not one of them.
      expect((await get(`${both.replace('BOARDING', 'DAY')}`)).body.notSaid).toMatchObject({
        shown: true,
        count: 1,
      });
    } finally {
      await prisma.school.deleteMany({ where: { id: { in: ids } } });
    }
  });

  it('AT-03 fees + boarding filter', async () => {
    const res = await get('category=schools&feesMax=1000000&boarding=BOARDING');
    expect(res.body.total).toBeGreaterThan(0);
    for (const r of res.body.results as Result[]) expect(r.feesFrom).toBeLessThanOrEqual(1_000_000);
  });

  it('a picked place searches round its own point, not the district its name looks like', async () => {
    const at = await prisma.school.findFirstOrThrow({
      where: { status: 'VERIFIED', lat: { not: null }, district: { name: { not: 'Kampala' } } },
      select: { id: true, lat: true, lng: true },
    });
    // "Kampala Road" alone would be read as the district Kampala.
    const res = await get(
      `category=schools&where=kampala%20road&lat=${at.lat}&lng=${at.lng}&radiusKm=2&sort=distance`,
    );
    const rows = res.body.results as (Result & { distanceKm: number })[];
    expect(rows[0]!.distanceKm).toBeLessThanOrEqual(0.1);
    for (const r of rows) expect(r.distanceKm).toBeLessThanOrEqual(2);
    const log = await prisma.searchLog.findUnique({ where: { id: res.body.searchId } });
    expect(JSON.stringify(log?.filters)).not.toContain('nearMe');
  });

  describe('schools without a map pin, exam results and international schools', () => {
    const made: string[] = [];
    let kampala: string;
    const make = async (name: string, more: object = {}) => {
      const s = await prisma.school.create({
        data: {
          name,
          slug: `zz-pt-${made.length}`,
          districtId: kampala,
          levels: ['O_LEVEL'],
          boardingType: 'DAY',
          curricula: ['UNEB'],
          status: 'VERIFIED',
          ...more,
        },
      });
      made.push(s.id);
      return s;
    };
    const found = async (qs: string) => (await get(qs)).body;
    const one = (id: string) => prisma.school.findUniqueOrThrow({ where: { id } });
    const ids = (b: { results: { id: string }[] }) => b.results.map((r) => r.id);
    beforeAll(async () => {
      kampala = (await prisma.district.findUniqueOrThrow({ where: { slug: 'kampala' } })).id;
    });
    afterAll(() => prisma.school.deleteMany({ where: { id: { in: made } } }));

    it('a point comes from the address, is found "near me", and is worked out again after a change', async () => {
      const points = app.get(PointsService, { strict: false });
      const s = await make('Zz Point College', { address: 'Ntinda, Nakawa Division' });
      const vague = await make('Zz Nowhere College');
      await points.fill();
      expect(await one(s.id)).toMatchObject({ lat: null, placeLevel: 'VILLAGE' });
      expect(await one(vague.id)).toMatchObject({ placeLevel: 'DISTRICT' });
      const near = await found('category=schools&q=zz%20point&lat=0.354&lng=32.612&radiusKm=5&sort=distance');
      expect(near.results[0]).toMatchObject({ id: s.id, distanceAbout: true, lat: null });
      // Only the district is known: not said to be within 5 km, but there in a wide search.
      expect(
        ids(await found('category=schools&q=zz%20nowhere%20college&lat=0.32&lng=32.58&radiusKm=20')),
      ).toContain(vague.id);

      await prisma.school.update({ where: { id: s.id }, data: { address: null } });
      expect((await one(s.id)).placeLevel).toBeNull();
      await prisma.school.update({ where: { id: s.id }, data: { lat: 0.3, lng: 32.6 } });
      await points.fill();
      expect(await one(s.id)).toMatchObject({ lat: 0.3, placeLevel: null });
    });

    it('areas: how many schools, the same as the list, and not the Ntinda of another district', async () => {
      const here = await make('Zz Area Pin', { lat: 0.3544, lng: 32.6136 });
      const named = await make('Zz Area Named', { address: 'Ntinda, Kampala', lat: 0.32, lng: 32.58 });
      const other = await make('Zz Area Far', { address: 'Ntinda, Jinja', lat: 0.5757, lng: 33.4507 });
      const areas = (await get('category=schools&q=zz%20area', '/search/areas')).body as {
        name: string;
        schools: number;
      }[];
      expect(areas.find((a) => a.name === 'Ntinda')?.schools).toBe(2);
      // By its name only (a typed or shared link), and with the point of the button.
      for (const at of ['', '&lat=0.3544&lng=32.6136&radiusKm=2']) {
        const r = await found(`category=schools&q=zz%20area&where=ntinda${at}`);
        expect(ids(r).sort()).toEqual([here.id, named.id].sort());
        expect(ids(r)).not.toContain(other.id);
      }
    });

    it('nothing that close: the nearest ones, and it says how far', async () => {
      const s = await make('Zz Farther College', { lat: 0.354, lng: 32.612 });
      const r = await found('category=schools&q=zz%20farther&lat=0.45&lng=32.612&radiusKm=5&sort=distance');
      expect(ids(r)).toContain(s.id);
      expect(r.widerKm).toBe(20);
    });

    it('top rated: reviews first, then the national exam rank', async () => {
      const b = await make('Zz Exam B', { examRank: 2, examRankIn: 'UACE 2025' });
      const a = await make('Zz Exam A', { examRank: 1, examRankIn: 'UACE 2025' });
      const c = await make('Zz Exam C', { avgRating: 1, reviewCount: 1 });
      const r = await found('category=schools&q=zz%20exam&sort=rating');
      expect(ids(r).slice(0, 3)).toEqual([c.id, a.id, b.id]);
      expect(r.results[1].exam).toEqual({ rank: 1, name: 'UACE 2025' });
    });

    it('schools with fees come first in every order; a school looked up by its name stays on top', async () => {
      const at = { lat: 0.354, lng: 32.612 };
      const none = await make('Zz Payless Hill', {
        ...at,
        avgRating: 5,
        reviewCount: 9,
        popularity30d: 900,
        profileScore: 100,
        verifiedAt: new Date(),
      });
      const fees = await make('Zz Payless Valley', {
        lat: 0.37,
        lng: 32.612,
        minFeeUGX: 400_000,
        verifiedAt: new Date('2020-01-01'),
      });
      for (const sort of [
        'relevance',
        'rating',
        'newest',
        'popular',
        'price_asc',
        'price_desc',
        'distance',
      ]) {
        const r = await found(
          `category=schools&q=payless&lat=${at.lat}&lng=${at.lng}&radiusKm=10&sort=${sort}`,
        );
        expect([sort, ids(r)]).toEqual([sort, [fees.id, none.id]]);
      }
      expect(ids(await found('category=schools&q=zz%20payless%20hill'))[0]).toBe(none.id);
    });

    it('a school page says which exam rank is published and which the school typed', async () => {
      const text = 'PLE 2025: 1,010 of 15,329';
      const a = await make('Zz Rank Out', { unebRanking: text, examRank: 1010, examRankIn: 'PLE 2025' });
      const b = await make('Zz Rank Typed', { unebRanking: text });
      const page = async (slug: string) =>
        (await request(app.getHttpServer()).get(`/schools/${slug}`).expect(200)).body;
      expect(await page(a.slug)).toMatchObject({ unebRanking: text, examPublished: true });
      expect(await page(b.slug)).toMatchObject({ unebRanking: text, examPublished: false });
      expect(await page(a.slug)).not.toHaveProperty('schoolNo');
    });

    it('international: by type, curriculum or name', async () => {
      const yes = [
        await make('Zz Kampala International School'),
        await make('Zz Int. College'),
        await make('Zz Oxbridge', { curricula: ['CAMBRIDGE'] }),
        await make('Zz Typed', { type: 'INTERNATIONAL_SCHOOL' }),
      ].map((s) => s.id);
      const no = await make('Zz Winters College');
      const all = ids(await found('category=schools&q=zz&schoolType=INTERNATIONAL_SCHOOL'));
      expect(all).toEqual(expect.arrayContaining(yes));
      expect(all).not.toContain(no.id);
    });
  });

  it('a logo comes at the size asked for; other files and sizes do not', async () => {
    const png = await sharp({ create: { width: 512, height: 256, channels: 3, background: '#14532d' } })
      .png()
      .toBuffer();
    const read = jest.spyOn(app.get(StorageService, { strict: false }), 'getBuffer').mockResolvedValue(png);
    const http = request(app.getHttpServer());
    const res = await http.get('/logo/64/schools/abc123/logo/old-site-ai.webp').expect(200);
    expect(res.headers['content-type']).toBe('image/webp');
    expect(await sharp(res.body as Buffer).metadata()).toMatchObject({ width: 64, height: 32 });
    expect(read).toHaveBeenCalledWith('public', 'schools/abc123/logo/old-site-ai.webp');
    await http.get('/logo/65/schools/abc123/logo/a.webp').expect(404);
    await http.get('/logo/64/users/abc123/logo/a.webp').expect(404);
    await http.get('/logo/64/schools/abc123/logo/a.pdf').expect(404);
    // Not in the storage: the address of the full picture.
    read.mockRejectedValue(new Error('gone'));
    await http.get('/logo/64/schools/abc123/logo/b.webp').expect(302);
    read.mockRestore();
  });

  it('a place without a Google key has no point to ask for', async () => {
    await request(app.getHttpServer()).get('/search/places/point?id=ChIJm7N1jQC8fRcR').expect(404);
  });

  it('invalid parameters are dropped, never a 500', async () => {
    await get('category=nope&page=-4&feesMax=abc&sort=bad&radiusKm=9999&level=XYZ');
    await get('q=' + 'a'.repeat(500));
  });

  it('suggest needs 2 characters and is typo tolerant', async () => {
    const one = await request(app.getHttpServer()).get('/search/suggest?q=k').expect(200);
    expect(JSON.stringify(one.body)).toBe('[]');
    const typo = await request(app.getHttpServer()).get('/search/suggest?q=kampla').expect(200);
    expect(JSON.stringify(typo.body)).toContain('Kampala');
  });

  it('suggests the exact school first, with its place, and knows a school that Google Maps names', async () => {
    const district = await prisma.district.findFirstOrThrow({ where: { slug: 'wakiso' } });
    const other = await prisma.district.findFirstOrThrow({ where: { slug: 'gulu' } });
    const make = (slug: string, name: string, districtId: string, address: string | null) =>
      prisma.school.create({
        data: {
          slug,
          name,
          districtId,
          address,
          status: 'VERIFIED',
          levels: ['PRIMARY'],
          boardingType: 'DAY',
          gender: 'MIXED',
        },
      });
    await prisma.school.deleteMany({ where: { slug: { startsWith: 'zz-sug-' } } });
    await make('zz-sug-1', "Zzuba King's Primary School", district.id, 'Naalya');
    await make('zz-sug-2', "Zzuba King's Primary School", other.id, null);
    await make('zz-sug-3', 'Zzuba Only Nursery School', other.id, null);
    try {
      const suggest = async (q: string) =>
        (
          await request(app.getHttpServer())
            .get(`/search/suggest?q=${encodeURIComponent(q)}`)
            .expect(200)
        ).body as { value: string; hint?: string }[];
      // The apostrophe does not matter, and the place says which one it is.
      const both = await suggest('zzuba kings');
      expect(
        both
          .slice(0, 2)
          .map((s) => s.value)
          .sort(),
      ).toEqual(['zz-sug-1', 'zz-sug-2']);
      expect(both.find((s) => s.value === 'zz-sug-1')?.hint).toBe('Naalya, Wakiso');
      expect((await suggest('zzuba naalya'))[0]?.value).toBe('zz-sug-1');

      const rows = await app.get(SearchService).withOurPages([
        { name: 'Zzuba Kings P/S', area: 'Kira, Wakiso', id: 'a', source: 'google' },
        { name: 'Zzuba Kings Primary School', area: '', id: 'b', source: 'google' },
        { name: 'Zzuba Only Nursery School', area: '', id: 'c', source: 'google' },
        { name: 'Naalya', area: 'Wakiso', id: 'd', source: 'google' },
      ]);
      // Two schools with one name and no district: not guessed.
      expect(rows.map((r) => r.href)).toEqual([
        '/schools/zz-sug-1',
        undefined,
        '/schools/zz-sug-3',
        undefined,
      ]);
    } finally {
      await prisma.school.deleteMany({ where: { slug: { startsWith: 'zz-sug-' } } });
    }
  });

  describe('the words people type', () => {
    type School = Result & { levels: string[]; boardingType: string };
    const schools = async (q: string) => {
      const { body } = await get(`category=schools&q=${encodeURIComponent(q)}`);
      return { ...body, results: body.results as School[] } as {
        total: number;
        results: School[];
        readAs?: string[];
        suggestions?: { didYouMean?: string; elsewhere?: { place: string; q: string; count: number } };
      };
    };

    it.each([
      ['S1', 'O_LEVEL'],
      ['senior one', 'O_LEVEL'],
      ['P7', 'PRIMARY'],
      ['baby class', 'KINDERGARTEN'],
      ['primary mukono', 'PRIMARY'],
    ])('%s finds schools with that level only', async (q, level) => {
      const r = await schools(q);
      expect(r.total).toBeGreaterThan(0);
      for (const s of r.results) expect(s.levels).toContain(level);
    });

    it('repairs spelling: "secondry", "boding"', async () => {
      for (const q of ['secondry', 'boding']) expect((await schools(q)).total).toBeGreaterThan(0);
      for (const s of (await schools('boding')).results)
        expect(['BOARDING', 'BOTH']).toContain(s.boardingType);
    });

    it('finds suburbs and keeps to the place', async () => {
      const r = await schools('ntinda');
      expect(r.total).toBeGreaterThan(0);
      expect(r.readAs).toEqual(['in Ntinda']);
      for (const s of (await schools('secondary mukono')).results) expect(s.district).toBe('Mukono');
    });

    it('a district without schools: says so and offers the rest, never the same word again', async () => {
      const r = await schools('day secondary gulu');
      expect(r.total).toBe(0);
      expect(r.suggestions?.elsewhere).toMatchObject({ place: 'Gulu', q: 'day secondary' });
      expect(r.suggestions?.elsewhere?.count).toBeGreaterThan(0);
      expect((await schools('secondry gulu')).suggestions?.elsewhere).toMatchObject({
        place: 'Gulu',
        q: 'secondary',
      });
      expect((await schools('gulu')).suggestions?.didYouMean?.toLowerCase()).not.toBe('gulu');
    });

    it('"cheap schools" and "under 800,000" go by fees', async () => {
      const cheap = (await schools('cheap schools')).results.map((s) => s.feesFrom).filter((x) => x !== null);
      expect(cheap.length).toBeGreaterThan(1);
      expect(cheap).toEqual([...cheap].sort((a, b) => a - b));
      const r = await schools('under 800,000');
      expect(r.total).toBeGreaterThan(0);
      for (const s of r.results) expect(s.feesFrom).toBeLessThanOrEqual(800_000);
    });

    it('still finds a school by its name', async () => {
      const { name } = await prisma.school.findFirstOrThrow({ where: { status: 'VERIFIED' } });
      expect((await schools(name)).results.map((s) => s.name)).toContain(name);
    });

    it('materials: "maths" and "UNEB maths S4"', async () => {
      for (const q of ['maths', 'UNEB maths S4', 'biology s4']) {
        const { body } = await get(`category=materials&q=${encodeURIComponent(q)}`);
        expect(body.total).toBeGreaterThan(0);
        for (const m of body.results as { subject: string }[])
          expect(m.subject).toBe(q.includes('maths') ? 'Mathematics' : 'Biology');
      }
    });

    it('a college in a course search shows the fee of that course', async () => {
      const { body } = await get('category=institutions&view=institutions&q=nursing%20certificate');
      expect(body.total).toBeGreaterThan(0);
      const one = body.results[0] as { id: string; tuitionFrom: number };
      const courses = await prisma.programme.findMany({
        where: { institutionId: one.id, status: 'PUBLISHED', awardLevel: 'CERTIFICATE' },
      });
      expect(courses.map((c) => c.tuitionPerSemesterUGX)).toContain(one.tuitionFrom);
    });

    it('the header search counts every directory and picks the likely one', async () => {
      const { body } = await request(app.getHttpServer())
        .get('/search/matches?q=nursing%20certificate')
        .expect(200);
      expect(body.best).toBe('institutions');
      expect(body.counts.institutions).toBeGreaterThan(0);
      await request(app.getHttpServer()).get('/search/matches?q=a').expect(400);
    });
  });
});
