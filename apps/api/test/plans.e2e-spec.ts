import { INestApplication } from '@nestjs/common';
import type { PlanCode } from '@edu/db';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs } from './helpers';

/**
 * Owner's subscription model (2026-12-14): Basic hides subjects, UNEB results, WhatsApp chat, map, video and flier
 * on the public page and takes no online applications; Standard adds applications; Premium adds video.
 */
describe('School plans and online applications (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;
  let schoolId: string;
  let slug: string;
  let original: {
    planCode: PlanCode;
    subjectsOLevel: string[];
    whatsapp: string | null;
    lat: number | null;
    lng: number | null;
    videoUrl: string | null;
  };

  const setPlan = (planCode: PlanCode) =>
    prisma.school.update({ where: { id: schoolId }, data: { planCode } });

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
    const s = await prisma.school.findFirstOrThrow({ where: { name: 'Lakeview Nursery School' } });
    ({ id: schoolId, slug } = s);
    original = {
      planCode: s.planCode,
      subjectsOLevel: s.subjectsOLevel,
      whatsapp: s.whatsapp,
      lat: s.lat,
      lng: s.lng,
      videoUrl: s.videoUrl,
    };
    await prisma.school.update({
      where: { id: schoolId },
      data: {
        subjectsOLevel: ['Mathematics'],
        whatsapp: '+256772000111',
        lat: 0.33,
        lng: 32.58,
        videoUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
      },
    });
    await prisma.schoolResult.upsert({
      where: { schoolId_exam_year: { schoolId, exam: 'PLE', year: 2025 } },
      update: {},
      create: { schoolId, exam: 'PLE', year: 2025, candidates: 40, firstGrades: 20 },
    });
  });
  afterAll(async () => {
    await prisma.schoolApplication.deleteMany({ where: { schoolId } });
    await prisma.school.update({ where: { id: schoolId }, data: original });
    await app.close();
  });

  it('Basic: the public page hides paid sections and parents cannot apply', async () => {
    await setPlan('FREE');
    const owner = await loginAs(app, sms, '+256700000003'); // the school's team sees its page without a pass
    const page = await owner.get(`/schools/${slug}`).expect(200);
    expect(page.body.subjectsOLevel).toEqual([]);
    expect(page.body.results).toEqual([]);
    expect(page.body.whatsapp).toBeNull();
    expect(page.body.lat).toBeNull();
    expect(page.body.videoUrl).toBeNull();
    expect(page.body.canApply).toBe(false);
    expect(page.body.photos.length).toBeLessThanOrEqual(2);

    const parent = await loginAs(app, sms, '+256700000001');
    await parent
      .post('/applications')
      .send({ schoolId, childName: 'Amina Nakato', classLabel: 'Baby Class', parentName: 'Grace N' })
      .expect(403);
    // Saving a video needs Premium.
    await owner.put('/manage/school/video').send({ url: 'https://youtu.be/abcdefghijk' }).expect(403);
  });

  it('Standard: parent applies, school accepts, parent is told; duplicates and outsiders are refused', async () => {
    await setPlan('STANDARD');
    const owner = await loginAs(app, sms, '+256700000003');
    const page = await owner.get(`/schools/${slug}`).expect(200);
    expect(page.body.subjectsOLevel).toEqual(['Mathematics']);
    expect(page.body.results.length).toBeGreaterThan(0);
    expect(page.body.whatsapp).toBe('+256772000111');
    expect(page.body.canApply).toBe(true);
    expect(page.body.lat).toBeNull(); // map is Premium
    expect(page.body.videoUrl).toBeNull(); // video is Premium

    const parent = await loginAs(app, sms, '+256700000001');
    const body = {
      schoolId,
      childName: 'Amina Nakato',
      childDob: '2021-03-04',
      childGender: 'FEMALE',
      classLabel: 'Baby Class',
      parentName: 'Grace N',
      note: 'She speaks English and Luganda.',
    };
    const sent = await parent.post('/applications').send(body).expect(201);
    // The owner hears of it on the phone: WhatsApp here (it is on in the tests), SMS on a server without WhatsApp.
    const ownerTold = () =>
      prisma.notificationLog.count({
        where: {
          template: 'application_received',
          to: '+256700000003',
          channel: { in: ['SMS', 'WHATSAPP'] },
        },
      });
    expect(await ownerTold()).toBeGreaterThan(0);
    await parent.post('/applications').send(body).expect(409);
    await parent
      .post('/applications')
      .send({ ...body, childName: 'A' })
      .expect(400);

    const list = await owner.get('/applications/school').expect(200);
    const row = (list.body.items as { id: string; parentPhone: string }[]).find((a) => a.id === sent.body.id);
    expect(row?.parentPhone).toBe('+256700000001');

    // Another listing's admin and the parent cannot read or decide it.
    const inst = await loginAs(app, sms, '+256700000005');
    await inst.get('/applications/school').expect(403);
    await parent.patch(`/applications/school/${sent.body.id}`).send({ status: 'ACCEPTED' }).expect(403);

    await owner
      .patch(`/applications/school/${sent.body.id}`)
      .send({ status: 'ACCEPTED', schoolNote: 'Interview on Monday at 9am.' })
      .expect(200);
    const parentUser = await prisma.user.findUniqueOrThrow({ where: { phone: '+256700000001' } });
    const told = await prisma.notification.findFirst({
      where: { userId: parentUser.id, title: { contains: 'accepted' } },
    });
    expect(told).not.toBeNull();
    const mine = await parent.get('/applications/mine').expect(200);
    expect(mine.body[0].status).toBe('ACCEPTED');
  });

  it('Premium: video and map show on the page', async () => {
    await setPlan('FEATURED');
    const owner = await loginAs(app, sms, '+256700000003');
    await owner.put('/manage/school/video').send({ url: 'https://example.com/v' }).expect(400);
    await owner.put('/manage/school/video').send({ url: 'https://youtu.be/abcdefghijk' }).expect(200);
    const page = await owner.get(`/schools/${slug}`).expect(200);
    expect(page.body.videoUrl).toBe('https://youtu.be/abcdefghijk');
    expect(page.body.lat).toBe(0.33);
  });
});
