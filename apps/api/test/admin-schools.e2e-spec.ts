import { INestApplication } from '@nestjs/common';
import ExcelJS from 'exceljs';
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
});
