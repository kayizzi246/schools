import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs } from './helpers';

/**
 * The super admin uploads an Access file (owner, 2026-12-28). test/fixtures/schools.accdb has made-up rows in the
 * tables of the owner's file, and a table of logins that must never be read (docs/DECISIONS.md).
 */
describe('Access file upload (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;
  const file = readFileSync(join(__dirname, 'fixtures', 'schools.accdb'));
  const clear = async () => {
    await prisma.school.deleteMany({ where: { name: { startsWith: 'Zz Test' } } });
    await prisma.institution.deleteMany({ where: { name: { startsWith: 'Zz Test' } } });
  };

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
    await clear();
  });
  afterAll(async () => {
    await clear();
    await app.close();
  });

  it('shows what is in it, puts it on the site, and can be uploaded again', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const send = (path: string) => admin.post(path).attach('file', file, 'schools.accdb').expect(201);

    const pre = await send('/admin/schools/upload/preview');
    expect(pre.body).toMatchObject({
      kind: 'access',
      schools: { total: 3, new: 3 },
      institutions: { total: 1, new: 1 },
      courses: { new: 2 },
      leftOut: [{ name: 'Zz Test Nowhere School', reason: 'No district' }],
    });
    expect(JSON.stringify(pre.body)).not.toContain('secret');
    expect(await prisma.school.count({ where: { name: { startsWith: 'Zz Test' } } })).toBe(0);

    await send('/admin/schools/upload');
    const one = await prisma.school.findFirstOrThrow({
      where: { name: 'Zz Test Hill Primary School' },
      include: { fees: { orderBy: { sortOrder: 'asc' } }, district: true },
    });
    expect(one).toMatchObject({
      schoolNo: 19001,
      status: 'VERIFIED',
      type: 'NURSERY_PRIMARY',
      levels: ['KINDERGARTEN', 'PRIMARY'],
      religion: 'ANGLICAN',
      phone: '+256772000101',
      bursarPhone: '+256772000102',
      categoryKnown: false,
      minFeeUGX: 270000,
      // The address wins over the wrong district of the file.
      district: { slug: 'buyende' },
    });
    expect(one.fees.map((f) => f.tuitionUGX)).toEqual([270000, 930000]);
    const inst = await prisma.institution.findFirstOrThrow({
      where: { name: 'Zz Test Technical Institute' },
      include: { programmes: { orderBy: { name: 'asc' } } },
    });
    expect(inst).toMatchObject({ instituteNo: 19001, instituteType: 'TECHNICAL_COLLEGE', type: 'TECHNICAL' });
    expect(inst.programmes.map((p) => [p.name, p.tuitionPerSemesterUGX, p.durationMonths])).toEqual([
      ['Diploma in Zz Test Welding', 0, 24],
      ['National Certificate in Zz Test Carpentry', 0, 0],
    ]);

    // Public: no private number, and "day / mixed" is not made up.
    const page = await request(app.getHttpServer()).get(`/schools/${one.slug}`).expect(200);
    expect(page.body).toMatchObject({ phone: '+256772000101', gender: '', boardingType: '' });
    expect(JSON.stringify(page.body)).not.toContain('772000102');

    // Again: nothing new. A corrected number comes back from the file; a school with its own team is left alone.
    expect((await send('/admin/schools/upload/preview')).body.schools).toMatchObject({
      new: 0,
      changed: 0,
      same: 3,
    });
    await prisma.school.update({ where: { id: one.id }, data: { phone: '+256772999999' } });
    expect((await send('/admin/schools/upload')).body.schools).toMatchObject({ new: 0, changed: 1 });
    expect((await prisma.school.findUniqueOrThrow({ where: { id: one.id } })).phone).toBe('+256772000101');
    const anyone = await prisma.user.findFirstOrThrow({ where: { role: 'LEARNER' } });
    await prisma.membership.create({ data: { userId: anyone.id, schoolId: one.id, role: 'OWNER' } });
    await prisma.school.update({ where: { id: one.id }, data: { phone: '+256772999999' } });
    expect((await send('/admin/schools/upload')).body.schools).toMatchObject({ changed: 0, managed: 1 });
    expect((await prisma.school.findUniqueOrThrow({ where: { id: one.id } })).phone).toBe('+256772999999');
  });

  it('a school that is here already by name only gets what is missing', async () => {
    await clear();
    const admin = await loginAs(app, sms, '+256700000010');
    const send = () => admin.post('/admin/schools/upload').attach('file', file, 'schools.accdb').expect(201);
    const district = await prisma.district.findUniqueOrThrow({ where: { slug: 'buyende' } });
    const mine = await prisma.school.create({
      data: {
        name: 'ZZ TEST HILL P/S',
        slug: 'zz-test-hill-old',
        districtId: district.id,
        levels: ['PRIMARY'],
        boardingType: 'DAY',
        categoryKnown: false,
        curricula: ['UNEB'],
        phone: '+256772555555',
        status: 'VERIFIED',
      },
    });
    expect((await send()).body.schools).toMatchObject({ total: 3, new: 2, changed: 1 });
    const now = await prisma.school.findUniqueOrThrow({ where: { id: mine.id }, include: { fees: true } });
    // Filled in: what was empty. Kept: name, phone, levels and our own number.
    expect(now).toMatchObject({
      religion: 'ANGLICAN',
      bursarPhone: '+256772000102',
      minFeeUGX: 270000,
      name: 'ZZ TEST HILL P/S',
      phone: '+256772555555',
      levels: ['PRIMARY'],
      schoolNo: mine.schoolNo,
    });
    expect(now.fees).toHaveLength(2);
    expect((await send()).body.schools).toMatchObject({ new: 0, changed: 0, same: 3 });
    await prisma.school.deleteMany({ where: { id: mine.id } });
  });

  it('is for the super admin only, and says so when the file is broken', async () => {
    const mod = await loginAs(app, sms, '+256700000009');
    await mod.post('/admin/schools/upload/preview').attach('file', file, 'schools.accdb').expect(403);
    const admin = await loginAs(app, sms, '+256700000010');
    const broken = Buffer.concat([file.subarray(0, 4096), Buffer.alloc(4096)]);
    const r = await admin.post('/admin/schools/upload').attach('file', broken, 'x.accdb').expect(400);
    expect(r.body.message).toContain('could not be read');
  });
});
