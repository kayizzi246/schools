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

  it('the second number of a school can take it on too', async () => {
    const phone = randomPhone();
    const s = await school('Second', { phone: randomPhone(), otherPhones: [phone] });
    const agent = await signIn(phone);
    const me = await agent.get('/me').expect(200);
    expect(me.body.manage).toEqual([expect.objectContaining({ kind: 'school', id: s.id })]);
  });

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

  // Sign-up, "Is your school here?" (owner, 2026-12-29).
  describe('sign-up: find the school, get a code on its number', () => {
    const http = () => request(app.getHttpServer());
    const numbers = async (kind: string, id: string) =>
      (await http().post('/auth/claim/numbers').send({ kind, id }).expect(200)).body as {
        sms: boolean;
        numbers: { ref: string; hint: string }[];
      };

    it('finds it with a spelling mistake; common words alone do not match every school', async () => {
      const s = await school('Zebulando Primary School', {});
      const hidden = await school('Zebulando Hidden', { status: 'DRAFT' });
      const { body } = await http().get('/auth/claim/find').query({ q: 'zebulanda primary' }).expect(200);
      expect(body[0]).toEqual({
        kind: 'school',
        id: s.id,
        name: s.name,
        slug: s.slug,
        district: expect.any(String),
      });
      expect(body.map((x: { id: string }) => x.id)).not.toContain(hidden.id);
      const none = await http().get('/auth/claim/find').query({ q: 'Qwxyzzy Primary School' }).expect(200);
      expect(none.body).toEqual([]);
      await http().get('/auth/claim/find').query({ q: "%_'" }).expect(200, []);
      // "Claim this school" on its page leads straight to it.
      const one = await http().get('/auth/claim/find').query({ id: s.id }).expect(200);
      expect(one.body).toEqual([body[0]]);
      await http().get('/auth/claim/find').query({ id: hidden.id }).expect(200, []);
      await http().post('/auth/claim/numbers').send({ kind: 'school', id: hidden.id }).expect(404);
    });

    it('"We call you": the super admin gets the name and number, once a day', async () => {
      const s = await school('Callback', {});
      const phone = randomPhone();
      const ask = { kind: 'school', id: s.id, name: 'Grace Nakato', phone };
      await http().post('/auth/claim/call').send(ask).expect(200);
      await http().post('/auth/claim/call').send(ask).expect(200);
      const admin = await prisma.user.findUniqueOrThrow({ where: { phone: '+256700000010' } });
      const got = await prisma.notification.findMany({
        where: { userId: admin.id, type: 'claim_call', title: { contains: phone } },
      });
      expect(got).toHaveLength(1);
      expect(got[0]).toMatchObject({ link: `/dashboard/admin/schools/${s.id}` });
      expect(await prisma.membership.count({ where: { schoolId: s.id } })).toBe(0);
      await http()
        .post('/auth/claim/call')
        .send({ ...ask, name: 'see http://bad.ug' })
        .expect(400);
      await http()
        .post('/auth/claim/call')
        .send({ ...ask, id: 'nope' })
        .expect(404);
    });

    it('shows only the last three digits; the right code opens the dashboard', async () => {
      const [head, bursar] = [randomPhone(), randomPhone()];
      const s = await school('Signup', { phone: head, bursarPhone: bursar, directorPhone: '+256414200411' });
      const list = await numbers('school', s.id);
      expect(list.numbers.map((n) => n.hint)).toEqual([head, bursar].map((p) => `07•• ••• ${p.slice(-3)}`));
      expect(JSON.stringify(list)).not.toContain(bursar.slice(4, 10));

      const agent = request.agent(app.getHttpServer());
      const pick = { kind: 'school', id: s.id, ref: list.numbers[1]!.ref };
      await agent.post('/auth/claim/code').send(pick).expect(200);
      expect(sms.lastCode(head)).toBeFalsy();
      const code = sms.lastCode(bursar)!;
      const wrong = code === '000000' ? '111111' : '000000';
      await agent
        .post('/auth/claim')
        .send({ ...pick, code: wrong, name: 'Grace Test' })
        .expect(400);
      expect(await prisma.user.count({ where: { phone: bursar } })).toBe(0);
      const ok = await agent
        .post('/auth/claim')
        .send({ ...pick, code, name: 'Grace Test' })
        .expect(200);
      expect(ok.body.user).toMatchObject({ role: 'SCHOOL_ADMIN', name: 'Grace Test' });
      await agent.get('/manage/school').expect(200);

      // The next one joins the team; the same person comes in again as they were.
      const enter = async (ref: string, phone: string) => {
        await prisma.otpCode.updateMany({
          where: { phone },
          data: { createdAt: new Date(Date.now() - 6e4) },
        });
        await http()
          .post('/auth/claim/code')
          .send({ ...pick, ref })
          .expect(200);
        return http()
          .post('/auth/claim')
          .send({ ...pick, ref, code: sms.lastCode(phone), name: 'Other Name' })
          .expect(200);
      };
      expect((await enter(list.numbers[0]!.ref, head)).body.user.role).toBe('SCHOOL_STAFF');
      expect((await enter(pick.ref, bursar)).body.user).toMatchObject({
        role: 'SCHOOL_ADMIN',
        name: 'Grace Test',
      });
      expect(await prisma.membership.count({ where: { schoolId: s.id } })).toBe(2);
    });

    it('the reference of one school does not open another, and one number manages one page', async () => {
      const phone = randomPhone();
      const [a, b] = [await school('Ref-A', { phone }), await school('Ref-B', { phone })];
      const [na, nb] = [await numbers('school', a.id), await numbers('school', b.id)];
      await http()
        .post('/auth/claim/code')
        .send({ kind: 'school', id: b.id, ref: na.numbers[0]!.ref })
        .expect(400);
      const enter = async (id: string, ref: string, status: number) => {
        await prisma.otpCode.updateMany({
          where: { phone },
          data: { createdAt: new Date(Date.now() - 6e4) },
        });
        await http().post('/auth/claim/code').send({ kind: 'school', id, ref }).expect(200);
        return http()
          .post('/auth/claim')
          .send({ kind: 'school', id, ref, code: sms.lastCode(phone), name: 'Ann Test' })
          .expect(status);
      };
      await enter(a.id, na.numbers[0]!.ref, 200);
      const no = await enter(b.id, nb.numbers[0]!.ref, 409);
      expect(no.body.message).toContain(a.name);
      expect(no.headers['set-cookie']?.toString() ?? '').not.toContain('access');
      expect(await prisma.membership.count({ where: { schoolId: b.id } })).toBe(0);
    });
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
