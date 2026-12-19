import { INestApplication } from '@nestjs/common';
import { SITE_CONTENT_DEFAULTS } from '@edu/shared';
import request from 'supertest';
import { Prisma } from '@edu/db';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs } from './helpers';

/** The super admin edits the website's contacts and home page words (owner, 2026-12-19). */
describe('Website content (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;
  const key = 'siteContent';
  let before: Prisma.JsonValue | undefined;

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
    before = (await prisma.setting.findUnique({ where: { key } }))?.value;
    await prisma.setting.deleteMany({ where: { key } });
  });
  afterAll(async () => {
    await prisma.setting.deleteMany({ where: { key } });
    if (before) await prisma.setting.create({ data: { key, value: before as Prisma.InputJsonValue } });
    await app.close();
  });

  it('everyone reads it; only the super admin changes it; bad values are refused', async () => {
    const read = () => request(app.getHttpServer()).get('/site-content').expect(200);
    expect((await read()).body).toEqual(SITE_CONTENT_DEFAULTS);

    const body = {
      ...SITE_CONTENT_DEFAULTS,
      email: 'hello@schools.test',
      phone: '0772 123456',
      heroHighlight: 'best school',
    };
    await request(app.getHttpServer()).put('/admin/site-content').send(body).expect(401);
    const moderator = await loginAs(app, sms, '+256700000009');
    await moderator.put('/admin/site-content').send(body).expect(403);

    const admin = await loginAs(app, sms, '+256700000010');
    await admin
      .put('/admin/site-content')
      .send({ ...body, facebook: 'javascript:alert(1)' })
      .expect(400);
    await admin.put('/admin/site-content').send(body).expect(200);
    expect((await read()).body).toMatchObject({
      email: 'hello@schools.test',
      phone: '+256772123456',
      heroHighlight: 'best school',
      heroAfter: SITE_CONTENT_DEFAULTS.heroAfter,
    });
  });
});
