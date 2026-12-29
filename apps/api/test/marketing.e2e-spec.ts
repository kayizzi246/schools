import { INestApplication } from '@nestjs/common';
import { MarketingService } from '../src/marketing/marketing.service';
import { NotificationService } from '../src/notifications/notification.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs, randomPhone } from './helpers';

/** Dashboard → Marketing (owner, 2026-12-29): only who agreed, a stop link, never at night, nobody twice. */
describe('News by SMS (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;
  let marketing: MarketingService;
  const tag = Date.now().toString(36);
  const [one, two, both, landline] = [randomPhone(), randomPhone(), randomPhone(), '+256414200411'];
  /** 10:00 and 20:00 in Kampala. */
  const day = new Date('2027-01-11T07:00:00Z');
  const night = new Date('2027-01-11T17:00:00Z');
  const audience = { kind: 'SCHOOL', districts: ['kaabong'], numbers: ['MAIN'] };
  const text = '{school} is on SchoolsPortal UG. Check your fees.';

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
    marketing = app.get(MarketingService);
    // A district without demo schools, so the numbers are ours alone.
    const { id } = await prisma.district.findUniqueOrThrow({ where: { slug: 'kaabong' } });
    for (const [i, phone] of [one, two, both, both, landline].entries())
      await prisma.school.create({
        data: {
          name: `Sms School ${i} ${tag}`,
          slug: `sms-school-${i}-${tag}`,
          districtId: id,
          boardingType: 'DAY',
          status: 'VERIFIED',
          phone,
        },
      });
  });
  afterAll(async () => {
    await prisma.school.deleteMany({ where: { name: { contains: tag } } });
    await prisma.smsCampaign.deleteMany({ where: { body: text } });
    await prisma.smsContact.deleteMany({ where: { phone: { in: [one, two, both] } } });
    await app.close();
  });

  it('shows the cost first; nothing goes to people who did not agree', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    await moderator.get('/admin/marketing').expect(403);
    await moderator.post('/admin/marketing/send').send({ audience, body: text }).expect(403);
    const { body } = await admin.post('/admin/marketing/count').send({ audience, body: text }).expect(200);
    // Two schools with one number count once; a landline gets no SMS.
    expect(body).toMatchObject({ people: 3, agreed: 0, sms: 0, costUGX: 0, allSms: 3 });
    expect(body.allCostUGX).toBeGreaterThan(0);
    await admin.post('/admin/marketing/send').send({ audience, body: text }).expect(400);
    await admin.post('/admin/marketing/agree').send({ audience, how: 'CALL', sure: false }).expect(400);
  });

  it('sends to who agreed, in the day only, once each; the stop link works for good', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    await admin
      .post('/admin/marketing/agree')
      .send({ audience, how: 'VISIT', sure: true })
      .expect(200, { added: 3 });
    await admin.post('/admin/marketing/stop').send({ phone: two }).expect(200);
    const start = await admin.post('/admin/marketing/send').send({ audience, body: text }).expect(201);
    expect(start.body.people).toBe(2);
    await admin.post('/admin/marketing/send').send({ audience, body: text }).expect(409);

    const got = (phone: string) =>
      sms.sent.filter((m) => m.to === phone && /Check your fees/.test(m.message));
    expect(await marketing.round(night)).toEqual({ sent: 0 });
    expect(await marketing.round(day)).toEqual({ sent: 2 });
    expect(await marketing.round(day)).toEqual({ sent: 0 });
    expect([got(one).length, got(both).length, got(two).length]).toEqual([1, 1, 0]);
    expect(got(one)[0]!.message).toContain(`Sms School 0 ${tag} is on SchoolsPortal UG`);
    const c = await prisma.smsCampaign.findUniqueOrThrow({ where: { id: start.body.id } });
    expect(c.status).toBe('DONE');

    const token = /\/s\/([\w-]+)$/.exec(got(one)[0]!.message)![1]!;
    const page = await admin.get(`/sms-stop/${token}`).expect(200);
    expect(page.body).toEqual({ hint: `07•• ••• ${one.slice(-3)}`, stopped: false });
    await admin.post(`/sms-stop/${token}`).expect(200);
    expect(sms.sent.at(-1)).toMatchObject({ to: one, message: expect.stringContaining('no more news') });
    await admin.get('/sms-stop/not-real').expect(404);
    // Saying "they agreed" again does not bring back who said stop.
    await admin
      .post('/admin/marketing/agree')
      .send({ audience, how: 'CALL', sure: true })
      .expect(200, { added: 0 });
    const { body } = await admin.post('/admin/marketing/count').send({ audience, body: text }).expect(200);
    expect(body).toMatchObject({ people: 3, agreed: 1, stopped: 2 });
  });

  it('stops by itself when the SMS company refuses many in a row', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const c = await prisma.smsCampaign.create({
      data: {
        body: text,
        audience: {},
        recipients: {
          create: Array.from({ length: 30 }, (_, i) => ({
            phone: `+2567990000${String(i).padStart(2, '0')}`,
            name: 'x',
            text: 'x',
            parts: 1,
          })),
        },
      },
    });
    const notify = app.get(NotificationService);
    const real = notify.sms;
    notify.sms = { send: () => Promise.resolve({ ok: false, error: 'Insufficient balance' }) };
    try {
      expect(await marketing.round(day)).toEqual({ sent: 0 });
    } finally {
      notify.sms = real;
    }
    const now = await prisma.smsCampaign.findUniqueOrThrow({ where: { id: c.id } });
    expect(now).toMatchObject({ status: 'PAUSED', note: expect.stringContaining('Insufficient balance') });
    expect(
      await prisma.smsRecipient.count({ where: { campaignId: c.id, status: 'QUEUED' } }),
    ).toBeGreaterThan(0);
    await admin.post(`/admin/marketing/${c.id}/cancel`).expect(200);
    await admin.post(`/admin/marketing/${c.id}/resume`).expect(409);
  });
});
