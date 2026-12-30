import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { EngagementService } from '../src/engagement/engagement.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs, randomPhone } from './helpers';

/** The super admin deletes people and what is on the lists (owner, 2026-12-30). */
describe('Admin deletes (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;
  const tag = `del${Date.now().toString(36)}`;

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
  });
  afterAll(async () => {
    await prisma.school.deleteMany({ where: { name: { contains: tag } } });
    await prisma.order.deleteMany({ where: { merchantRef: { startsWith: tag } } });
    await prisma.user.deleteMany({ where: { phone: { startsWith: 'deleted-' } } });
    await app.close();
  });

  async function person(role: 'SCHOOL_ADMIN' | 'LEARNER' = 'LEARNER', phone = randomPhone()) {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/auth/register')
      .send({ name: `Person ${tag}`, phone, password: 'Secret123', role })
      .expect(201);
    await agent
      .post('/auth/verify-phone')
      .send({ phone, code: sms.lastCode(phone) })
      .expect(200);
    const { id } = await prisma.user.findUniqueOrThrow({ where: { phone }, select: { id: true } });
    return { id, phone, agent };
  }
  async function newSchool(name: string) {
    const district = await prisma.district.findFirstOrThrow();
    return prisma.school.create({
      data: {
        name: `${name} ${tag}`,
        slug: `${name}-${tag}`.toLowerCase(),
        districtId: district.id,
        levels: ['PRIMARY'],
        boardingType: 'DAY',
        status: 'VERIFIED',
      },
    });
  }

  it('deletes a person for good: the school stays, its rating is counted again, the number is free', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    const school = await newSchool('Stays');
    const p = await person('SCHOOL_ADMIN');
    await prisma.membership.create({ data: { userId: p.id, schoolId: school.id, role: 'OWNER' } });
    await prisma.enquiry.create({
      data: {
        senderId: p.id,
        schoolId: school.id,
        contactName: 'A',
        contactPhone: p.phone,
        message: 'Hello',
        messages: { create: { authorId: p.id, fromTarget: false, body: 'Hello' } },
      },
    });
    await prisma.review.create({
      data: {
        userId: p.id,
        targetType: 'SCHOOL',
        targetId: school.id,
        schoolId: school.id,
        rating: 5,
        status: 'PUBLISHED',
      },
    });
    await prisma.school.update({ where: { id: school.id }, data: { avgRating: 5, reviewCount: 1 } });

    const list = await admin.get('/admin/users').query({ q: p.phone }).expect(200);
    expect(list.body.items[0]).toMatchObject({ id: p.id, runs: [school.name], paid: 0 });

    await moderator.delete(`/admin/users/${p.id}`).expect(403);
    await p.agent.delete(`/admin/users/${p.id}`).expect(403);
    await admin.delete(`/admin/users/${p.id}`).expect(200);
    await admin.delete(`/admin/users/${p.id}`).expect(404);

    expect(await prisma.user.count({ where: { id: p.id } })).toBe(0);
    expect(await prisma.enquiry.count({ where: { senderId: p.id } })).toBe(0);
    expect(await prisma.school.findUniqueOrThrow({ where: { id: school.id } })).toMatchObject({
      status: 'VERIFIED',
      avgRating: 0,
      reviewCount: 0,
    });
    await p.agent.post('/auth/refresh').expect(401);
    await person('LEARNER', p.phone);
  });

  it('keeps payments and answers to parents, without the name; an open payment waits', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const school = await newSchool('Answers');
    const parent = await person();
    const staff = await person('SCHOOL_ADMIN');
    const enquiry = await prisma.enquiry.create({
      data: {
        senderId: parent.id,
        schoolId: school.id,
        contactName: 'P',
        contactPhone: parent.phone,
        message: 'Fees?',
        messages: { create: { authorId: staff.id, fromTarget: true, body: '500,000' } },
      },
    });
    await admin.delete(`/admin/users/${staff.id}`).expect(200);
    expect(await prisma.enquiryMessage.count({ where: { enquiryId: enquiry.id } })).toBe(1);

    const order = await prisma.order.create({
      data: {
        userId: parent.id,
        type: 'ACCESS_PASS',
        merchantRef: `${tag}-1`,
        totalUGX: 2000,
        status: 'PENDING',
      },
    });
    await prisma.accessPass.create({
      data: {
        userId: parent.id,
        plan: 'DAY',
        priceUGX: 2000,
        status: 'ACTIVE',
        orders: { connect: { id: order.id } },
      },
    });
    await admin.delete(`/admin/users/${parent.id}`).expect(409);
    await prisma.order.update({ where: { id: order.id }, data: { status: 'PAID', paidAt: new Date() } });
    await admin.delete(`/admin/users/${parent.id}`).expect(200);

    const row = await prisma.user.findUniqueOrThrow({ where: { id: parent.id } });
    expect(row).toMatchObject({ name: 'Deleted user', email: null, status: 'SUSPENDED' });
    expect(row.phone).not.toContain(parent.phone.slice(-9));
    expect(await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({
      status: 'PAID',
      totalUGX: 2000,
    });
    expect(await prisma.accessPass.count({ where: { userId: parent.id } })).toBe(0);
    const list = await admin.get('/admin/users').query({ q: 'Deleted user' }).expect(200);
    expect(list.body.total).toBe(0);
    await admin.patch(`/admin/users/${parent.id}`).send({ status: 'ACTIVE' }).expect(404);
    await admin.delete(`/admin/users/${parent.id}`).expect(404);
  });

  it('never deletes your own account', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const me = await prisma.user.findUniqueOrThrow({ where: { phone: '+256700000010' } });
    await admin.delete(`/admin/users/${me.id}`).expect(400);
  });

  it('a rating shows at once without bad words; the admin takes it down; a team cannot rate its own page', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const school = await newSchool(`Rated ${tag}`);
    const parent = await person();
    const body = {
      targetType: 'SCHOOL',
      targetId: school.id,
      rating: 4,
      comment: 'Good, but the cook is stupid',
    };
    const made = await parent.agent.post('/reviews').send(body).expect(201);
    expect(made.body.status).toBe('PUBLISHED');
    const page = async () =>
      (await request(app.getHttpServer()).get(`/schools/${school.slug}`).expect(200)).body;
    expect(await page()).toMatchObject({
      avgRating: 4,
      reviewCount: 1,
      reviews: { items: [{ rating: 4, comment: 'Good, but the cook is ***' }] },
    });
    await parent.agent.post('/reviews').send(body).expect(409);

    const live = (await admin.get('/admin/queue?type=reviews').expect(200)).body.items;
    expect(live.find((i: { id: string }) => i.id === made.body.id)).toMatchObject({ label: 'Live' });
    const decide = (decision: string) =>
      admin
        .post(`/admin/queue/review/${made.body.id}/decision`)
        .send({ decision, reason: 'Insults the cook' });
    await decide('approve').expect(400);
    await decide('reject').expect(201);
    expect(await page()).toMatchObject({ avgRating: 0, reviewCount: 0, reviews: { items: [] } });

    const team = await person('SCHOOL_ADMIN');
    await prisma.membership.create({ data: { userId: team.id, schoolId: school.id, role: 'OWNER' } });
    await team.agent.post('/reviews').send(body).expect(403);

    // Reviews that still waited for an admin are published at the start; the team's own is not.
    const old = {
      targetType: 'SCHOOL',
      targetId: school.id,
      schoolId: school.id,
      comment: 'stupid gate',
    } as const;
    const other = await person();
    await prisma.review.create({ data: { ...old, userId: other.id, rating: 5 } });
    await prisma.review.create({ data: { ...old, userId: team.id, rating: 1 } });
    await app.get(EngagementService).publishWaiting();
    expect(await page()).toMatchObject({
      avgRating: 5,
      reviewCount: 1,
      reviews: { items: [{ rating: 5, comment: '*** gate' }] },
    });
  });

  it('deletes a review and a bursary from the queue, and an SMS that has gone out', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    const school = await newSchool('Queue');
    const p = await person();
    const review = await prisma.review.create({
      data: { userId: p.id, targetType: 'SCHOOL', targetId: school.id, schoolId: school.id, rating: 1 },
    });
    const bursary = await prisma.bursary.create({
      data: {
        slug: `b-${tag}`,
        title: 'Bursary',
        schoolId: school.id,
        levels: ['PRIMARY'],
        cover: 'FULL',
        eligibility: 'All',
        howToApply: 'Write',
      },
    });
    for (const path of [`/admin/queue/review/${review.id}`, `/admin/queue/bursary/${bursary.id}`]) {
      await moderator.delete(path).expect(403);
      await admin.delete(path).expect(200);
      await admin.delete(path).expect(404);
    }
    await admin.delete('/admin/queue/change/x').expect(400);

    const sent = await prisma.smsCampaign.create({ data: { body: tag, audience: {}, status: 'PAUSED' } });
    await moderator.delete(`/admin/marketing/${sent.id}`).expect(403);
    await admin.delete(`/admin/marketing/${sent.id}`).expect(409);
    await prisma.smsCampaign.update({ where: { id: sent.id }, data: { status: 'DONE' } });
    await admin.delete(`/admin/marketing/${sent.id}`).expect(200);
    await admin.delete(`/admin/marketing/${sent.id}`).expect(404);
  });
});
