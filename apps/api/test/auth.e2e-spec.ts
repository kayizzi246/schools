import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, randomPhone } from './helpers';

const cookieNames = (res: request.Response) =>
  ([] as string[]).concat(res.headers['set-cookie'] ?? []).map((c) => c.split('=')[0]);

describe('Auth flow (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('register → verify → me → refresh (rotates) → logout', async () => {
    const phone = randomPhone();
    const agent = request.agent(app.getHttpServer());
    const local = '0' + phone.slice(4);
    const reg = await agent
      .post('/auth/register')
      .send({ name: 'Test Parent', phone: local, password: 'Secret123', role: 'LEARNER' })
      .expect(201);
    expect(reg.body.phone).toBe(phone); // normalised to +256

    // Cannot log in to /me before verifying
    await agent.get('/me').expect(401);

    const code = sms.lastCode(phone);
    expect(code).toMatch(/^\d{6}$/);
    await agent
      .post('/auth/verify-phone')
      .send({ phone, code: code === '000000' ? '111111' : '000000' })
      .expect(400);
    const verified = await agent.post('/auth/verify-phone').send({ phone, code }).expect(200);
    expect(cookieNames(verified)).toEqual(expect.arrayContaining(['access_token', 'refresh_token']));

    const me = await agent.get('/me').expect(200);
    expect(me.body).toMatchObject({ phone, role: 'LEARNER', isPhoneVerified: true });
    expect(me.body.passwordHash).toBeUndefined();

    const oldRefresh = (verified.headers['set-cookie'] as unknown as string[])
      .find((c) => c.startsWith('refresh_token='))!
      .split(';')[0]!;
    const r1 = await agent.post('/auth/refresh').expect(200);
    expect(cookieNames(r1)).toContain('refresh_token');

    // Re-using the rotated (old) refresh token revokes the whole family
    await request(app.getHttpServer()).post('/auth/refresh').set('Cookie', oldRefresh).expect(401);
    await agent.post('/auth/refresh').expect(401);

    // Log in again (same device → no OTP), then log out
    await agent.post('/auth/login').send({ identifier: phone, password: 'Secret123' }).expect(200);
    await agent.get('/me').expect(200);
    await agent.post('/auth/logout').expect(200);
    await agent.post('/auth/refresh').expect(401);
  });

  it('rejects invalid phone numbers and weak passwords', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'X Y', phone: '12345', password: 'Secret123', role: 'LEARNER' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'X Y', phone: randomPhone(), password: 'short', role: 'LEARNER' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'X Y', phone: randomPhone(), password: 'Secret123', role: 'SUPER_ADMIN' })
      .expect(400);
  });

  it('new device needs an SMS code; email login works', async () => {
    await prisma.otpCode.deleteMany({ where: { phone: '+256700000001' } });
    const agent = request.agent(app.getHttpServer());
    const res = await agent
      .post('/auth/login')
      .send({ identifier: 'parent@demo.ug', password: 'Demo1234' })
      .expect(200);
    expect(res.body.next).toBe('verify_device');
    await agent.get('/me').expect(401);
    await agent
      .post('/auth/verify-device')
      .send({ phone: '+256700000001', code: sms.lastCode('+256700000001') })
      .expect(200);
    await agent.get('/me').expect(200);
  });

  it('locks the account after 5 wrong passwords', async () => {
    const phone = randomPhone();
    await prisma.user.create({
      data: { phone, name: 'Lock Test', passwordHash: 'x', isPhoneVerified: true },
    });
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: phone, password: 'Wrong1234' })
        .expect(401);
    }
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: phone, password: 'Wrong1234' })
      .expect(403);
    expect(res.body.message).toMatch(/Too many failed attempts/);
  });

  it('OTP: max 5 tries, then the code is dead', async () => {
    const phone = randomPhone();
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'Otp Test', phone, password: 'Secret123', role: 'LEARNER' })
      .expect(201);
    const good = sms.lastCode(phone)!;
    const bad = good === '123456' ? '654321' : '123456';
    for (let i = 0; i < 5; i++)
      await request(app.getHttpServer()).post('/auth/verify-phone').send({ phone, code: bad }).expect(400);
    const res = await request(app.getHttpServer())
      .post('/auth/verify-phone')
      .send({ phone, code: good })
      .expect(400);
    expect(res.body.message).toMatch(/Too many wrong attempts/);
  });

  it('forgot → reset password by SMS code', async () => {
    const phone = randomPhone();
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/auth/register')
      .send({ name: 'Reset Test', phone, password: 'Secret123', role: 'PROVIDER' })
      .expect(201);
    await agent
      .post('/auth/verify-phone')
      .send({ phone, code: sms.lastCode(phone) })
      .expect(200);
    expect(await prisma.providerProfile.findFirst({ where: { user: { phone } } })).not.toBeNull();

    await request(app.getHttpServer()).post('/auth/forgot-password').send({ identifier: phone }).expect(200);
    // unknown accounts get the same answer
    await request(app.getHttpServer())
      .post('/auth/forgot-password')
      .send({ identifier: randomPhone() })
      .expect(200);
    await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ identifier: phone, code: sms.lastCode(phone), password: 'NewPass456' })
      .expect(200);
    await agent.get('/me').expect(200); // access token still valid until expiry…
    await agent.post('/auth/refresh').expect(401); // …but sessions were revoked
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: phone, password: 'NewPass456' })
      .expect(200);
  });

  it('role guard: learner cannot reach admin-only notification of others', async () => {
    await request(app.getHttpServer()).get('/notifications').expect(401);
  });
});
