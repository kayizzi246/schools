import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs, randomPhone } from './helpers';

/** Phase 8: a super admin links a registered school account to a bulk-imported listing that has no owner. */
describe('Admin assigns listing owner (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  async function register(role: 'SCHOOL_ADMIN' | 'LEARNER') {
    const phone = randomPhone();
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/auth/register')
      .send({ name: 'Head Teacher', phone, password: 'Secret123', role })
      .expect(201);
    await agent
      .post('/auth/verify-phone')
      .send({ phone, code: sms.lastCode(phone) })
      .expect(200);
    return { phone, agent };
  }

  it('links an owner once, enforces roles, and the owner can then manage the listing', async () => {
    const district = await prisma.district.findFirstOrThrow();
    const school = await prisma.school.create({
      data: {
        name: `Imported School ${Date.now()}`,
        slug: `imported-school-${Date.now()}`,
        districtId: district.id,
        levels: ['PRIMARY'],
        boardingType: 'DAY',
        status: 'PENDING',
      },
    });
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    const owner = await register('SCHOOL_ADMIN');
    const learner = await register('LEARNER');
    const url = `/admin/listings/school/${school.id}/owner`;

    await moderator.post(url).send({ phone: owner.phone }).expect(403);
    await admin.post(url).send({ phone: '0700' }).expect(400);
    await admin.post(url).send({ phone: learner.phone }).expect(400);
    await admin.post(url).send({ phone: randomPhone() }).expect(404);
    const ok = await admin.post(url).send({ phone: owner.phone }).expect(201);
    expect(ok.body.ok).toBe(true);
    await admin.post(url).send({ phone: owner.phone }).expect(409);

    const mine = await owner.agent.get('/manage/school').expect(200);
    expect(JSON.stringify(mine.body)).toContain(school.id);
    const audit = await prisma.auditLog.findFirst({ where: { entityId: school.id, action: 'assign_owner' } });
    expect(audit).not.toBeNull();
  });
});
