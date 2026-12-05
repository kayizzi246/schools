import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, loginAs } from './helpers';

/** F1 + F3: parent sends an enquiry; school replies; statuses follow the allowed transitions; ownership is enforced. */
describe('Enquiries (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('parent → school inbox → reply → status; other schools cannot read it', async () => {
    const lakeview = await prisma.school.findFirstOrThrow({ where: { name: 'Lakeview Nursery School' } });
    const parent = await loginAs(app, sms, '+256700000001');
    const sent = await parent
      .post('/enquiries')
      .send({ schoolId: lakeview.id, classLabel: 'Baby Class', message: 'Do you have places for next term?' })
      .expect(201);
    const id: string = sent.body.id;

    // The school owner gets an SMS alert.
    const owner = await prisma.membership.findFirstOrThrow({
      where: { schoolId: lakeview.id, role: 'OWNER' },
      include: { user: true },
    });
    expect(sms.sent.some((m) => m.to === owner.user.phone && /enquiry/i.test(m.message))).toBe(true);

    const school = await loginAs(app, sms, '+256700000003');
    const inbox = await school.get('/enquiries/inbox/school').expect(200);
    expect((inbox.body.items as { id: string }[]).map((e) => e.id)).toContain(id);

    await school
      .post(`/enquiries/${id}/messages`)
      .send({ body: 'Yes, we have 4 places. Visit on Saturday.' })
      .expect(201);
    const thread = await parent.get(`/enquiries/${id}`).expect(200);
    expect(thread.body.status).toBe('REPLIED');

    await school.patch(`/enquiries/${id}/status`).send({ status: 'ADMITTED' }).expect(200);
    await school.patch(`/enquiries/${id}/status`).send({ status: 'VISIT_BOOKED' }).expect(400); // ADMITTED → only CLOSED

    // Institution admin (different listing) cannot open it; the parent cannot change status.
    const inst = await loginAs(app, sms, '+256700000005');
    await inst.get(`/enquiries/${id}`).expect(403);
    await parent.patch(`/enquiries/${id}/status`).send({ status: 'CLOSED' }).expect(403);
  });

  it('rejects enquiries to unverified schools and invalid bodies', async () => {
    const pending = await prisma.school.findFirstOrThrow({ where: { status: 'PENDING' } });
    const parent = await loginAs(app, sms, '+256700000002');
    await parent.post('/enquiries').send({ schoolId: pending.id, message: 'Hello there' }).expect(404);
    await parent.post('/enquiries').send({ message: 'no target' }).expect(400);
  });

  it('F2: a student enquires about a programme and the institution inbox shows it', async () => {
    const programme = await prisma.programme.findFirstOrThrow({
      where: { status: 'PUBLISHED', institution: { status: 'VERIFIED' } },
      include: { institution: true },
    });
    const student = await loginAs(app, sms, '+256700000002');
    const res = await student
      .post('/enquiries')
      .send({
        institutionId: programme.institutionId,
        programmeId: programme.id,
        message: 'When is the next intake?',
      })
      .expect(201);
    const saved = await prisma.enquiry.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(saved.programmeId).toBe(programme.id);
    expect(saved.institutionId).toBe(programme.institutionId);
    // A programme from another institution is refused.
    const other = await prisma.programme.findFirstOrThrow({
      where: { institutionId: { not: programme.institutionId } },
    });
    await student
      .post('/enquiries')
      .send({
        institutionId: programme.institutionId,
        programmeId: other.id,
        message: 'Mismatched programme',
      })
      .expect((r) => expect([400, 404]).toContain(r.status));
  });
});
