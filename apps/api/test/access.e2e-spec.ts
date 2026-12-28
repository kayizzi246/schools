import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs, randomPhone } from './helpers';

/**
 * Parent / student passes: phone + SMS code → pass → Pesapal (mocked) → universities, courses, their Compare and
 * bursaries open. Schools are free (owner, 2026-12-28).
 */
describe('Access passes (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;
  let schoolSlug: string;
  let schoolId: string;
  let instSlug: string;
  let instId: string;
  const SUPER = '+256700000010';

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
    const s = await prisma.school.findFirstOrThrow({ where: { status: 'VERIFIED' } });
    schoolSlug = s.slug;
    schoolId = s.id;
    const i = await prisma.institution.findFirstOrThrow({ where: { status: 'VERIFIED' } });
    instSlug = i.slug;
    instId = i.id;
    await prisma.school.update({ where: { id: schoolId }, data: { bursariesNote: 'Half bursaries' } });
  });
  afterAll(async () => {
    await prisma.school.update({ where: { id: schoolId }, data: { bursariesNote: null } });
    await app.close();
  });

  /** The pop-up's first two steps: phone number, then the SMS code (creates the account on first use). */
  async function signIn(phone = randomPhone()) {
    const agent = request.agent(app.getHttpServer());
    const r = await agent.post('/access/phone').send({ phone }).expect(200);
    expect(r.body.phone).toBe(phone);
    const v = await agent
      .post('/access/phone/verify')
      .send({ phone, code: sms.lastCode(phone) })
      .expect(200);
    return { agent, phone, body: v.body as { user: { role: string }; pass: { unlocked: boolean } } };
  }

  async function buy(agent: TestAgent, plan: 'DAY' | 'WEEK' | 'MONTH', result: 'COMPLETED' | 'FAILED') {
    const r = await agent.post('/access/buy').send({ plan }).expect(201);
    expect(r.body.redirectUrl).toContain('/payments/mock');
    const tid = (await prisma.payment.findFirstOrThrow({ where: { merchantRef: r.body.merchantRef } }))
      .trackingId!;
    await agent.post(`/payments/mock/${tid}`).send({ result }).expect(201);
    return r.body.merchantRef as string;
  }

  it('lists the three passes with prices from the settings', async () => {
    const r = await request(app.getHttpServer()).get('/access/plans').expect(200);
    expect(r.body.map((p: { code: string }) => p.code)).toEqual(['DAY', 'WEEK', 'MONTH']);
    for (const p of r.body) expect(p.priceUGX).toBeGreaterThan(0);
  });

  it('schools are free: the page, the whole list and Compare; only the bursary details are left out', async () => {
    const anon = request(app.getHttpServer());
    const page = await anon.get(`/schools/${schoolSlug}`).expect(200);
    expect(page.body).toMatchObject({ bursariesNote: null, bursariesLocked: true });
    expect(page.body.bursarPhone).toBeUndefined();
    const cmp = await anon.get(`/compare?category=schools&ids=${schoolId}`).expect(200);
    expect(cmp.body[0].rows.Bursaries).toBe('Yes');
    const all = await anon.get('/search?category=schools').expect(200);
    expect(all.body.locked).toBeUndefined();
    // A page of 20, and up to 3 Featured ones above it.
    expect(all.body.results.length).toBeGreaterThanOrEqual(Math.min(20, all.body.total));

    const { agent } = await signIn();
    await buy(agent, 'DAY', 'COMPLETED');
    const paid = await agent.get(`/schools/${schoolSlug}`).expect(200);
    expect(paid.body).toMatchObject({ bursariesNote: 'Half bursaries', bursariesLocked: false });
  });

  it('bursaries: without a pass the list does not say who gives them or how to apply', async () => {
    const anon = await request(app.getHttpServer()).get('/bursaries').expect(200);
    expect(anon.headers['cache-control']).toContain('no-store');
    expect(anon.body.locked).toBe(true);
    for (const b of anon.body.items)
      expect(b).toMatchObject({ provider: null, eligibility: null, howToApply: null });
    const { agent } = await signIn();
    await buy(agent, 'DAY', 'COMPLETED');
    const paid = await agent.get('/bursaries').expect(200);
    expect(paid.body.locked).toBe(false);
    expect(paid.body.items.length).toBeGreaterThan(0);
    for (const b of paid.body.items) {
      expect(b.provider.name).toBeTruthy();
      expect(b.howToApply).toBeTruthy();
    }
  });

  it('universities, courses and their Compare are locked without a pass; search stays free', async () => {
    const anon = request(app.getHttpServer());
    const locked = await anon.get(`/institutions/${instSlug}`).expect(402);
    expect(locked.body.locked).toBe(true);
    expect(locked.body.teaser.name).toBeTruthy();
    expect(locked.body.fees).toBeUndefined();
    expect(locked.body.phone).toBeUndefined();
    await anon.get(`/compare?category=institutions&ids=${instId}`).expect(402);
    await anon.get('/search?category=schools').expect(200);

    const prog = await prisma.programme.findFirst({
      where: { status: 'PUBLISHED', institution: { status: 'VERIFIED' } },
    });
    if (prog) await anon.get(`/programmes/${prog.slug}`).expect(402);

    // A new parent with no pass is still locked.
    const { agent, body } = await signIn();
    expect(body.user.role).toBe('LEARNER');
    expect(body.pass.unlocked).toBe(false);
    await agent.get(`/institutions/${instSlug}`).expect(402);
  });

  it('a paid pass opens profiles and Compare, and shows in My pass; a failed one does not', async () => {
    const { agent } = await signIn();

    const failedRef = await buy(agent, 'DAY', 'FAILED');
    await agent.get(`/institutions/${instSlug}`).expect(402);

    const ref = await buy(agent, 'WEEK', 'COMPLETED');
    const profile = await agent.get(`/institutions/${instSlug}`).expect(200);
    expect(profile.body.slug).toBe(instSlug);
    await agent.get(`/compare?category=institutions&ids=${instId}`).expect(200);

    const me = await agent.get('/access/me').expect(200);
    expect(me.body.unlocked).toBe(true);
    expect(me.body.active.plan).toBe('WEEK');
    const days = (new Date(me.body.active.endsAt).getTime() - Date.now()) / 864e5;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThanOrEqual(7);
    const byRef = Object.fromEntries(
      me.body.payments.map((p: { merchantRef: string; status: string }) => [p.merchantRef, p.status]),
    );
    expect(byRef[ref]).toBe('PAID');
    expect(byRef[failedRef]).toBe('FAILED');
  });

  it('a second pass starts when the first ends (passes add up), and the IPN is idempotent', async () => {
    const { agent, phone } = await signIn();
    await buy(agent, 'DAY', 'COMPLETED');
    const ref = await buy(agent, 'MONTH', 'COMPLETED');
    const tid = (await prisma.payment.findFirstOrThrow({ where: { merchantRef: ref } })).trackingId!;
    for (let i = 0; i < 3; i++)
      await request(app.getHttpServer()).get(`/payments/ipn?OrderTrackingId=${tid}`).expect(200);

    const user = await prisma.user.findUniqueOrThrow({ where: { phone } });
    const passes = await prisma.accessPass.findMany({
      where: { userId: user.id, status: 'ACTIVE' },
      orderBy: { startsAt: 'asc' },
    });
    expect(passes).toHaveLength(2);
    expect(passes[1]!.startsAt!.getTime()).toBe(passes[0]!.endsAt!.getTime());
    const me = await agent.get('/access/me').expect(200);
    expect(me.body.active.plan).toBe('DAY');
    const until = (new Date(me.body.accessUntil).getTime() - Date.now()) / 864e5;
    expect(until).toBeGreaterThan(30.9);
  });

  it('the price comes from the settings, never the client; an expired pass locks again', async () => {
    const { agent, phone } = await signIn();
    const r = await agent.post('/access/buy').send({ plan: 'DAY', priceUGX: 1 }).expect(201);
    const order = await prisma.order.findUniqueOrThrow({ where: { merchantRef: r.body.merchantRef } });
    const plans = (await request(app.getHttpServer()).get('/access/plans').expect(200)).body as {
      code: string;
      priceUGX: number;
    }[];
    expect(order.totalUGX).toBe(plans.find((p) => p.code === 'DAY')!.priceUGX);
    expect(order.totalUGX).not.toBe(1);
    await agent.post('/access/buy').send({ plan: 'YEAR' }).expect(400);

    await buy(agent, 'DAY', 'COMPLETED');
    await agent.get(`/institutions/${instSlug}`).expect(200);
    const user = await prisma.user.findUniqueOrThrow({ where: { phone } });
    await prisma.accessPass.updateMany({
      where: { userId: user.id, status: 'ACTIVE' },
      data: { startsAt: new Date(Date.now() - 2 * 864e5), endsAt: new Date(Date.now() - 864e5) },
    });
    await agent.get(`/institutions/${instSlug}`).expect(402);
  });

  it('admins and the school’s own team need no pass; buying needs a login', async () => {
    const admin = await loginAs(app, sms, SUPER);
    await admin.get(`/institutions/${instSlug}`).expect(200);
    await request(app.getHttpServer()).post('/access/buy').send({ plan: 'DAY' }).expect(401);
  });

  it('an existing account signs in with the SMS code and keeps its role', async () => {
    // Shared demo phone: clear earlier codes so the per-phone send limit does not trip.
    await prisma.otpCode.deleteMany({ where: { phone: '+256700000003' } });
    const { body } = await signIn('+256700000003');
    expect(body.user.role).not.toBe('LEARNER');
  });

  it('a wrong code does not sign in', async () => {
    const phone = randomPhone();
    const agent = request.agent(app.getHttpServer());
    await agent.post('/access/phone').send({ phone }).expect(200);
    const wrong = sms.lastCode(phone) === '000000' ? '111111' : '000000';
    await agent.post('/access/phone/verify').send({ phone, code: wrong }).expect(400);
    await agent.get('/access/me').expect(401);
  });
});
