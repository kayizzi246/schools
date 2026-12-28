import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AccessService } from '../src/access/access.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers';

type Result = { id: string; name: string; featured: boolean; feesFrom: number; district: string };

describe('Search (e2e) — SEARCH_SPEC §9', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const get = (qs: string) => request(app.getHttpServer()).get(`/search?${qs}`).expect(200);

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
