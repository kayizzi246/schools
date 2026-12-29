import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { env } from '../src/config/env';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs, randomPhone } from './helpers';

/** Attacks found in the security test of 2026-12-19: each of these worked before. */
describe('Attacks (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;
  const SCHOOL_OWNER = '+256700000003';
  const phones: string[] = [];
  const newPhone = () => {
    const p = randomPhone();
    phones.push(p);
    return p;
  };
  const signUp = async (password = 'Right-pass1') => {
    const phone = newPhone();
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/auth/register')
      .send({ name: 'Test Person', phone, password, role: 'LEARNER' })
      .expect(201);
    return { phone, agent, password };
  };

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
    // Inviting staff needs a paid plan, whatever the tests before this one left behind.
    await prisma.school.updateMany({
      where: { memberships: { some: { user: { phone: SCHOOL_OWNER } } }, planCode: 'FREE' },
      data: { planCode: 'STANDARD' },
    });
  });
  afterEach(() => {
    env.SMS_ENABLED = true;
  });
  afterAll(async () => {
    await prisma.membership.deleteMany({ where: { user: { phone: { in: phones } } } });
    await prisma.otpCode.deleteMany({ where: { phone: { in: phones } } });
    await prisma.user.deleteMany({ where: { phone: { in: phones } } });
    await app.close();
  });

  it('many wrong passwords sent together stay under the limit, and a known device is not locked out', async () => {
    env.SMS_ENABLED = false;
    const { phone, agent, password } = await signUp();
    const tries = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        request(app.getHttpServer())
          .post('/auth/login')
          .send({ identifier: phone, password: `Wrong-pass${i}` }),
      ),
    );
    expect(tries.filter((r) => r.status === 401).length).toBeLessThanOrEqual(5);
    expect(tries.filter((r) => r.status === 403).length).toBeGreaterThanOrEqual(15);
    // Locked for strangers, even with the right password; open for the person's own device.
    await request(app.getHttpServer()).post('/auth/login').send({ identifier: phone, password }).expect(403);
    await agent.post('/auth/login').send({ identifier: phone, password }).expect(200);
  });

  it('many wrong SMS codes sent together stay under the limit', async () => {
    const { phone } = await signUp();
    const real = sms.lastCode(phone)!;
    const wrong = real === '111111' ? '222222' : '111111';
    const tries = await Promise.all(
      Array.from({ length: 20 }, () =>
        request(app.getHttpServer()).post('/auth/verify-phone').send({ phone, code: wrong }),
      ),
    );
    expect(tries.every((r) => r.status >= 400)).toBe(true);
    const row = await prisma.otpCode.findFirstOrThrow({ where: { phone }, orderBy: { createdAt: 'desc' } });
    expect(row.attempts).toBe(5);
    await request(app.getHttpServer()).post('/auth/verify-phone').send({ phone, code: real }).expect(400);
  });

  it('without SMS nobody can sign up over an invited staff member; the invite link works once', async () => {
    const owner = await loginAs(app, sms, SCHOOL_OWNER);
    env.SMS_ENABLED = false;
    const phone = newPhone();
    const invited = await owner.post('/manage/school/staff').send({ name: 'New Staff', phone }).expect(201);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'Attacker', phone, password: 'Attack-pass1', role: 'SCHOOL_ADMIN' })
      .expect(409);

    const link = new URL(invited.body.inviteUrl as string);
    const body = {
      identifier: link.searchParams.get('identifier'),
      code: link.searchParams.get('code'),
      password: 'Staff-pass1',
    };
    expect(body.identifier).toBe(phone);
    expect((await request(app.getHttpServer()).post('/auth/reset-password').send(body)).status).toBeLessThan(
      300,
    );
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: phone, password: 'Staff-pass1' })
      .expect(200);
    await request(app.getHttpServer()).post('/auth/reset-password').send(body).expect(400);
  });

  it('an invite never gives a link into an account someone already uses', async () => {
    const owner = await loginAs(app, sms, SCHOOL_OWNER);
    env.SMS_ENABLED = false;
    const { phone } = await signUp();
    const r = await owner.post('/manage/school/staff').send({ name: 'Parent', phone }).expect(201);
    expect(r.body.inviteUrl).toBeUndefined();
  });

  it('a suspended person cannot come back with a sign-up code', async () => {
    const { phone } = await signUp();
    const code = sms.lastCode(phone);
    await prisma.user.update({ where: { phone }, data: { status: 'SUSPENDED' } });
    await request(app.getHttpServer()).post('/auth/verify-phone').send({ phone, code }).expect(403);
  });

  it('a new password logs out the other devices and keeps this one', async () => {
    env.SMS_ENABLED = false;
    const { phone, agent, password } = await signUp();
    const other = request.agent(app.getHttpServer());
    await other.post('/auth/login').send({ identifier: phone, password }).expect(200);
    await agent
      .post('/me/password')
      .send({ currentPassword: password, newPassword: 'Newer-pass1' })
      .expect(200);
    expect((await other.post('/auth/refresh')).status).toBe(401);
    expect((await agent.post('/auth/refresh')).status).toBeLessThan(300);
  });
});
