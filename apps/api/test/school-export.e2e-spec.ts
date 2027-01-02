import { INestApplication } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs } from './helpers';

jest.mock('../dist/admin/access-file.js', () => jest.requireActual('../src/admin/access-file'), {
  virtual: true,
});

/** Every school in one Excel file, filled in and uploaded again (owner, 2026-12-30). */
describe('Excel download of the schools (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;
  const clear = () => prisma.school.deleteMany({ where: { name: { startsWith: 'Zz Excel' } } });

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
    await clear();
  });
  afterAll(async () => {
    await clear();
    await app.close();
  });

  it('has everything in it, saves only the changed cells, and leaves schools with a team alone', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    await moderator.get('/admin/schools/export').expect(403);
    const { id: districtId } = await prisma.district.findFirstOrThrow({ where: { slug: 'kampala' } });
    const user = await prisma.user.findFirstOrThrow({ where: { phone: '+256700000003' } });
    const make = (name: string, data: object = {}) =>
      prisma.school.create({
        data: {
          name,
          slug: name.toLowerCase().replace(/ /g, '-'),
          districtId,
          status: 'VERIFIED',
          levels: ['PRIMARY'],
          type: 'PRIMARY_SCHOOL',
          boardingType: 'DAY',
          gender: 'MIXED',
          categoryKnown: false,
          ...data,
        },
      });
    const plain = await make('Zz Excel Plain Primary School', {
      phone: '+256772000401',
      directorPhone: '+256772000409',
      description: 'Line one.\nLine two.',
    });
    const fee = {
      year: 2026,
      classLabel: 'P1',
      boardingType: 'DAY' as const,
      tuitionUGX: 300_000,
      sortOrder: 0,
    };
    const paid = await make('Zz Excel Paid Primary School', { fees: { create: [fee] } });
    const team = await make('Zz Excel Team Primary School', {
      memberships: { create: { userId: user.id, role: 'STAFF' } },
    });

    // Names and phone numbers only (owner, 2027-01-02).
    const short = await admin
      .get('/admin/schools/export?q=Zz%20Excel&numbers=1')
      .buffer(true)
      .parse((r, done) => {
        const parts: Buffer[] = [];
        r.on('data', (c: Buffer) => parts.push(c));
        r.on('end', () => done(null, Buffer.concat(parts)));
      })
      .expect(200);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(short.body as ArrayBuffer);
    const sheet = book.getWorksheet('Schools')!;
    expect(sheet.rowCount).toBe(4);
    const titles = (sheet.getRow(1).values as string[]).slice(1);
    expect(titles).toEqual(
      expect.arrayContaining(['School name', 'Phone', 'Other phones', 'Director’s phone']),
    );
    expect(titles).not.toContain('Curriculum');
    const mine = [2, 3, 4].map((n) => (sheet.getRow(n).values as unknown[]).slice(1));
    expect(mine.find((r) => r[1] === plain.name)).toEqual(
      expect.arrayContaining(['0772000401', '0772000409']),
    );

    const res = await admin
      .get('/admin/schools/export?q=Zz%20Excel')
      .buffer(true)
      .parse((r, done) => {
        const parts: Buffer[] = [];
        r.on('data', (c: Buffer) => parts.push(c));
        r.on('end', () => done(null, Buffer.concat(parts)));
      })
      .expect(200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.body as ArrayBuffer);
    const ws = wb.getWorksheet('Schools')!;
    const heads = (ws.getRow(1).values as string[]).slice(1);
    const col = (h: string) => heads.indexOf(h) + 1;
    const rowOf = (name: string) =>
      [2, 3, 4].map((n) => ws.getRow(n)).find((r) => r.getCell(col('School name')).value === name)!;
    const row = rowOf(plain.name);
    const cell = (h: string, r = row) => r.getCell(col(h));
    expect(cell('SchoolsPortal ID').value).toBe(plain.schoolNo);
    expect(cell('Phone').value).toBe('0772000401');
    expect(cell('Director’s phone').value).toBe('0772000409');
    expect(cell('School type').value).toBe('Primary School');
    expect(cell('School category').value).toBeNull();
    expect(cell('Lowest fees (UGX)', rowOf(paid.name)).value).toBe(300_000);
    expect(cell('Claimed', rowOf(team.name)).value).toBe('Yes');
    expect(cell('School category').dataValidation?.type).toBe('list');

    const upload = async (path: string) =>
      (
        await admin
          .post(path)
          .attach('file', Buffer.from(await wb.xlsx.writeBuffer()), 'schools.xlsx')
          .expect(201)
      ).body;
    const preview = '/admin/schools/upload/preview';
    // As it came: nothing to do.
    expect((await upload(preview)).schools).toMatchObject({ total: 3, new: 0, changed: 0, same: 3 });

    cell('School category').value = 'Girls Boarding';
    cell('Phone').value = '0772000401 / 0772000402';
    cell('Faith').value = 'Catholic';
    cell('Lowest fees (UGX)').value = 450_000;
    cell('Highest fees (UGX)').value = 900_000;
    cell('Facilities').value = 'Library, Zz own pond';
    cell('Subjects').value = 'English, Physics';
    cell('Ownership').value = 'Nobody knows';
    cell('Director’s phone').value = null; // an empty cell removes nothing
    cell('Lowest fees (UGX)', rowOf(paid.name)).value = 1_000_000;
    cell('Address', rowOf(team.name)).value = 'Changed by somebody else';
    ws.addRow([]);
    const fresh = ws.getRow(ws.rowCount + 1);
    fresh.getCell(col('School name')).value = 'Zz Excel New Primary School';
    fresh.getCell(col('District')).value = 'Kampala';
    fresh.getCell(col('School type')).value = 'Primary School';

    const seen = await upload(preview);
    expect(seen.schools).toMatchObject({ new: 1, changed: 1, managed: 1 });
    expect((await prisma.school.findUniqueOrThrow({ where: { id: plain.id } })).religion).toBeNull();
    const done = await upload('/admin/schools/upload');
    expect(done.schools).toMatchObject({ new: 1, changed: 1, managed: 1 });
    expect(done.leftOut).toEqual(
      expect.arrayContaining([
        { name: plain.name, reason: 'Ownership: not in the list' },
        expect.objectContaining({ name: paid.name, reason: expect.stringContaining('Fees not changed') }),
      ]),
    );
    const after = await prisma.school.findUniqueOrThrow({
      where: { id: plain.id },
      include: { facilities: true, fees: true },
    });
    expect(after).toMatchObject({
      name: plain.name,
      gender: 'GIRLS',
      boardingType: 'BOARDING',
      categoryKnown: true,
      religion: 'CATHOLIC',
      ownership: null,
      phone: '+256772000401',
      otherPhones: ['+256772000402'],
      directorPhone: '+256772000409',
      subjectsOLevel: ['English', 'Physics'],
      otherFacilities: ['Zz own pond'],
      description: 'Line one.\nLine two.',
      minFeeUGX: 450_000,
      levels: ['PRIMARY'],
    });
    expect(after.facilities.map((f) => f.slug)).toEqual(['library']);
    expect(after.freeFeatures).toContain('subjects');
    expect(await prisma.schoolFee.count({ where: { schoolId: paid.id } })).toBe(1);
    expect((await prisma.school.findUniqueOrThrow({ where: { id: team.id } })).address).toBeNull();
    expect(await prisma.school.count({ where: { name: 'Zz Excel New Primary School' } })).toBe(1);
  });
});
