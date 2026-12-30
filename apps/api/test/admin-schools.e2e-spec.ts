import { INestApplication } from '@nestjs/common';
import ExcelJS from 'exceljs';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs } from './helpers';

/** The super admin adds schools by form and from an uploaded table; they are live at once (owner, 2026-12-18). */
describe('Admin adds schools (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;
  const tag = Date.now().toString(36);

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
  });
  afterAll(async () => {
    await prisma.school.deleteMany({ where: { name: { contains: tag } } });
    await app.close();
  });

  it('adds one school from the form: VERIFIED, with fees, once only; moderators may not', async () => {
    const district = await prisma.district.findFirstOrThrow({ select: { slug: true } });
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    const body = {
      name: `Form Added Primary ${tag}`,
      districtSlug: district.slug,
      levels: ['PRIMARY'],
      boardingType: 'DAY',
      gender: 'MIXED',
      curricula: ['UNEB'],
      phone: '0772 123456',
      fees: [{ classLabel: 'P1–P7', boardingType: 'DAY', tuitionUGX: 420000 }],
      feeYear: 2026,
    };
    await moderator.post('/admin/schools').send(body).expect(403);
    await admin
      .post('/admin/schools')
      .send({ ...body, levels: [] })
      .expect(400);
    const r = await admin.post('/admin/schools').send(body).expect(201);
    const s = await prisma.school.findUniqueOrThrow({ where: { id: r.body.id } });
    expect(s).toMatchObject({ status: 'VERIFIED', minFeeUGX: 420000, phone: '+256772123456' });
    expect(s.verifiedAt).not.toBeNull();
    await admin.post('/admin/schools').send(body).expect(409);
  });

  it('lists every school with what is missing, for the super admin only', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    await moderator.get('/admin/schools').expect(403);
    const { body } = await admin.get('/admin/schools').query({ q: tag }).expect(200);
    expect(body.total).toBe(1);
    expect(body.items[0]).toMatchObject({ status: 'VERIFIED', minFeeUGX: 420000, photos: 0, team: 0 });
    expect(body.counts.all).toBeGreaterThan(1);
    const total = async (query: object) =>
      (await admin.get('/admin/schools').query({ q: tag, ...query })).body.total as number;
    expect(await total({ missing: 'photos' })).toBe(1);
    expect(await total({ missing: 'fees' })).toBe(0);
    expect(await total({ status: 'DRAFT' })).toBe(0);
    const no = body.items[0].schoolNo as number;
    const byNo = await admin
      .get('/admin/schools')
      .query({ q: String(no) })
      .expect(200);
    expect(byNo.body.items.map((s: { schoolNo: number }) => s.schoolNo)).toContain(no);
    // Nonsense in the address never breaks the page.
    await admin.get('/admin/schools').query({ page: 'x', sort: 'y', missing: 'z' }).expect(200);
  });

  it('edits any school like its own team, live at once; nobody else can', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    const owner = await loginAs(app, sms, '+256700000003');
    const { id } = await prisma.school.findFirstOrThrow({ where: { name: { contains: tag } } });
    const fees = {
      year: 2026,
      fees: [{ classLabel: 'P1', boardingType: 'DAY', tuitionUGX: 510000 }],
    };
    const r = await admin.put('/manage/school/fees').query({ id }).send(fees).expect(200);
    expect(r.body).toMatchObject({ applied: true, pending: false });
    const s = await prisma.school.findUniqueOrThrow({ where: { id }, include: { fees: true } });
    expect(s).toMatchObject({ status: 'VERIFIED', minFeeUGX: 510000, hasPendingChanges: false });
    expect(s.fees).toHaveLength(1);

    for (const path of [
      '/manage/school',
      '/manage/school/overview',
      '/manage/school/bursaries',
      '/enquiries/inbox/school',
      '/applications/school',
    ])
      await admin.get(path).query({ id }).expect(200);
    await admin.get('/subscriptions/mine').query({ kind: 'school', id }).expect(200);

    // A school that asks for another one gets its own; a moderator cannot touch the team or the payments.
    const own = await owner.get('/manage/school').query({ id }).expect(200);
    expect(own.body.id).not.toBe(id);
    const person = { name: 'Not Allowed', phone: '0772 999111' };
    expect((await moderator.post('/manage/school/staff').query({ id }).send(person)).status).toBeGreaterThan(
      399,
    );
    await moderator.get('/subscriptions/mine').query({ kind: 'school', id }).expect(403);
    expect(await prisma.membership.count({ where: { schoolId: id } })).toBe(0);
  });

  it('puts everything on a school without a plan, and parents see it; the team keeps its plan', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    const { id, slug, planCode } = await prisma.school.findFirstOrThrow({
      where: { name: { contains: tag } },
    });
    expect(planCode).toBe('FREE');
    const page = async () => (await admin.get(`/schools/${slug}`).expect(200)).body;
    expect(await page()).toMatchObject({
      subjectsOLevel: [],
      canChat: false,
      videoUrl: null,
      canApply: false,
    });

    const mine = (await admin.get('/manage/school').query({ id }).expect(200)).body;
    expect(mine).toMatchObject({ planCode: 'FREE', editPlan: 'FEATURED', photoLimit: 20 });
    const facility = await prisma.facility.findFirstOrThrow();
    await admin
      .patch('/manage/school/profile')
      .query({ id })
      .send({
        ...mine.profile,
        subjectsOLevel: ['Mathematics'],
        whatsapp: '0772 123456',
        lat: 0.33,
        lng: 32.58,
        facilities: [facility.slug],
        otherFacilities: ['Zebra crossing'],
      })
      .expect(200);
    const url = 'https://youtu.be/abcdefghijk';
    await moderator.put('/manage/school/video').query({ id }).send({ url }).expect(403);
    await admin.put('/manage/school/video').query({ id }).send({ url }).expect(200);
    await admin
      .put('/manage/school/results')
      .query({ id })
      .send({ items: [{ exam: 'PLE', year: 2025, candidates: 40, firstGrades: 20 }] })
      .expect(200);
    await moderator.put('/applications/school/open').query({ id }).send({ on: true }).expect(403);
    await admin.put('/applications/school/open').query({ id }).send({ on: true }).expect(200);
    const flier = { kind: 'brochure', contentType: 'application/pdf', size: 1000, filename: 'a.pdf' };
    await moderator.post('/manage/school/uploads').query({ id }).send(flier).expect(403);
    await admin.post('/manage/school/uploads').query({ id }).send(flier).expect(201);

    const shown = await page();
    expect(shown).toMatchObject({
      subjectsOLevel: ['Mathematics'],
      whatsapp: '+256772123456',
      lat: 0.33,
      videoUrl: url,
      canApply: true,
      isFeatured: false,
      facilities: [
        { slug: facility.slug, name: facility.name },
        { slug: 'own-zebra-crossing', name: 'Zebra crossing' },
      ],
    });
    expect(shown.results).toHaveLength(1);

    // Taken away again: closed again. The plan itself never changed.
    await admin.put('/manage/school/video').query({ id }).send({ url: null }).expect(200);
    await admin.put('/applications/school/open').query({ id }).send({ on: false }).expect(200);
    expect(await page()).toMatchObject({ videoUrl: null, canApply: false });
    const s = await prisma.school.findUniqueOrThrow({ where: { id } });
    expect(s.planCode).toBe('FREE');
    expect(s.freeFeatures.sort()).toEqual(['chat', 'map', 'results', 'subjects']);
  });

  it('a school from the old site has no "Verified" badge until somebody of the school claims it', async () => {
    const district = await prisma.district.findFirstOrThrow({ where: { slug: 'kampala' } });
    const s = await prisma.school.create({
      data: {
        name: `Unclaimed ${tag} School`,
        slug: `unclaimed-${Date.now()}`,
        districtId: district.id,
        levels: ['PRIMARY'],
        boardingType: 'DAY',
        curricula: ['UNEB'],
        status: 'VERIFIED',
        verifiedAt: new Date(),
        needsClaim: true,
      },
    });
    const http = request(app.getHttpServer());
    const badges = async (n: number) => {
      const page = (await http.get(`/schools/${s.slug}`).expect(200)).body;
      // Another address each time: answers of the search are kept for a moment.
      const list = (
        await http.get('/search').query({ category: 'schools', q: s.name, radiusKm: n }).expect(200)
      ).body;
      const row = list.results.find((x: { id: string }) => x.id === s.id);
      return [page.verified, page.badge, row.verified];
    };
    expect(await badges(5)).toEqual([true, false, false]); // live and found, only without the badge
    const anyone = await prisma.user.findFirstOrThrow({ where: { role: 'LEARNER' } });
    await prisma.membership.create({ data: { userId: anyone.id, schoolId: s.id, role: 'OWNER' } });
    expect(await badges(10)).toEqual([true, true, true]);
    await prisma.school.delete({ where: { id: s.id } });
  });

  it('keeps A-Level Arts and Sciences apart, sorted by the letters until somebody chooses', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const { id, slug } = await prisma.school.findFirstOrThrow({ where: { name: { contains: tag } } });
    const { profile } = (await admin.get('/manage/school').query({ id }).expect(200)).body;
    const save = async (arts?: string[]) => {
      await admin
        .patch('/manage/school/profile')
        .query({ id })
        .send({ ...profile, combinationsALevel: ['PCM', 'HEG', 'XYZ'], combinationsArts: arts })
        .expect(200);
      return (await admin.get(`/schools/${slug}`).expect(200)).body.combinationsArts as string[];
    };
    expect(await save()).toEqual(['HEG', 'XYZ']);
    // What was put in a box stays there; a name that is not a combination of the school is left out.
    expect(await save(['HEG', 'GONE'])).toEqual(['HEG']);
  });

  it('edits a university like its own team: live at once, courses too; suspended pages as well', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    await moderator.get('/admin/institutions').expect(403);
    const district = await prisma.district.findFirstOrThrow({ select: { slug: true } });
    const name = `Institute ${tag}`;
    const made = await admin
      .post('/admin/institutions')
      .send({ name, districtSlug: district.slug, type: 'COLLEGE' })
      .expect(201);
    const id = made.body.id as string;
    try {
      const { body } = await admin.get('/admin/institutions').query({ q: name }).expect(200);
      expect(body.items).toMatchObject([{ id, name, programmes: 0 }]);
      const mine = (await admin.get('/manage/institution').query({ id }).expect(200)).body;
      expect(mine).toMatchObject({ planCode: 'FREE', editPlan: 'FEATURED', photoLimit: 40 });
      const course = {
        name: 'Diploma in Testing',
        awardLevel: 'DIPLOMA',
        durationMonths: 24,
        studyModes: ['DAY'],
        intakes: ['AUG'],
        tuitionPerSemesterUGX: 900000,
      };
      const p = await admin.post('/manage/institution/programmes').query({ id }).send(course).expect(201);
      expect(p.body.status).toBe('PUBLISHED');
      // One that waits for review goes live when the super admin saves it.
      await prisma.programme.update({ where: { id: p.body.id }, data: { status: 'PENDING' } });
      await admin
        .put(`/manage/institution/programmes/${p.body.id}`)
        .query({ id })
        .send({ ...course, durationMonths: 36 })
        .expect(200);
      expect(await prisma.programme.findUniqueOrThrow({ where: { id: p.body.id } })).toMatchObject({
        status: 'PUBLISHED',
        durationMonths: 36,
      });
      for (const path of [
        '/manage/institution/overview',
        '/enquiries/inbox/institution',
        '/manage/institution/bursaries',
      ])
        await admin.get(path).query({ id }).expect(200);
      await admin.get('/subscriptions/mine').query({ kind: 'institution', id }).expect(200);
      await prisma.institution.update({ where: { id }, data: { status: 'SUSPENDED' } });
      const profile = { ...mine.profile, address: 'Plot 1' };
      await admin.patch('/manage/institution/profile').query({ id }).send(profile).expect(200);
    } finally {
      await prisma.institution.delete({ where: { id } });
    }
  });

  it('gives an Excel template that can be filled in and uploaded; empty it says so', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    await moderator.get('/admin/schools/upload/template').expect(403);
    const res = await admin
      .get('/admin/schools/upload/template')
      .buffer(true)
      .parse((r, done) => {
        const parts: Buffer[] = [];
        r.on('data', (c: Buffer) => parts.push(c));
        r.on('end', () => done(null, Buffer.concat(parts)));
      })
      .expect(200);
    expect(res.headers['content-disposition']).toContain('schools-template.xlsx');
    const upload = (file: Buffer) =>
      admin.post('/admin/schools/upload/preview').attach('file', file, 'schools-template.xlsx');
    const empty = await upload(res.body as Buffer).expect(400);
    expect(empty.body.message).toMatch(/no schools in this file yet/);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.body as ArrayBuffer);
    const district = wb.getWorksheet('Lists')!.getCell('A2').value as string;
    wb.getWorksheet('Schools')!.getRow(2).values = [`Template Primary ${tag}`, district, 'Primary School'];
    const filled = await upload(Buffer.from(await wb.xlsx.writeBuffer())).expect(201);
    expect(filled.body).toMatchObject({ total: 1, ready: 1 });
  });

  it('reads an Excel table, previews it, then adds only the ready rows', async () => {
    const district = await prisma.district.findFirstOrThrow({ select: { name: true } });
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Schools');
    ws.addRow(['No.', 'School name', 'District', 'Level', 'Day / Boarding', 'Fees (UGX)', 'Tel']);
    ws.addRow([
      1,
      `Upload One Primary ${tag}`,
      district.name,
      'Nursery & Primary',
      'Day',
      '350,000',
      '0701222333',
    ]);
    ws.addRow([2, `Upload Two College ${tag}`, district.name, 'O-Level, A-Level', 'Boarding', '1.1m', '']);
    ws.addRow([3, `Nowhere School ${tag}`, 'Atlantis', 'Primary', 'Day', '', '']);
    ws.addRow([4, `Upload One Primary ${tag}`, district.name, 'Primary', 'Day', '', '']);
    const file = Buffer.from(await wb.xlsx.writeBuffer());
    const admin = await loginAs(app, sms, '+256700000010');

    const pre = await admin
      .post('/admin/schools/upload/preview')
      .attach('file', file, 'schools.xlsx')
      .expect(201);
    expect(pre.body).toMatchObject({ total: 4, ready: 2 });
    expect(pre.body.rows[2].errors).toEqual(['District “Atlantis” not found']);
    expect(pre.body.rows[3]).toMatchObject({ duplicate: true, ready: false });
    expect(
      await prisma.school.count({
        where: { name: { contains: `Upload` }, AND: { name: { contains: tag } } },
      }),
    ).toBe(0);

    const done = await admin.post('/admin/schools/upload').attach('file', file, 'schools.xlsx').expect(201);
    expect(done.body.added).toBe(2);
    expect(done.body.skipped).toHaveLength(2);
    const two = await prisma.school.findFirstOrThrow({ where: { name: `Upload Two College ${tag}` } });
    expect(two).toMatchObject({ status: 'VERIFIED', boardingType: 'BOARDING', minFeeUGX: 1100000 });
    expect(two.levels).toEqual(['O_LEVEL', 'A_LEVEL']);

    // The same file again adds nothing.
    const again = await admin.post('/admin/schools/upload').attach('file', file, 'schools.xlsx').expect(201);
    expect(again.body.added).toBe(0);
    await admin
      .post('/admin/schools/upload/preview')
      .attach('file', Buffer.from('hello'), 'notes.txt')
      .expect(400);
  });

  it('pauses a page and puts it back as it was, for the super admin only', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    const district = await prisma.district.findFirstOrThrow();
    const base = { name: `Pause ${tag}`, districtId: district.id };
    const school = await prisma.school.create({
      data: {
        ...base,
        slug: `pause-${Date.now()}`,
        levels: ['PRIMARY'],
        boardingType: 'DAY',
        curricula: ['UNEB'],
        status: 'VERIFIED',
      },
    });
    const inst = await prisma.institution.create({
      data: { ...base, slug: `pause-i-${Date.now()}`, type: 'COLLEGE', status: 'DRAFT' },
    });
    const http = request(app.getHttpServer());
    try {
      const pause = (on: boolean) => admin.post(`/admin/schools/${school.id}/pause`).send({ on }).expect(200);
      await moderator.post(`/admin/schools/${school.id}/pause`).send({ on: true }).expect(403);
      await http.get(`/schools/${school.slug}`).expect(200);
      await pause(true);
      await pause(true); // a second tap changes nothing
      await http.get(`/schools/${school.slug}`).expect(404);
      await pause(false);
      await http.get(`/schools/${school.slug}`).expect(200);

      // A draft does not go live by pausing and resuming it.
      const status = async () =>
        (await prisma.institution.findUniqueOrThrow({ where: { id: inst.id } })).status;
      await admin.post(`/admin/institutions/${inst.id}/pause`).send({ on: true }).expect(200);
      expect(await status()).toBe('SUSPENDED');
      await admin.post(`/admin/institutions/${inst.id}/pause`).send({ on: false }).expect(200);
      expect(await status()).toBe('DRAFT');
    } finally {
      await prisma.school.delete({ where: { id: school.id } });
      await prisma.institution.delete({ where: { id: inst.id } });
    }
  });

  it('deletes a school for good, for the super admin only; paid orders stay, an open payment stops it', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    const owner = await loginAs(app, sms, '+256700000003');
    const { id, slug } = await prisma.school.findFirstOrThrow({
      where: { name: `Form Added Primary ${tag}` },
    });
    await moderator.delete(`/admin/schools/${id}`).expect(403);
    await owner.delete(`/admin/schools/${id}`).expect(403);

    const user = await prisma.user.findUniqueOrThrow({ where: { phone: '+256700000003' } });
    const plan = await prisma.plan.findUniqueOrThrow({ where: { code: 'STANDARD' } });
    const sub = await prisma.subscription.create({
      data: { planId: plan.id, schoolId: id, priceUGX: plan.priceUGX, createdById: user.id },
    });
    const order = await prisma.order.create({
      data: {
        userId: user.id,
        type: 'SUBSCRIPTION',
        merchantRef: `DEL-${tag}`,
        totalUGX: plan.priceUGX,
        subscriptionId: sub.id,
      },
    });
    try {
      await admin.delete(`/admin/schools/${id}`).expect(409);
      expect(await prisma.school.count({ where: { id } })).toBe(1);

      await prisma.order.update({ where: { id: order.id }, data: { status: 'PAID', paidAt: new Date() } });
      await admin.delete(`/admin/schools/${id}`).expect(200);
      expect(await prisma.school.count({ where: { id } })).toBe(0);
      expect(await prisma.schoolFee.count({ where: { schoolId: id } })).toBe(0);
      const kept = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
      expect(kept).toMatchObject({ status: 'PAID', subscriptionId: null });
      expect(await prisma.auditLog.count({ where: { entityId: id, action: 'delete' } })).toBe(1);
      await admin.get(`/schools/${slug}`).expect(404);
      await admin.delete(`/admin/schools/${id}`).expect(404);
    } finally {
      await prisma.order.delete({ where: { id: order.id } });
    }
  });

  it('deletes a university with its courses, for the super admin only; paid orders stay, an open payment stops it', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    const owner = await loginAs(app, sms, '+256700000005');
    const district = await prisma.district.findFirstOrThrow({ select: { slug: true } });
    const made = await admin
      .post('/admin/institutions')
      .send({ name: `Delete Institute ${tag}`, districtSlug: district.slug, type: 'COLLEGE' })
      .expect(201);
    const id = made.body.id as string;
    const { slug } = await prisma.institution.findUniqueOrThrow({ where: { id } });
    const course = await admin
      .post('/manage/institution/programmes')
      .query({ id })
      .send({
        name: `Diploma in Deleting ${tag}`,
        awardLevel: 'DIPLOMA',
        durationMonths: 24,
        studyModes: ['DAY'],
        intakes: ['AUG'],
        tuitionPerSemesterUGX: 900000,
      })
      .expect(201);
    const courseId = course.body.id as string;
    await prisma.dailyStat.create({
      data: { targetType: 'PROGRAMME', targetId: courseId, date: new Date('2026-12-01') },
    });
    await moderator.delete(`/admin/institutions/${id}`).expect(403);
    await owner.delete(`/admin/institutions/${id}`).expect(403);

    const user = await prisma.user.findUniqueOrThrow({ where: { phone: '+256700000005' } });
    const plan = await prisma.plan.findUniqueOrThrow({ where: { code: 'STANDARD' } });
    const sub = await prisma.subscription.create({
      data: { planId: plan.id, institutionId: id, priceUGX: plan.priceUGX, createdById: user.id },
    });
    const order = await prisma.order.create({
      data: {
        userId: user.id,
        type: 'SUBSCRIPTION',
        merchantRef: `DELI-${tag}`,
        totalUGX: plan.priceUGX,
        subscriptionId: sub.id,
      },
    });
    try {
      await admin.delete(`/admin/institutions/${id}`).expect(409);
      expect(await prisma.institution.count({ where: { id } })).toBe(1);
      expect(await prisma.programme.count({ where: { id: courseId } })).toBe(1);

      await prisma.order.update({ where: { id: order.id }, data: { status: 'PAID', paidAt: new Date() } });
      await admin.delete(`/admin/institutions/${id}`).expect(200);
      expect(await prisma.institution.count({ where: { id } })).toBe(0);
      expect(await prisma.programme.count({ where: { id: courseId } })).toBe(0);
      expect(await prisma.dailyStat.count({ where: { targetId: courseId } })).toBe(0);
      const kept = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
      expect(kept).toMatchObject({ status: 'PAID', subscriptionId: null });
      expect(await prisma.auditLog.count({ where: { entityId: id, action: 'delete' } })).toBe(1);
      await admin.get(`/institutions/${slug}`).expect(404);
      await admin.delete(`/admin/institutions/${id}`).expect(404);
    } finally {
      await prisma.order.delete({ where: { id: order.id } });
      await prisma.institution.deleteMany({ where: { id } });
    }
  });
});
