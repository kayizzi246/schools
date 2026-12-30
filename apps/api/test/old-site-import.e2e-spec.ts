import { INestApplication } from '@nestjs/common';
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
});
