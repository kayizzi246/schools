import { INestApplication } from '@nestjs/common';
import sharp from 'sharp';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs } from './helpers';

jest.mock('../dist/admin/access-file.js', () => jest.requireActual('../src/admin/access-file'), {
  virtual: true,
});

/** The super admin uploads the schools read from the owner's old site (owner, 2026-12-30). */
describe('Old site upload (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;
  const line = (slug: string, name: string, region: string, more: object = {}) =>
    JSON.stringify({
      slug,
      text: 'About the school\nSchool level\nPrimary',
      ld: { name, address: { addressRegion: region, addressLocality: 'Town' }, ...more },
    });
  const clear = () => prisma.school.deleteMany({ where: { slug: { startsWith: 'zz-old-' } } });

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
    await clear();
  });
  afterAll(async () => {
    await clear();
    await app.close();
  });

  it('shows the numbers, adds without a badge, and adds nothing the second time', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    const file = Buffer.from(
      [
        line('zz-old-one', 'Zz Old One Primary School', 'Kampala', { telephone: '+256772000301' }),
        line('zz-old-two', 'Zz Old Two Primary School', 'Wakiso', { logo: 'https://evil.example/x.png' }),
        line('zz-old-three', 'Zz Old Three Primary School', 'Nowhere'),
        '{"slug":"half a li',
      ].join('\n'),
    );
    const path = '/admin/schools/upload';
    await moderator.post(path).attach('file', file, 'schools.jsonl').expect(403);
    const pre = await admin.post(`${path}/preview`).attach('file', file, 'schools.jsonl').expect(201);
    expect(pre.body).toMatchObject({
      kind: 'access',
      schools: { total: 3, new: 2, same: 0 },
      leftOut: [{ name: 'Zz Old Three Primary School', reason: 'District not known: Nowhere' }],
    });
    expect(await prisma.school.count({ where: { slug: { startsWith: 'zz-old-' } } })).toBe(0);

    await admin.post(path).attach('file', file, 'schools.jsonl').expect(201);
    expect(await prisma.school.findUniqueOrThrow({ where: { slug: 'zz-old-one' } })).toMatchObject({
      status: 'VERIFIED',
      needsClaim: true,
      phone: '+256772000301',
    });
    const again = await admin.post(path).attach('file', file, 'schools.jsonl').expect(201);
    expect(again.body.schools).toMatchObject({ new: 0, changed: 0, same: 2 });
    await admin.post(path).attach('file', Buffer.from('{}'), 'schools.jsonl').expect(400);
  });

  it('keeps every number of a school, also on a school that is here already', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const path = '/admin/schools/upload';
    const send = (...lines: string[]) =>
      admin
        .post(path)
        .attach('file', Buffer.from(lines.join('\n')), 's.jsonl')
        .expect(201);
    const points = (...phones: string[]) => ({
      telephone: phones[0],
      contactPoint: phones.map((telephone) => ({ telephone, contactType: 'Head teacher · Somebody' })),
    });
    const get = (slug: string) => prisma.school.findUniqueOrThrow({ where: { slug } });
    const [a, b, c] = ['+256772000311', '+256772000312', '+256772000313'];

    // Here from an earlier upload, with one number.
    await send(line('zz-old-num', 'Zz Old Num Primary School', 'Kampala', { telephone: a }));
    expect(await get('zz-old-num')).toMatchObject({ phone: a, otherPhones: [] });
    const file = [
      line('zz-old-pair', 'Zz Old Pair Primary School', 'Kampala', points(b, c, b, '0414')),
      // A power cut left empty bytes before this line.
      '\0\0' + line('zz-old-num', 'Zz Old Num Primary School', 'Kampala', points(a, b)),
      // The same school typed twice: a number in common.
      line('zz-old-pair-2', 'Zz Old Pair Primary School', 'Kampala', { telephone: c }),
    ];
    expect((await send(...file)).body.schools).toMatchObject({ new: 1, changed: 1 });
    expect(await get('zz-old-num')).toMatchObject({ phone: a, otherPhones: [b] });
    expect(await get('zz-old-pair')).toMatchObject({ phone: b, otherPhones: [c] });
    expect((await send(...file)).body.schools).toMatchObject({ new: 0, changed: 0 });

    const page = (await admin.get('/schools/zz-old-pair').expect(200)).body;
    expect(page).toMatchObject({ phone: b, otherPhones: [c] });
    expect(JSON.stringify(page)).not.toContain('Somebody');
    // One that is kept as the director's is not shown.
    await prisma.school.update({ where: { slug: 'zz-old-pair' }, data: { directorPhone: c } });
    expect((await admin.get('/schools/zz-old-pair').expect(200)).body.otherPhones).toEqual([]);
  });

  it('facts and photos from the own website: only where the school has nothing', async () => {
    const admin = await loginAs(app, sms, '+256700000010');
    const jpg = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#395f2e' } })
      .jpeg()
      .toBuffer();
    const own = (slug: string, name: string) =>
      JSON.stringify({
        ...JSON.parse(line(slug, name, 'Kampala')),
        web: {
          description: 'A day and boarding primary school.',
          foundedYear: 1998,
          boardingType: 'BOTH',
          gender: 'MIXED',
          religion: 'NOT A RELIGION',
          facilities: ['library', 'no-such-thing'],
          otherFacilities: ['Greenhouse'],
          photos: [jpg.toString('base64'), 'not a picture'],
          from: 'example.ac.ug',
        },
      });
    const path = '/admin/schools/upload';
    // Here already from an earlier upload, without any of it.
    await admin
      .post(path)
      .attach('file', Buffer.from(line('zz-old-web', 'Zz Old Web Primary School', 'Kampala')), 's.jsonl')
      .expect(201);
    const file = Buffer.from(
      [own('zz-old-web', 'Zz Old Web Primary School'), own('zz-old-new', 'Zz Old New Primary School')].join(
        '\n',
      ),
    );
    const res = await admin.post(path).attach('file', file, 's.jsonl').expect(201);
    expect(res.body.schools).toMatchObject({ new: 1, changed: 1 });
    const get = (slug: string) =>
      prisma.school.findUniqueOrThrow({ where: { slug }, include: { photos: true, facilities: true } });
    for (const slug of ['zz-old-web', 'zz-old-new']) {
      for (let n = 0; n < 40 && !(await get(slug)).photos.length; n++)
        await new Promise((r) => setTimeout(r, 100));
      const s = await get(slug);
      expect(s).toMatchObject({
        foundedYear: 1998,
        boardingType: 'BOTH',
        categoryKnown: true,
        religion: null,
        otherFacilities: ['Greenhouse'],
      });
      expect(s.facilities.map((x) => x.slug)).toEqual(['library']);
      expect(s.photos).toMatchObject([{ isCover: true, caption: 'Photo: example.ac.ug' }]);
    }
    // Again: nothing twice.
    const again = await admin.post(path).attach('file', file, 's.jsonl').expect(201);
    expect(again.body.schools).toMatchObject({ new: 0, changed: 0 });
    await new Promise((r) => setTimeout(r, 500));
    expect((await get('zz-old-web')).photos).toHaveLength(1);
  });
});
