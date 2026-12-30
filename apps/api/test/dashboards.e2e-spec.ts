import { INestApplication } from '@nestjs/common';
import { PDFDocument } from 'pdf-lib';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs, randomPhone } from './helpers';

/** Phase 4 flows: verification queue, change requests (live version stays), ownership, e-learning, payouts. */
describe('Dashboards (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;
  const MODERATOR = '+256700000009';
  const SUPER = '+256700000010';

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  async function newAccount(role: 'SCHOOL_ADMIN' | 'INSTITUTION_ADMIN') {
    const phone = randomPhone();
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/auth/register')
      .send({ name: 'New Owner', phone, password: 'Secret123', role })
      .expect(201);
    await agent
      .post('/auth/verify-phone')
      .send({ phone, code: sms.lastCode(phone) })
      .expect(200);
    return { agent, phone };
  }

  const profile = {
    name: 'Hilltop Test Primary School',
    districtSlug: 'wakiso',
    levels: ['PRIMARY'],
    boardingType: 'DAY',
    gender: 'MIXED',
    curricula: ['UNEB'],
    facilities: ['library'],
  };

  it('new school: create → cannot submit incomplete → submit → reject needs a reason → reject → fix → approve → in search', async () => {
    const { agent } = await newAccount('SCHOOL_ADMIN');
    const created = await agent.post('/manage/school').send(profile).expect(201);
    await agent.post('/manage/school').send(profile).expect(409); // one school per account
    await agent.post('/manage/school/submit').expect(400); // no phone / description yet

    await agent
      .patch('/manage/school/profile')
      .send({
        ...profile,
        phone: '0772000111',
        description: 'A friendly day primary school with small classes and a big library.',
        facilities: ['library', 'brass-band', 'not-in-the-list'],
        otherFacilities: ['Chess room', 'chess room', 'BAKERY'],
      })
      .expect(200);
    // The team ticks facilities and adds its own; one that is in the list is ticked there (owner, 2026-12-30).
    const facilities = async () => {
      const p = (await agent.get('/manage/school').expect(200)).body.profile;
      return [[...p.facilities].sort(), p.otherFacilities.map((x: string) => x.toLowerCase())];
    };
    expect(await facilities()).toEqual([['bakery', 'brass-band', 'library'], ['chess room']]);
    // Left out of the request: they stay.
    const { facilities: _, ...rest } = profile;
    await agent
      .patch('/manage/school/profile')
      .send({
        ...rest,
        phone: '0772000111',
        description: 'A friendly day primary school with small classes.',
      })
      .expect(200);
    expect(await facilities()).toEqual([['bakery', 'brass-band', 'library'], ['chess room']]);
    await agent.post('/manage/school/submit').expect(201);

    const mod = await loginAs(app, sms, MODERATOR);
    const queue = await mod.get('/admin/queue?type=schools').expect(200);
    expect(queue.body.items.map((i: { id: string }) => i.id)).toContain(created.body.id);
    await mod
      .post(`/admin/queue/school/${created.body.id}/decision`)
      .send({ decision: 'reject' })
      .expect(400);
    await mod
      .post(`/admin/queue/school/${created.body.id}/decision`)
      .send({ decision: 'reject', reason: 'Upload your registration certificate' })
      .expect(201);
    const me = await agent.get('/manage/school').expect(200);
    expect(me.body.status).toBe('REJECTED');
    expect(me.body.rejectionReason).toContain('registration');
    const note = await prisma.notification.findFirst({
      where: { type: 'listing_rejected' },
      orderBy: { createdAt: 'desc' },
    });
    expect(note?.body).toContain('registration');

    await agent.post('/manage/school/submit').expect(201);
    await mod
      .post(`/admin/queue/school/${created.body.id}/decision`)
      .send({ decision: 'approve' })
      .expect(201);
    const found = await request(app.getHttpServer())
      .get('/search?category=schools&q=Hilltop Test Primary')
      .expect(200);
    expect(found.body.results.map((r: { id: string }) => r.id)).toContain(created.body.id);

    const log = await prisma.auditLog.findMany({
      where: { entityId: created.body.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(log.map((l) => l.action)).toEqual(
      expect.arrayContaining(['create', 'update_profile', 'submit', 'reject', 'verify']),
    );
  });

  it('the school form: type, category and curriculum are translated; private phones stay private', async () => {
    const { agent } = await newAccount('SCHOOL_ADMIN');
    const form = {
      name: 'Access Form Test School',
      type: 'SECONDARY_SCHOOL',
      category: 'GIRLS_BOARDING',
      religion: 'CHRISTIAN',
      curriculum: 'UNEB_OXFORD',
      districtSlug: 'mukono',
      ownership: 'CHURCH_OWNED',
      country: 'UGANDA',
      bursariesNote: 'Half bursaries',
      unebCentre: 'Seeta Centre',
      unebCentreNo: 'U0123',
      unebRanking: '12',
      subjectsOLevel: ['Physics'],
      combType: 'SCIENCES_ONLY',
      combinationsALevel: ['PCM'],
      vocationalStatus: 'NON_VOCATIONAL',
      vocationalSubjects: [],
      address: 'Seeta',
      phone: '0772000222',
      otherPhones: ['0772 000 555', '0772000222'],
      bursarPhone: '0772000333',
      directorPhone: '0772000444',
    };
    await agent
      .post('/manage/school')
      .send({ ...form, category: null })
      .expect(400);
    const { id } = (await agent.post('/manage/school').send(form).expect(201)).body as { id: string };
    const s = await prisma.school.update({
      where: { id },
      data: { status: 'VERIFIED', description: 'Kept from before', planCode: 'STANDARD' },
    });
    expect(s).toMatchObject({
      levels: ['O_LEVEL', 'A_LEVEL'],
      gender: 'GIRLS',
      boardingType: 'BOARDING',
      curricula: ['UNEB', 'OXFORD'],
      religion: 'CHRISTIAN',
      ownership: 'CHURCH_OWNED',
    });
    expect(s.schoolNo).toBeGreaterThan(20000);

    // What the dashboard gets can be sent back as it is; fields the form no longer asks are not emptied.
    const mine = (await agent.get('/manage/school').expect(200)).body;
    expect(mine.profile).toMatchObject({
      ...form,
      phone: '+256772000222',
      otherPhones: ['+256772000555'],
      bursarPhone: '+256772000333',
      directorPhone: '+256772000444',
    });
    await agent.patch('/manage/school/profile').send(mine.profile).expect(200);
    await agent
      .patch('/manage/school/profile')
      .send({ ...mine.profile, otherPhones: ['12'] })
      .expect(400);
    const again = await prisma.school.findUniqueOrThrow({ where: { id } });
    expect(again).toMatchObject({ description: 'Kept from before', levels: ['O_LEVEL', 'A_LEVEL'] });

    const page = JSON.stringify((await agent.get(`/schools/${s.slug}`).expect(200)).body);
    expect(page).toContain('Half bursaries');
    expect(page).not.toMatch(/772000333|772000444|bursarPhone|directorPhone/);
    const found = await request(app.getHttpServer())
      .get('/search?category=schools&schoolType=SECONDARY_SCHOOL&ownership=CHURCH_OWNED&religion=CHRISTIAN')
      .expect(200);
    expect(found.body.results.map((r: { id: string }) => r.id)).toEqual([id]);
    await prisma.school.delete({ where: { id } });
  });

  it('the institute form: type group follows the list, courses of weeks, private phones, filters', async () => {
    const { agent } = await newAccount('INSTITUTION_ADMIN');
    const form = {
      name: 'Access Form Test Institute',
      type: 'UNIVERSITY',
      instituteType: 'NURSING_MIDWIFERY',
      category: 'DIPLOMA_AWARDING',
      ownership: 'CHURCH_OWNED',
      country: 'UGANDA',
      academicUnits: ['Nursing'],
      awards: ['Diplomas', 'Certificates'],
      districtSlug: 'mukono',
      phone: '0772000555',
      registrarPhone: '0772000666',
      vcPhone: '0772000777',
      deanPhone: '0772000888',
    };
    const { id } = (await agent.post('/manage/institution').send(form).expect(201)).body as { id: string };
    const course = {
      name: 'First Aid Course',
      category: 'MEDICAL',
      award: 'CERTIFICATE_AWARD',
      duration: 'WEEKS_2',
      keySubjects: 'Biology',
      remarks: 'Bring a uniform',
      awardLevel: 'CERTIFICATE',
      durationMonths: 1,
      studyModes: ['HOLIDAY', 'ON_SITE'],
      intakes: ['JAN'],
      tuitionPerSemesterUGX: 200000,
    };
    await agent.post('/manage/institution/programmes').send(course).expect(201);
    await agent
      .post('/manage/institution/programmes')
      .send({ ...course, name: 'Another', category: 'NOT_ON_THE_LIST' })
      .expect(400);
    const i = await prisma.institution.update({ where: { id }, data: { status: 'VERIFIED' } });
    expect(i.type).toBe('COLLEGE');

    const mine = (await agent.get('/manage/institution').expect(200)).body;
    expect(mine.profile).toMatchObject({
      ...form,
      type: 'COLLEGE',
      phone: '+256772000555',
      registrarPhone: '+256772000666',
      vcPhone: '+256772000777',
      deanPhone: '+256772000888',
    });
    expect(mine.programmes[0]).toMatchObject(course);
    await agent.patch('/manage/institution/profile').send(mine.profile).expect(200);

    const page = JSON.stringify((await agent.get(`/institutions/${i.slug}`).expect(200)).body);
    expect(page).toContain('NURSING_MIDWIFERY');
    expect(page).not.toMatch(/77200066|77200077|77200088|registrarPhone|vcPhone|deanPhone/);
    for (const q of [
      'instituteType=NURSING_MIDWIFERY&awarding=DIPLOMA_AWARDING&ownership=CHURCH_OWNED',
      'courseCategory=MEDICAL&mode=HOLIDAY',
    ]) {
      const found = await request(app.getHttpServer())
        .get(`/search?category=institutions&view=institutions&${q}`)
        .expect(200);
      expect(found.body.results.map((r: { id: string }) => r.id)).toEqual([id]);
    }
    await prisma.institution.delete({ where: { id } });
  });

  it('fees on a live school go to review; the public keeps the old fees until approved', async () => {
    const owner = await loginAs(app, sms, '+256700000003'); // Lakeview Nursery School (verified)
    const mine = await owner.get('/manage/school').expect(200);
    const school = await prisma.school.findUniqueOrThrow({ where: { id: mine.body.id } });
    expect(school.status).toBe('VERIFIED');
    const oldMin = school.minFeeUGX;
    const year = mine.body.feesYear ?? 2027;

    const put = await owner
      .put('/manage/school/fees')
      .send({
        year,
        fees: [{ classLabel: 'Baby Class', boardingType: 'DAY', tuitionUGX: 123_000, requirementsUGX: '' }],
      })
      .expect(200);
    expect(put.body).toEqual({ applied: false, pending: true });
    expect((await prisma.school.findUniqueOrThrow({ where: { id: school.id } })).minFeeUGX).toBe(oldMin); // live version unchanged

    const mod = await loginAs(app, sms, MODERATOR);
    const queue = await mod.get('/admin/queue?type=changes').expect(200);
    const item = queue.body.items.find(
      (i: { title: string; kind: string }) => i.kind === 'change' && i.title === school.name,
    );
    expect(item).toBeDefined();
    const detail = await mod.get(`/admin/queue/change/${item.id}`).expect(200);
    expect(detail.body.item.after.fees[0].tuitionUGX).toBe(123_000);
    expect(Array.isArray(detail.body.item.before.fees)).toBe(true);

    await mod.post(`/admin/queue/change/${item.id}/decision`).send({ decision: 'approve' }).expect(201);
    const after = await prisma.school.findUniqueOrThrow({ where: { id: school.id } });
    expect(after.minFeeUGX).toBe(123_000);
    expect(after.hasPendingChanges).toBe(false);
  });

  it('ownership and roles are enforced', async () => {
    const schoolStaff = await loginAs(app, sms, '+256700000004');
    await schoolStaff.get('/manage/institution').expect(403);
    await schoolStaff.post('/manage/school/staff').send({ name: 'X Y', phone: randomPhone() }).expect(403); // owner only
    const inst = await loginAs(app, sms, '+256700000005');
    await inst.get('/manage/school').expect(403);
    const mod = await loginAs(app, sms, MODERATOR);
    await mod.patch('/admin/settings').send({ commissionRatePct: 50 }).expect(403);
    await mod.get('/admin/users').expect(403);
    const parent = await loginAs(app, sms, '+256700000001');
    await parent.get('/admin/queue').expect(403);
    await parent.get('/provider/overview').expect(403);
    const sup = await loginAs(app, sms, SUPER);
    await sup.patch('/admin/settings').send({ featuredPerPage: 5 }).expect(400); // never more than 3
  });

  it('institution: new programme on a live institution waits for approval; CSV import reports bad rows', async () => {
    const owner = await loginAs(app, sms, '+256700000005');
    const prog = {
      name: 'Diploma in Test Engineering',
      awardLevel: 'DIPLOMA',
      durationMonths: 24,
      studyModes: ['DAY'],
      intakes: ['AUG'],
      tuitionPerSemesterUGX: 950_000,
      facultyName: 'Faculty of Engineering',
      facultyField: 'engineering',
    };
    const created = await owner.post('/manage/institution/programmes').send(prog).expect(201);
    expect(created.body.status).toBe('PENDING');
    await request(app.getHttpServer()).get(`/programmes/${created.body.slug}`).expect(404);

    const csv = [
      'name,award,duration_months,study_modes,intakes,tuition_per_semester_ugx,faculty,field',
      'Certificate in Test Plumbing,CERTIFICATE,12,DAY|EVENING,JAN|AUG,"650,000",Faculty of Engineering,engineering',
      'Bad Row,MASTERS,12,DAY,JAN,100000,,',
    ].join('\n');
    const dry = await owner
      .post('/manage/institution/programmes/import')
      .send({ csv, dryRun: true })
      .expect(201);
    expect(dry.body.valid).toBe(1);
    expect(dry.body.errors).toHaveLength(1);
    expect(dry.body.errors[0].line).toBe(3);

    const mod = await loginAs(app, sms, MODERATOR);
    const change = await prisma.changeRequest.findFirstOrThrow({
      where: { entityId: created.body.id, section: 'programme_new' },
    });
    await mod.post(`/admin/queue/change/${change.id}/decision`).send({ decision: 'approve' }).expect(201);
    // Published: visitors need a parent / student pass (402); staff see it.
    await request(app.getHttpServer()).get(`/programmes/${created.body.slug}`).expect(402);
    await mod.get(`/programmes/${created.body.slug}`).expect(200);
  });

  it('e-learning: only the super admin uploads; published at once; edits apply at once', async () => {
    // Teachers / publishers no longer sell (owner, 2026-12-18).
    const teacher = await loginAs(app, sms, '+256700000007');
    const body = {
      title: 'S3 Biology Test Notes',
      type: 'NOTES',
      level: 'O_LEVEL',
      subjectSlug: 'biology',
      curriculum: 'UNEB',
      description: 'Cell biology and nutrition notes for S3 learners, with diagrams.',
      priceUGX: 5000,
    };
    await teacher.post('/provider/materials').send(body).expect(403);
    await teacher.get('/provider/overview').expect(403);
    const mod = await loginAs(app, sms, MODERATOR);
    await mod.post('/provider/materials').send(body).expect(403);

    const sup = await loginAs(app, sms, SUPER);
    const m = await sup.post('/provider/materials').send(body).expect(201);
    await sup.post(`/provider/materials/${m.body.id}/submit`).expect(400); // no file yet

    const pdf = await PDFDocument.create();
    for (let i = 0; i < 5; i++)
      pdf.addPage([300, 400]).drawText(`Page ${i + 1}`, { x: 40, y: 300, size: 18 });
    const bytes = Buffer.from(await pdf.save());
    const up = await sup
      .post(`/provider/materials/${m.body.id}/uploads`)
      .send({
        kind: 'materialFile',
        contentType: 'application/pdf',
        size: bytes.length,
        filename: 'notes.pdf',
      })
      .expect(201);
    const put = await fetch(up.body.url, {
      method: 'PUT',
      body: bytes,
      headers: { 'Content-Type': 'application/pdf' },
    });
    expect(put.ok).toBe(true);
    await sup
      .post(`/provider/materials/${m.body.id}/attach`)
      .send({ kind: 'materialFile', key: up.body.key })
      .expect(201);
    await sup
      .post(`/provider/materials/${m.body.id}/attach`)
      .send({ kind: 'materialFile', key: 'materials/other/files/x.pdf' })
      .expect(400);

    const withPreview = await prisma.material.findUniqueOrThrow({
      where: { id: m.body.id },
      include: { provider: { include: { user: { select: { role: true } } } } },
    });
    expect(withPreview.previewKey).toBeTruthy();
    expect(withPreview.pages).toBe(5);
    expect(withPreview.provider.user.role).toBe('SUPER_ADMIN'); // the shared platform seller

    const sub = await sup.post(`/provider/materials/${m.body.id}/submit`).expect(201);
    expect(sub.body.status).toBe('PUBLISHED');
    const pub = await request(app.getHttpServer()).get(`/materials/${withPreview.slug}`).expect(200);
    expect(pub.body.previewUrl).toContain('preview');
    expect(pub.body.provider.displayName).toBe('SchoolsPortal UG');

    // A price change on a live material applies at once (no review for the super admin).
    await sup
      .put(`/provider/materials/${m.body.id}`)
      .send({ ...body, priceUGX: 9000 })
      .expect(200);
    expect((await prisma.material.findUniqueOrThrow({ where: { id: m.body.id } })).priceUGX).toBe(9000);

    const overview = await sup.get('/provider/overview').expect(200);
    expect(overview.body.materials.some((x: { id: string }) => x.id === m.body.id)).toBe(true);
  });

  it('payouts left from before: sellers cannot ask any more; admin approve → paid with reference; reject refunds', async () => {
    const teacher = await loginAs(app, sms, '+256700000007');
    const p = await prisma.providerProfile.update({
      where: { userId: (await prisma.user.findUniqueOrThrow({ where: { phone: '+256700000007' } })).id },
      data: { balanceUGX: 80_000 },
    });
    const res = await teacher.post('/provider/payouts').send({ amountUGX: 60_000 });
    expect([403, 404]).toContain(res.status);
    const ask = (amountUGX: number) =>
      prisma.payout.create({
        data: {
          providerId: p.id,
          amountUGX,
          method: 'MTN_MOMO',
          number: '+256772000777',
          accountName: 'Daniel Kato',
        },
      });

    const r = await ask(120_000);
    const sup = await loginAs(app, sms, SUPER);
    await sup.post(`/admin/payouts/${r.id}/paid`).send({ reference: 'MP123' }).expect(400); // must approve first
    await sup.post(`/admin/payouts/${r.id}/approve`).send({}).expect(201);
    await sup.post(`/admin/payouts/${r.id}/paid`).send({}).expect(400); // reference required
    const paid = await sup
      .post(`/admin/payouts/${r.id}/paid`)
      .send({ reference: 'MP240101.1234.A12345' })
      .expect(201);
    expect(paid.body.status).toBe('PAID');

    const r2 = await ask(60_000);
    await sup
      .post(`/admin/payouts/${r2.id}/reject`)
      .send({ reason: 'Number does not match the account name' })
      .expect(201);
    expect((await prisma.providerProfile.findUniqueOrThrow({ where: { id: p.id } })).balanceUGX).toBe(
      140_000,
    );
  });

  it('reports export CSV and PDF; audit log and search analytics load', async () => {
    const sup = await loginAs(app, sms, SUPER);
    const csv = await sup.get('/admin/reports/enquiries?format=csv').expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text.split('\r\n')[0]).toContain('Date,To,About,Status');
    const pdf = await sup
      .get('/admin/reports/payouts?format=pdf')
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    const audit = await sup.get('/admin/audit?entity=Payout').expect(200);
    expect(audit.body.items.length).toBeGreaterThan(0);
    const analytics = await sup.get('/admin/search-analytics?days=30').expect(200);
    expect(analytics.body.totals.searches).toBeGreaterThanOrEqual(0);
  });
});
