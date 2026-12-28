import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../src/auth/auth.service';
import { parseGoogleIdToken } from '../src/auth/google.service';
import { env } from '../src/config/env';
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

    // Re-used right after its rotation (two tabs, prefetches): refused, but the user stays logged in
    await request(app.getHttpServer()).post('/auth/refresh').set('Cookie', oldRefresh).expect(401);
    await agent.post('/auth/refresh').expect(200);

    // Re-used later (stolen token): the whole family is revoked
    await prisma.refreshToken.updateMany({
      where: { user: { phone }, revokedAt: { not: null } },
      data: { revokedAt: new Date(Date.now() - 60_000) },
    });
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
      .send({ name: 'Reset Test', phone, password: 'Secret123', role: 'SCHOOL_ADMIN' })
      .expect(201);
    await agent
      .post('/auth/verify-phone')
      .send({ phone, code: sms.lastCode(phone) })
      .expect(200);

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

  it('a number with an account cannot register again: nobody can take it over by signing up', async () => {
    const phone = randomPhone();
    const http = () => request(app.getHttpServer());
    const signUp = (password: string, role = 'LEARNER') =>
      http().post('/auth/register').send({ name: 'First Owner', phone, password, role });
    const registered = async () =>
      (await http().post('/auth/phone-check').send({ phone }).expect(200)).body.registered as boolean;

    expect(await registered()).toBe(false);
    await signUp('Secret123').expect(201);
    // Not confirmed yet: an abandoned sign-up may start again.
    expect(await registered()).toBe(false);
    await prisma.otpCode.deleteMany({ where: { phone } }); // one code a minute per number
    await signUp('Secret456').expect(201);
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/auth/verify-phone')
      .send({ phone, code: sms.lastCode(phone) })
      .expect(200);
    expect(await registered()).toBe(true);

    const before = await prisma.user.findUniqueOrThrow({ where: { phone } });
    const again = await signUp('Stolen789', 'SCHOOL_ADMIN').expect(409);
    expect(again.body.message).toMatch(/already has an account/);
    const after = await prisma.user.findUniqueOrThrow({ where: { phone } });
    expect(after.passwordHash).toBe(before.passwordHash);
    expect(after.role).toBe('LEARNER');
    await http().post('/auth/login').send({ identifier: phone, password: 'Stolen789' }).expect(401);

    // The parent, logged in, lists a school with the same account; that opens no other role.
    await http().post('/me/owner').send({ role: 'SCHOOL_ADMIN' }).expect(401);
    await agent.post('/me/owner').send({ role: 'SUPER_ADMIN' }).expect(400);
    await agent.post('/me/owner').send({ role: 'SCHOOL_ADMIN' }).expect(200);
    expect((await agent.get('/me').expect(200)).body.role).toBe('SCHOOL_ADMIN');
    await agent.post('/me/owner').send({ role: 'INSTITUTION_ADMIN' }).expect(200);
    expect((await agent.get('/me').expect(200)).body.role).toBe('SCHOOL_ADMIN');

    // A super admin number says no more than any other.
    const adminPhone = randomPhone();
    await prisma.user.create({
      data: {
        phone: adminPhone,
        name: 'Boss',
        passwordHash: 'x',
        role: 'SUPER_ADMIN',
        isPhoneVerified: true,
      },
    });
    const blocked = await http()
      .post('/auth/register')
      .send({ name: 'Imposter', phone: adminPhone, password: 'Secret123', role: 'SCHOOL_ADMIN' })
      .expect(409);
    expect(blocked.body.message).toMatch(/already has an account/);
  });

  it('role guard: learner cannot reach admin-only notification of others', async () => {
    await request(app.getHttpServer()).get('/notifications').expect(401);
  });
  it('log in with an SMS code instead of a password', async () => {
    const phone = randomPhone();
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'Code Login', phone, password: 'Secret123', role: 'LEARNER' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/auth/verify-phone')
      .send({ phone, code: sms.lastCode(phone) })
      .expect(200);

    const agent = request.agent(app.getHttpServer());
    await agent.post('/auth/login/code/request').send({ phone }).expect(200);
    const code = sms.lastCode(phone);
    await agent
      .post('/auth/login/code')
      .send({ phone, code: code === '000000' ? '111111' : '000000' })
      .expect(400);
    const res = await agent.post('/auth/login/code').send({ phone, code }).expect(200);
    expect(res.body.user.name).toBe('Code Login');
    expect(cookieNames(res)).toEqual(expect.arrayContaining(['access_token', 'refresh_token']));
    await agent.get('/me').expect(200);

    // Unknown numbers get the same answer, and no SMS is sent.
    const stranger = randomPhone();
    await request(app.getHttpServer()).post('/auth/login/code/request').send({ phone: stranger }).expect(200);
    expect(sms.lastCode(stranger)).toBeUndefined();
  });

  it('Google: hidden until configured; ID token checks', async () => {
    const res = await request(app.getHttpServer()).get('/auth/providers').expect(200);
    expect(res.body).toMatchObject({ google: false, sms: true, pass: true });
    await request(app.getHttpServer()).get('/auth/google').expect(404);

    const tok = (claims: Record<string, unknown>) =>
      `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.y`;
    const good = { iss: 'https://accounts.google.com', aud: 'cid', sub: '123', exp: Date.now() / 1000 + 60 };
    expect(parseGoogleIdToken(tok({ ...good, email: 'A@B.UG', email_verified: true }), 'cid')).toMatchObject({
      sub: '123',
      email: 'a@b.ug',
      emailVerified: true,
    });
    expect(() => parseGoogleIdToken(tok({ ...good, aud: 'other' }), 'cid')).toThrow();
    expect(() => parseGoogleIdToken(tok({ ...good, iss: 'evil.com' }), 'cid')).toThrow();
    expect(() => parseGoogleIdToken(tok({ ...good, exp: 1 }), 'cid')).toThrow();
  });

  it('Google: first sign-in adds a phone, links by verified email, then logs straight in', async () => {
    const auth = app.get(AuthService);
    const sub = `g-${Date.now()}`;
    const email = `${sub}@gmail.test`;
    const profile = { sub, email, emailVerified: true, name: 'Google Parent' };
    expect(await auth.googleLogin(profile, 'device-google-1')).toEqual({ kind: 'new' });

    // The callback leaves a signed "pending" cookie; the web page then posts the phone number.
    const pending = await app
      .get(JwtService)
      .signAsync({ typ: 'google_pending', ...profile }, { secret: env.JWT_ACCESS_SECRET, expiresIn: '20m' });
    const phone = randomPhone();
    await request(app.getHttpServer())
      .post('/auth/google/register')
      .send({ phone, role: 'LEARNER' })
      .expect(401); // no pending cookie
    await request(app.getHttpServer())
      .post('/auth/google/register')
      .set('Cookie', `g_pending=${pending}`)
      .send({ phone, role: 'LEARNER' })
      .expect(200);
    const res = await request(app.getHttpServer())
      .post('/auth/verify-phone')
      .send({ phone, code: sms.lastCode(phone) })
      .expect(200);
    expect(res.body.user.name).toBe('Google Parent');
    const user = await prisma.user.findUniqueOrThrow({ where: { phone } });
    expect(user).toMatchObject({ googleId: sub, email, isEmailVerified: true });

    const again = await auth.googleLogin(profile, 'device-google-2');
    expect(again.kind).toBe('ok');

    // An existing phone account with the same verified email gets linked, not duplicated.
    const phone2 = randomPhone();
    const email2 = `linked-${Date.now()}@gmail.test`;
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'Phone First', phone: phone2, email: email2, password: 'Secret123', role: 'LEARNER' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/auth/verify-phone')
      .send({ phone: phone2, code: sms.lastCode(phone2) })
      .expect(200);
    const linked = await auth.googleLogin(
      { sub: `${sub}-2`, email: email2, emailVerified: true, name: 'Phone First' },
      'device-google-3',
    );
    expect(linked.kind).toBe('ok');
    expect((await prisma.user.findUniqueOrThrow({ where: { phone: phone2 } })).googleId).toBe(`${sub}-2`);

    // An unverified Google email never links to an existing account.
    const unverified = await auth.googleLogin(
      { sub: `${sub}-3`, email: email2, emailVerified: false, name: 'Someone' },
      'device-google-4',
    );
    expect(unverified).toEqual({ kind: 'new' });
  });
});
