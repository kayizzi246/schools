import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, FakeWhatsApp, loginAs } from './helpers';

/** F1 + F3: parent sends an enquiry; school replies; statuses follow the allowed transitions; ownership is enforced. */
describe('Enquiries (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let whatsapp: FakeWhatsApp;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, sms, whatsapp } = await createTestApp());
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

    // The lead goes to the school by WhatsApp (its own number, else the owner's), not also by SMS.
    const owner = await prisma.membership.findFirstOrThrow({
      where: { schoolId: lakeview.id, role: 'OWNER' },
      include: { user: true },
    });
    const alertTo = lakeview.whatsapp || owner.user.phone;
    const leads = () => whatsapp.sent.filter((m) => m.to === alertTo && m.template === 'lead_alert');
    const alertSms = () => sms.sent.filter((m) => m.to === alertTo && /new enquiry/i.test(m.message));
    expect(leads()).toHaveLength(1);
    expect(leads()[0]!.params).toContain('Do you have places for next term?');
    expect(alertSms()).toHaveLength(0);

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

    // The super admin can answer for the school, and is named as our team; a moderator cannot.
    const admin = await loginAs(app, sms, '+256700000010');
    const moderator = await loginAs(app, sms, '+256700000009');
    await moderator.post(`/enquiries/${id}/messages`).send({ body: 'Hello' }).expect(403);
    await admin.post(`/enquiries/${id}/messages`).send({ body: 'Please bring the report card.' }).expect(201);
    const after = await parent.get(`/enquiries/${id}`).expect(200);
    expect(after.body.messages.at(-1)).toMatchObject({ fromTarget: true, author: 'SchoolsPortal UG' });

    // Institution admin (different listing) cannot open it; the parent cannot change status.
    const inst = await loginAs(app, sms, '+256700000005');
    await inst.get(`/enquiries/${id}`).expect(403);
    await parent.patch(`/enquiries/${id}/status`).send({ status: 'CLOSED' }).expect(403);
  });

  it('a lead that WhatsApp cannot deliver goes by SMS instead', async () => {
    const lakeview = await prisma.school.findFirstOrThrow({
      where: { name: 'Lakeview Nursery School' },
      include: { memberships: { where: { role: 'OWNER' }, include: { user: true } } },
    });
    const alertTo = lakeview.whatsapp || lakeview.memberships[0]!.user.phone;
    const alertSms = () => sms.sent.filter((m) => m.to === alertTo && /new enquiry/i.test(m.message)).length;
    const before = alertSms();
    const parent = await loginAs(app, sms, '+256700000002');
    whatsapp.down = true;
    try {
      await parent
        .post('/enquiries')
        .send({ schoolId: lakeview.id, classLabel: 'Baby Class', message: 'Is there school transport?' })
        .expect(201);
    } finally {
      whatsapp.down = false;
    }
    expect(alertSms()).toBe(before + 1);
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

  it('a page nobody manages yet: the super admin hears of the message; taps on Call are counted', async () => {
    const district = await prisma.district.findFirstOrThrow({ select: { id: true } });
    const tag = Date.now().toString(36);
    const s = await prisma.school.create({
      data: {
        name: `Nobody Here ${tag}`,
        slug: `nobody-here-${tag}`,
        districtId: district.id,
        boardingType: 'DAY',
        status: 'VERIFIED',
      },
    });
    try {
      const parent = await loginAs(app, sms, '+256700000002');
      await parent
        .post('/enquiries')
        .send({ schoolId: s.id, message: 'Is there a place in P1?' })
        .expect(201);
      const admin = await prisma.user.findUniqueOrThrow({ where: { phone: '+256700000010' } });
      const note = await prisma.notification.findFirst({
        where: { userId: admin.id, link: `/dashboard/admin/schools/${s.id}/enquiries` },
      });
      expect(note?.type).toBe('enquiry_received');

      const contact = { targetType: 'SCHOOL', targetId: s.id };
      await parent.post('/track/contact').send(contact).expect(204);
      await parent.post('/track/contact').send(contact).expect(204);
      await parent.post('/track/contact').send({ targetType: 'MATERIAL', targetId: s.id }).expect(400);
      const day = await prisma.dailyStat.findFirstOrThrow({ where: { targetId: s.id } });
      expect(day.clicks).toBe(2);
    } finally {
      await prisma.dailyStat.deleteMany({ where: { targetId: s.id } });
      await prisma.school.delete({ where: { id: s.id } });
    }
  });
});
