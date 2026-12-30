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
