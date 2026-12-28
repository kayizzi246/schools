import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs } from './helpers';

/** Bursaries: a school adds one → Pending (not public) → moderator approves → listed → edit → Pending again. */
describe('Bursaries (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  const SCHOOL_ADMIN = '+256700000003';
  const INST_ADMIN = '+256700000005';
  const MODERATOR = '+256700000009';
  const title = `E2E bursary ${Date.now()}`;
  const body = {
    title,
    levels: ['PRIMARY'],
    cover: 'PARTIAL',
    percentOff: 40,
    amountUGX: '',
    places: 3,
    deadline: '',
    eligibility: 'Pupils from families who cannot pay full fees, P4 to P7.',
    howToApply: 'Write a letter to the head teacher.',
  };
  const listed = async () =>
    (
      await (
        await loginAs(app, sms, MODERATOR)
      ) // staff see everything, like a pass
        .get(`/bursaries?q=${encodeURIComponent(title)}`)
        .expect(200)
    ).body as {
      total: number;
      items: { title: string; provider: { kind: string } }[];
    };

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
  });
  afterAll(async () => {
    await app.get(PrismaService).bursary.deleteMany({ where: { title: { startsWith: 'E2E bursary' } } });
    await app.close();
  });

  it('school adds a bursary; it is listed only after a moderator approves it, and edits go back to review', async () => {
    const school = await loginAs(app, sms, SCHOOL_ADMIN);
    await school
      .post('/manage/school/bursaries')
      .send({ ...body, percentOff: '' })
      .expect(400); // partial needs % or amount
    const created = await school.post('/manage/school/bursaries').send(body).expect(201);
    expect(created.body.status).toBe('PENDING');
    expect((await listed()).total).toBe(0);

    const mod = await loginAs(app, sms, MODERATOR);
    const queue = await mod.get('/admin/queue?type=bursaries').expect(200);
    expect(queue.body.items.map((i: { id: string }) => i.id)).toContain(created.body.id);
    await mod
      .post(`/admin/queue/bursary/${created.body.id}/decision`)
      .send({ decision: 'approve' })
      .expect(201);
    const after = await listed();
    expect(after.total).toBe(1);
    expect(after.items[0]?.provider.kind).toBe('school');

    await school
      .put(`/manage/school/bursaries/${created.body.id}`)
      .send({ ...body, percentOff: 50 })
      .expect(200);
    expect((await listed()).total).toBe(0); // back to Pending

    // Another listing's account cannot touch it.
    const inst = await loginAs(app, sms, INST_ADMIN);
    await inst.put(`/manage/institution/bursaries/${created.body.id}`).send(body).expect(404);
    await inst.delete(`/manage/institution/bursaries/${created.body.id}`).expect(404);
    await school.delete(`/manage/school/bursaries/${created.body.id}`).expect(200);
  });
});
