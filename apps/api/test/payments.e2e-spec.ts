import { INestApplication } from '@nestjs/common';
import { splitEarning } from '@edu/shared';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent';
import { MockPesapalClient, PesapalClient } from '../src/payments/pesapal.client';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, FakeSms, FakeWhatsApp, loginAs, randomPhone } from './helpers';

/** Phase 5: Pesapal (mocked) — orders, idempotent IPN, amount checks, library + earnings, plans, expiry. */
describe('Payments (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  let whatsapp: FakeWhatsApp;
  let prisma: PrismaService;
  let pesapal: MockPesapalClient;
  const SCHOOL_STAFF = '+256700000004';
  const SCHOOL_OWNER = '+256700000003';
  const SUPER = '+256700000010';

  beforeAll(async () => {
    ({ app, sms, whatsapp } = await createTestApp());
    prisma = app.get(PrismaService);
    pesapal = app.get(PesapalClient) as MockPesapalClient;
  });
  afterAll(() => app.close());

  async function newLearner() {
    const phone = randomPhone();
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/auth/register')
      .send({ name: 'Paying Parent', phone, password: 'Secret123', role: 'LEARNER' })
      .expect(201);
    await agent
      .post('/auth/verify-phone')
      .send({ phone, code: sms.lastCode(phone) })
      .expect(200);
    const user = await prisma.user.findUniqueOrThrow({ where: { phone } });
    return { agent, user };
  }
  const paidMaterials = (n: number) =>
    prisma.material.findMany({
      where: { status: 'PUBLISHED', priceUGX: { gt: 0 } },
      orderBy: { priceUGX: 'asc' },
      take: n,
      include: { provider: true },
    });
  const trackingOf = async (merchantRef: string) =>
    (await prisma.payment.findFirstOrThrow({ where: { merchantRef } })).trackingId!;
  async function checkout(agent: TestAgent, materialIds: string[]) {
    const r = await agent.post('/orders').send({ materialIds }).expect(201);
    expect(r.body.redirectUrl).toContain('/payments/mock');
    return { ref: r.body.merchantRef as string, tid: await trackingOf(r.body.merchantRef) };
  }

  it('material purchase: paid once → library, sale record (all to the platform); repeated IPNs change nothing', async () => {
    const { agent, user } = await newLearner();
    const [m] = await paidMaterials(1);
    const balanceBefore = m!.provider.balanceUGX;
    const { ref, tid } = await checkout(agent, [m!.id]);

    // Not paid yet: the return page says pending and nothing is granted.
    const pending = await agent.get(`/payments/status?OrderMerchantReference=${ref}`).expect(200);
    expect(pending.body.status).toBe('PENDING');
    expect(await prisma.libraryItem.count({ where: { userId: user.id } })).toBe(0);

    await agent.post(`/payments/mock/${tid}`).send({ result: 'COMPLETED' }).expect(201);
    for (let i = 0; i < 3; i++) {
      const ipn = await request(app.getHttpServer())
        .get(
          `/payments/ipn?OrderTrackingId=${tid}&OrderMerchantReference=${ref}&OrderNotificationType=IPNCHANGE`,
        )
        .expect(200);
      expect(ipn.body).toMatchObject({ orderTrackingId: tid, orderMerchantReference: ref, status: 200 });
    }
    await request(app.getHttpServer())
      .post('/payments/ipn')
      .send({ OrderTrackingId: tid, OrderMerchantReference: ref })
      .expect(200);

    const order = await prisma.order.findUniqueOrThrow({
      where: { merchantRef: ref },
      include: { earnings: true, payments: true },
    });
    expect(order.status).toBe('PAID');
    expect(order.payments[0]!.status).toBe('COMPLETED');
    expect(order.payments[0]!.ipnCount).toBeGreaterThanOrEqual(5);
    expect(order.earnings).toHaveLength(1);
    // Only the platform sells e-learning (owner, 2026-12-18): the whole price is the platform's, nothing to the seller.
    const split = splitEarning(m!.priceUGX, 100, 3.5, 'PLATFORM');
    expect(split.net).toBe(0);
    expect(order.earnings[0]).toMatchObject({
      grossUGX: split.gross,
      commissionUGX: split.commission,
      feeUGX: split.fee,
      netUGX: split.net,
    });
    const provider = await prisma.providerProfile.findUniqueOrThrow({ where: { id: m!.providerId } });
    expect(provider.balanceUGX).toBe(balanceBefore + split.net);
    expect(
      await prisma.libraryItem.count({ where: { userId: user.id, materialId: m!.id, source: 'PURCHASE' } }),
    ).toBe(1);

    const done = await agent.get(`/payments/status?OrderTrackingId=${tid}`).expect(200);
    expect(done.body).toMatchObject({ status: 'COMPLETED', type: 'MATERIALS', totalUGX: m!.priceUGX });
    const mine = await agent.get('/orders/mine').expect(200);
    expect(mine.body[0]).toMatchObject({ merchantRef: ref, status: 'PAID' });
    await agent
      .post('/orders')
      .send({ materialIds: [m!.id] })
      .expect(409); // already owned

    // A receipt was sent (in-app copy is visible to the buyer).
    expect(await prisma.notification.count({ where: { userId: user.id, type: 'receipt' } })).toBe(1);
  });

  it('amount mismatch is rejected (INVALID) and failed payments grant nothing', async () => {
    const { agent, user } = await newLearner();
    const [a, b] = await paidMaterials(2);
    const one = await checkout(agent, [a!.id]);
    await agent.post(`/payments/mock/${one.tid}`).send({ result: 'COMPLETED', amount: 1 }).expect(201);
    expect((await prisma.payment.findFirstOrThrow({ where: { trackingId: one.tid } })).status).toBe(
      'INVALID',
    );
    expect((await prisma.order.findUniqueOrThrow({ where: { merchantRef: one.ref } })).status).toBe('FAILED');

    const two = await checkout(agent, [b!.id]);
    await agent.post(`/payments/mock/${two.tid}`).send({ result: 'FAILED' }).expect(201);
    expect((await prisma.order.findUniqueOrThrow({ where: { merchantRef: two.ref } })).status).toBe('FAILED');
    expect(await prisma.libraryItem.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.earning.count({ where: { order: { userId: user.id } } })).toBe(0);

    // A wrong PIN first, then paid on the same Pesapal page: the money counts, once.
    for (let i = 0; i < 2; i++)
      await agent.post(`/payments/mock/${two.tid}`).send({ result: 'COMPLETED' }).expect(201);
    expect((await prisma.order.findUniqueOrThrow({ where: { merchantRef: two.ref } })).status).toBe('PAID');
    expect(await prisma.libraryItem.count({ where: { userId: user.id } })).toBe(1);
    expect(await prisma.earning.count({ where: { order: { userId: user.id } } })).toBe(1);
    // The wrong amount stays refused.
    await agent.post(`/payments/mock/${one.tid}`).send({ result: 'COMPLETED' }).expect(201);
    expect((await prisma.order.findUniqueOrThrow({ where: { merchantRef: one.ref } })).status).toBe('FAILED');
  });

  it('validates orders: free, unknown and other users’ payment status', async () => {
    const { agent } = await newLearner();
    const free = await prisma.material.findFirstOrThrow({ where: { status: 'PUBLISHED', priceUGX: 0 } });
    await agent
      .post('/orders')
      .send({ materialIds: [free.id] })
      .expect(400);
    await agent
      .post('/orders')
      .send({ materialIds: ['nope'] })
      .expect(404);
    await request(app.getHttpServer())
      .post('/orders')
      .send({ materialIds: [free.id] })
      .expect(401);
    const [m] = await paidMaterials(1);
    const { ref } = await checkout(agent, [m!.id]);
    // Asked again while it is not paid: the same payment, not a second one.
    expect((await checkout(agent, [m!.id])).ref).toBe(ref);
    // Nothing is sold without its file.
    const [, noFile] = await paidMaterials(2);
    await prisma.material.update({ where: { id: noFile!.id }, data: { fileKey: null } });
    await agent
      .post('/orders')
      .send({ materialIds: [noFile!.id] })
      .expect(400);
    await prisma.material.update({ where: { id: noFile!.id }, data: { fileKey: noFile!.fileKey } });
    const other = await newLearner();
    await other.agent.get(`/payments/status?OrderMerchantReference=${ref}`).expect(403);
  });

  it('reconcile job confirms a payment whose IPN never arrived', async () => {
    const { agent, user } = await newLearner();
    const [m] = await paidMaterials(1);
    const { tid } = await checkout(agent, [m!.id]);
    pesapal.settle(tid, 'COMPLETED'); // paid at Pesapal, but no IPN reached us
    await prisma.payment.update({
      where: { trackingId: tid },
      data: { createdAt: new Date(Date.now() - 20 * 60_000) },
    });
    const admin = await loginAs(app, sms, SUPER);
    const r = await admin.post('/admin/jobs/reconcile/run').expect(201);
    expect(r.body.changed).toBeGreaterThanOrEqual(1);
    expect(await prisma.libraryItem.count({ where: { userId: user.id, materialId: m!.id } })).toBe(1);
  });

  it('a person is deleted with an open payment; money that still comes is recorded and nobody is texted', async () => {
    const { agent, user } = await newLearner();
    const r = await agent.post('/access/buy').send({ plan: 'DAY' }).expect(201);
    const payment = await prisma.payment.findFirstOrThrow({ where: { order: { userId: user.id } } });
    expect(r.body).toBeDefined();
    const admin = await loginAs(app, sms, SUPER);
    const list = await admin.get('/admin/users').query({ q: user.phone }).expect(200);
    expect(list.body.items[0]).toMatchObject({ id: user.id, openPayment: true });
    await admin.delete(`/admin/users/${user.id}`).expect(200);

    pesapal.settle(payment.trackingId!, 'COMPLETED');
    await request(app.getHttpServer())
      .post('/payments/ipn')
      .send({ OrderTrackingId: payment.trackingId, OrderMerchantReference: payment.merchantRef })
      .expect(200);
    expect(
      await prisma.order.findUniqueOrThrow({ where: { id: payment.orderId }, include: { payments: true } }),
    ).toMatchObject({ status: 'PAID', accessPassId: null, payments: [{ status: 'COMPLETED' }] });
    expect(await prisma.notification.count({ where: { userId: user.id } })).toBe(0);
  });

  it('school plan: pay → Standard; renewal queues after the current term; reminders; expiry → Free', async () => {
    const owner = await loginAs(app, sms, SCHOOL_OWNER);
    const school = await prisma.school.findFirstOrThrow({
      where: { memberships: { some: { user: { phone: SCHOOL_OWNER }, role: 'OWNER' } } },
    });
    expect(school.status).toBe('VERIFIED');
    const plan = await prisma.plan.findUniqueOrThrow({ where: { code: 'STANDARD' } });

    const buy = async () => {
      const r = await owner.post('/subscriptions').send({ kind: 'school', planCode: 'STANDARD' }).expect(201);
      const tid = await trackingOf(r.body.merchantRef);
      await owner.post(`/payments/mock/${tid}`).send({ result: 'COMPLETED' }).expect(201);
      return prisma.order.findUniqueOrThrow({
        where: { merchantRef: r.body.merchantRef },
        include: { subscription: true },
      });
    };
    const first = await buy();
    expect(first.status).toBe('PAID');
    expect(first.totalUGX).toBe(plan.priceUGX);
    expect((await prisma.school.findUniqueOrThrow({ where: { id: school.id } })).planCode).toBe('STANDARD');
    // The rest of the team reads it too, not only who paid; everybody deletes only their own (owner, 2026-12-29).
    const colleague = await loginAs(app, sms, SCHOOL_STAFF);
    const receipts = async (who: typeof owner) =>
      (await who.get('/notifications').expect(200)).body.items.filter((n: { body: string }) =>
        n.body.includes(first.merchantRef),
      ) as { id: string; body: string }[];
    const [note] = await receipts(colleague);
    expect(note!.body).toMatch(/^Standard plan for .+ until .+UGX/);
    await owner.delete(`/notifications/${note!.id}`).expect(200);
    expect(await receipts(colleague)).toHaveLength(1);
    await colleague.delete(`/notifications/${note!.id}`).expect(200);
    expect(await receipts(colleague)).toHaveLength(0);
    expect(await receipts(owner)).toHaveLength(1);
    await colleague.delete('/notifications').expect(200);
    expect((await colleague.get('/notifications').expect(200)).body).toEqual({ items: [], unread: 0 });
    expect(await receipts(owner)).toHaveLength(1);

    const days = (first.subscription!.endsAt!.getTime() - first.subscription!.startsAt!.getTime()) / 864e5;
    expect(Math.round(days)).toBe(plan.periodDays);

    const second = await buy();
    expect(second.subscription!.startsAt!.getTime()).toBe(first.subscription!.endsAt!.getTime());
    const history = await owner.get('/subscriptions/mine?kind=school').expect(200);
    expect(
      history.body.items.filter((i: { status: string }) => i.status === 'PAID').length,
    ).toBeGreaterThanOrEqual(2);

    // Learners cannot buy plans.
    const { agent: learner } = await newLearner();
    await learner.post('/subscriptions').send({ kind: 'school', planCode: 'STANDARD' }).expect(403);

    const admin = await loginAs(app, sms, SUPER);
    // Only one term left, ending in 2 days → both reminders (7 and 3 days) go out once, by WhatsApp.
    await prisma.subscription.update({
      where: { id: second.subscriptionId! },
      data: { status: 'CANCELLED' },
    });
    await prisma.subscription.update({
      where: { id: first.subscriptionId! },
      data: { endsAt: new Date(Date.now() + 2 * 864e5), reminder7SentAt: null, reminder3SentAt: null },
    });
    const reminders = () =>
      whatsapp.sent.filter((m) => m.to === SCHOOL_OWNER && /plan ends on/.test(m.preview)).length;
    const before = reminders();
    const r1 = await admin.post('/admin/jobs/subscriptions/run').expect(201);
    expect(r1.body.reminders3).toBeGreaterThanOrEqual(1);
    await admin.post('/admin/jobs/subscriptions/run').expect(201);
    expect(reminders()).toBe(before + 2);
    expect(sms.sent.some((s) => s.to === SCHOOL_OWNER && /expires on/.test(s.message))).toBe(false);

    // Term over → EXPIRED, school back on Free.
    await prisma.subscription.update({
      where: { id: first.subscriptionId! },
      data: { endsAt: new Date(Date.now() - 60_000) },
    });
    const r2 = await admin.post('/admin/jobs/subscriptions/run').expect(201);
    expect(r2.body.expired).toBeGreaterThanOrEqual(1);
    expect(
      (await prisma.subscription.findUniqueOrThrow({ where: { id: first.subscriptionId! } })).status,
    ).toBe('EXPIRED');
    expect((await prisma.school.findUniqueOrThrow({ where: { id: school.id } })).planCode).toBe('FREE');
  });

  it('a school we have not verified pays now; the term starts the day we verify it, and only once', async () => {
    const owner = await loginAs(app, sms, SCHOOL_OWNER);
    const school = await prisma.school.findFirstOrThrow({
      where: { memberships: { some: { user: { phone: SCHOOL_OWNER }, role: 'OWNER' } } },
    });
    const plan = await prisma.plan.findUniqueOrThrow({ where: { code: 'FEATURED' } });
    await prisma.subscription.updateMany({ where: { schoolId: school.id }, data: { status: 'CANCELLED' } });
    const reset = { planCode: 'FREE' as const, isFeatured: false, featuredUntil: null };
    await prisma.school.update({ where: { id: school.id }, data: { ...reset, status: 'PENDING' } });
    try {
      const r = await owner.post('/subscriptions').send({ kind: 'school', planCode: 'FEATURED' }).expect(201);
      const tid = await trackingOf(r.body.merchantRef);
      await owner.post(`/payments/mock/${tid}`).send({ result: 'COMPLETED' }).expect(201);
      const paid = async () =>
        (
          await prisma.order.findUniqueOrThrow({
            where: { merchantRef: r.body.merchantRef },
            include: { subscription: true },
          })
        ).subscription!;
      expect(await paid()).toMatchObject({ status: 'ACTIVE', startsAt: null, endsAt: null });
      const waiting = await prisma.school.findUniqueOrThrow({ where: { id: school.id } });
      expect(waiting).toMatchObject({ planCode: 'FEATURED', isFeatured: false });
      const overview = await owner.get('/manage/school/overview').expect(200);
      expect(overview.body).toMatchObject({ waitingPlan: plan.name, subscription: null });
      // No second payment while the first one waits, and the daily job leaves it alone.
      await owner.post('/subscriptions').send({ kind: 'school', planCode: 'STANDARD' }).expect(409);
      const admin = await loginAs(app, sms, SUPER);
      await admin.post('/admin/jobs/subscriptions/run').expect(201);
      expect((await paid()).startsAt).toBeNull();

      const at = Date.now();
      await admin.post(`/admin/queue/school/${school.id}/decision`).send({ decision: 'approve' }).expect(201);
      const started = await paid();
      expect(started.startsAt!.getTime()).toBeGreaterThanOrEqual(at - 5000);
      expect(Math.round((started.endsAt!.getTime() - started.startsAt!.getTime()) / 864e5)).toBe(
        plan.periodDays,
      );
      const live = await prisma.school.findUniqueOrThrow({ where: { id: school.id } });
      expect(live).toMatchObject({ status: 'VERIFIED', planCode: 'FEATURED', isFeatured: true });
      expect(live.featuredUntil!.getTime()).toBe(started.endsAt!.getTime());
    } finally {
      await prisma.subscription.updateMany({ where: { schoolId: school.id }, data: { status: 'CANCELLED' } });
      await prisma.school.update({ where: { id: school.id }, data: { ...reset, status: 'VERIFIED' } });
    }
  });

  describe('a plan bought at sign-up, before there is a school (owner, 2027-01-02)', () => {
    /** A new person with an account for a school, and no school yet. */
    const newOwner = async () => {
      const phone = randomPhone();
      const agent = request.agent(app.getHttpServer());
      await agent
        .post('/auth/register')
        .send({ name: 'Ruth Test', phone, email: '', password: 'Demo1234', role: 'SCHOOL_ADMIN' })
        .expect(201);
      await agent
        .post('/auth/verify-phone')
        .send({ phone, code: sms.lastCode(phone) })
        .expect(200);
      return { agent, phone };
    };
    const buy = async (agent: Awaited<ReturnType<typeof loginAs>>) => {
      const r = await agent.post('/subscriptions').send({ kind: 'school', planCode: 'STANDARD' }).expect(201);
      return { ref: r.body.merchantRef as string, tid: await trackingOf(r.body.merchantRef) };
    };
    const pay = (agent: Awaited<ReturnType<typeof loginAs>>, tid: string) =>
      agent.post(`/payments/mock/${tid}`).send({ result: 'COMPLETED' }).expect(201);
    const save = async (agent: Awaited<ReturnType<typeof loginAs>>) =>
      (
        await agent
          .post('/manage/school')
          .send({
            name: `Paid First School ${Date.now()}`,
            districtSlug: 'wakiso',
            type: 'NURSERY_PRIMARY',
            category: 'MIXED_DAY_BOARDING',
            curriculum: 'UNEB_ONLY',
          })
          .expect(201)
      ).body.id as string;
    const subOf = async (ref: string) =>
      (
        await prisma.order.findUniqueOrThrow({
          where: { merchantRef: ref },
          include: { subscription: true },
        })
      ).subscription!;

    it('waits on the person and goes to the school they save', async () => {
      const { agent } = await newOwner();
      await agent.get('/subscriptions/waiting').expect(200, { plan: null });
      const { ref, tid } = await buy(agent);
      await pay(agent, tid);
      expect(await subOf(ref)).toMatchObject({ status: 'ACTIVE', schoolId: null, startsAt: null });
      expect((await agent.get('/subscriptions/waiting').expect(200)).body.plan).toBeTruthy();
      // Not twice.
      await agent.post('/subscriptions').send({ kind: 'school', planCode: 'FEATURED' }).expect(409);
      const id = await save(agent);
      expect(await subOf(ref)).toMatchObject({ status: 'ACTIVE', schoolId: id, startsAt: null });
      expect(await prisma.school.findUniqueOrThrow({ where: { id } })).toMatchObject({
        status: 'DRAFT',
        planCode: 'STANDARD',
      });
      await agent.get('/subscriptions/waiting').expect(200, { plan: null });
    });

    it('a payment that comes in after the school was saved reaches it too', async () => {
      const { agent } = await newOwner();
      const { ref, tid } = await buy(agent);
      const id = await save(agent);
      expect((await prisma.school.findUniqueOrThrow({ where: { id } })).planCode).toBe('FREE');
      await pay(agent, tid);
      expect(await subOf(ref)).toMatchObject({ status: 'ACTIVE', schoolId: id });
      expect((await prisma.school.findUniqueOrThrow({ where: { id } })).planCode).toBe('STANDARD');
    });

    it('starts at once on a verified school an admin links to them', async () => {
      const { agent, phone } = await newOwner();
      const { ref, tid } = await buy(agent);
      await pay(agent, tid);
      const school = await prisma.school.findFirstOrThrow({
        where: {
          status: 'VERIFIED',
          planCode: 'FREE',
          memberships: { none: {} },
          subscriptions: { none: {} },
        },
      });
      const admin = await loginAs(app, sms, SUPER);
      try {
        await admin.post(`/admin/listings/school/${school.id}/owner`).send({ phone }).expect(201);
        const sub = await subOf(ref);
        expect(sub.schoolId).toBe(school.id);
        expect(sub.endsAt!.getTime()).toBeGreaterThan(Date.now());
        expect((await prisma.school.findUniqueOrThrow({ where: { id: school.id } })).planCode).toBe(
          'STANDARD',
        );
      } finally {
        await prisma.membership.deleteMany({ where: { schoolId: school.id } });
        await prisma.subscription.updateMany({
          where: { schoolId: school.id },
          data: { status: 'CANCELLED' },
        });
        await prisma.school.update({ where: { id: school.id }, data: { planCode: 'FREE' } });
      }
    });

    it('a parent or another kind of account cannot buy one', async () => {
      const parent = await loginAs(app, sms, '+256700000001');
      await parent.post('/subscriptions').send({ kind: 'school', planCode: 'STANDARD' }).expect(403);
      const { agent } = await newOwner();
      await agent.post('/subscriptions').send({ kind: 'institution', planCode: 'STANDARD' }).expect(404);
    });
  });

  it('reconciliation report lists payments with checks', async () => {
    const admin = await loginAs(app, sms, SUPER);
    const csv = await admin.get('/admin/reports/reconciliation?format=csv').expect(200);
    expect(csv.text).toContain('Reference');
    expect(csv.text).toMatch(/EDU-[A-Z0-9]+-[A-F0-9]{8}/);
    expect(csv.text).toContain('invalid / amount mismatch');
    const mod = await loginAs(app, sms, '+256700000009');
    await mod.get('/admin/reports/reconciliation').expect(403);
  });
});
