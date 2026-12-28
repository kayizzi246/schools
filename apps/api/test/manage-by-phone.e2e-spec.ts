import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, randomPhone } from './helpers';

/** "Manage my school" (owner, 2026-12-28): the number of the person logged in is on a school the admin added. */
describe('Manage by phone (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;
  let districtId: string;
  const tag = Date.now().toString(36);

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
    districtId = (await prisma.district.findFirstOrThrow({ select: { id: true } })).id;
  });
  afterAll(async () => {
    await prisma.school.deleteMany({ where: { name: { contains: tag } } });
    await prisma.institution.deleteMany({ where: { name: { contains: tag } } });
    await app.close();
  });

  const school = (name: string, data: object) =>
    prisma.school.create({
      data: {
        name: `${name} ${tag}`,
        slug: `${name}-${tag}`.toLowerCase(),
        districtId,
        boardingType: 'DAY',
        status: 'VERIFIED',
        ...data,
      },
    });
  async function signIn(phone: string) {
    const agent = request.agent(app.getHttpServer());
    await agent.post('/access/phone').send({ phone }).expect(200);
    await agent
      .post('/access/phone/verify')
      .send({ phone, code: sms.lastCode(phone) })
      .expect(200);
    return agent;
  }

  it('the bursar takes on a school nobody manages, with a new SMS code, and becomes its owner', async () => {
    const phone = randomPhone();
    const s = await school('Claim', { phone: randomPhone(), bursarPhone: phone });
    const agent = await signIn(phone);
    const me = await agent.get('/me').expect(200);
    expect(me.body.manage).toEqual([
      expect.objectContaining({ kind: 'school', id: s.id, name: s.name, slug: s.slug }),
    ]);
    // Which number matched, and the numbers themselves, are not told.
    expect(JSON.stringify(me.body.manage)).not.toContain('+256');

    // The number is on the page, so being logged in (with a password, days later) is not enough.
    await prisma.otpCode.updateMany({
      where: { phone },
      data: { provenAt: new Date(Date.now() - 864e5), createdAt: new Date(Date.now() - 864e5) },
    });
    await agent.post('/me/manage').send({ kind: 'school', id: s.id }).expect(403);
    await agent.post('/me/manage/code').expect(200);
    const code = sms.lastCode(phone)!;
    const wrong = code === '000000' ? '111111' : '000000';
    await agent.post('/me/manage').send({ kind: 'school', id: s.id, code: wrong }).expect(400);
    expect(await prisma.membership.count({ where: { schoolId: s.id } })).toBe(0);
    const ok = await agent.post('/me/manage').send({ kind: 'school', id: s.id, code }).expect(200);
    expect(ok.body.user.role).toBe('SCHOOL_ADMIN');

    // The new session opens the dashboard at once, and there is nothing more to take on.
    expect((await agent.get('/manage/school').expect(200)).body.name ?? s.name).toBeTruthy();
    expect((await agent.get('/me').expect(200)).body.manage).toEqual([]);
  });

  it('the next person of the same school joins its team', async () => {
    const [head, director] = [randomPhone(), randomPhone()];
    const s = await school('Team', { phone: head, directorPhone: director });
    const roles: string[] = [];
    for (const phone of [head, director]) {
      // They typed in a code a moment ago, to log in: one tap is enough.
      const agent = await signIn(phone);
      const r = await agent.post('/me/manage').send({ kind: 'school', id: s.id }).expect(200);
      roles.push(r.body.user.role);
    }
    expect(roles).toEqual(['SCHOOL_ADMIN', 'SCHOOL_STAFF']);
    const team = await prisma.membership.findMany({
      where: { schoolId: s.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(team.map((m) => m.role)).toEqual(['OWNER', 'STAFF']);
  });

  it('works for an institution, and nobody gets a listing without their number', async () => {
    const phone = randomPhone();
    const i = await prisma.institution.create({
      data: {
        name: `Institute ${tag}`,
        slug: `institute-${tag}`,
        type: 'COLLEGE',
        districtId,
        status: 'VERIFIED',
        registrarPhone: phone,
      },
    });
    const other = await signIn(randomPhone());
    expect((await other.get('/me').expect(200)).body.manage).toEqual([]);
    await other.post('/me/manage/code').expect(404);
    await other.post('/me/manage').send({ kind: 'institution', id: i.id, code: '123456' }).expect(400);

    const agent = await signIn(phone);
    await agent.post('/me/manage/code').expect(200);
    const r = await agent
      .post('/me/manage')
      .send({ kind: 'institution', id: i.id, code: sms.lastCode(phone) })
      .expect(200);
    expect(r.body.user.role).toBe('INSTITUTION_ADMIN');
  });

  it('a number confirmed without a code gets nothing; one on two schools picks', async () => {
    const phone = randomPhone();
    const a = await school('Two-A', { phone });
    const b = await school('Two-B', { phone });
    const agent = await signIn(phone);
    await prisma.user.update({ where: { phone }, data: { isPhoneVerified: false } });
    expect((await agent.get('/me').expect(200)).body.manage).toEqual([]);
    await prisma.user.update({ where: { phone }, data: { isPhoneVerified: true } });
    const list = (await agent.get('/me').expect(200)).body.manage as { id: string }[];
    expect(list.map((l) => l.id).sort()).toEqual([a.id, b.id].sort());
  });
});
