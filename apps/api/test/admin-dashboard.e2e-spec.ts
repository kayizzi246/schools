import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs } from './helpers';

/** The super admin's home page (owner, 2026-12-19): real numbers, and for the super admin only. */
describe('Super admin dashboard (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('is closed to moderators', async () => {
    const moderator = await loginAs(app, sms, '+256700000009');
    await moderator.get('/admin/dashboard').expect(403);
  });

  it('counts listings, leads and the newest listings from the database', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const { body } = await admin.get('/admin/dashboard?days=90').expect(200);
    expect(body.days).toBe(90);
    expect(body.progress.school.live).toBe(await prisma.school.count({ where: { status: 'VERIFIED' } }));
    expect(body.progress.institution.waiting).toBe(
      await prisma.institution.count({ where: { status: 'PENDING' } }),
    );
    const since = new Date(Date.now() - 90 * 864e5);
    expect(body.leads.now).toBe(await prisma.enquiry.count({ where: { createdAt: { gte: since } } }));
    expect(body.leads.answered).toBeLessThanOrEqual(body.leads.now);
    const inDistricts = (body.districts as { count: number }[]).reduce((a, d) => a + d.count, 0);
    expect(inDistricts).toBeLessThanOrEqual(body.leads.now);
    const dates = (body.latest as { createdAt: string }[]).map((x) => Date.parse(x.createdAt));
    expect(dates.length).toBeGreaterThan(0);
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
    expect((body.latest as { status: string }[]).every((x) => x.status !== 'DRAFT')).toBe(true);
  });

  it('gives one row per day, and the days add up to the totals', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const { body } = await admin.get('/admin/dashboard?days=90').expect(200);
    type Key = 'payments' | 'leads' | 'users' | 'listings';
    const series = body.series as ({ day: string } & Record<Key, number>)[];
    expect(series).toHaveLength(91);
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' });
    expect(series.at(-1)!.day).toBe(today);
    const total = (key: Key) => series.reduce((a, d) => a + d[key], 0);
    expect(total('payments')).toBe(body.payments.now);
    expect(total('leads')).toBe(body.leads.now);
    expect(total('users')).toBe(body.users.added);
    expect(total('listings')).toBe(body.listingsAdded);
    expect(total('users')).toBeGreaterThan(0);
  });

  it('an unknown period falls back to 30 days', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const { body } = await admin.get('/admin/dashboard?days=abc').expect(200);
    expect(body.days).toBe(30);
  });
});
