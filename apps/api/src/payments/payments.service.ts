import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Order, PassPlan, Payment, PlanCode, Prisma } from '@edu/db';
import { PASS_PLANS, formatUGX, splitEarning } from '@edu/shared';
import { randomBytes } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { OwnershipService } from '../auth/ownership.service';
import type { RequestUser } from '../common/request-user';
import { env } from '../config/env';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { PesapalClient, type PesapalStatus } from './pesapal.client';
import { noListing, waiting } from './waiting-terms';

type Tx = Prisma.TransactionClient;
export type ListingKind = 'school' | 'institution';

const DAY = 864e5;
const passName = (code: PassPlan) => PASS_PLANS.find((p) => p.code === code)?.name ?? 'Pass';
const web = () => env.WEB_ORIGIN.split(',')[0]!;
/** Unique, unguessable, ≤ 50 chars (Pesapal limit), safe in URLs. */
export const newMerchantRef = () =>
  `EDU-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}`;

/**
 * Orders and payments. Flow: create Order (PENDING) → SubmitOrderRequest → redirect to Pesapal → IPN (and the
 * return page) → GetTransactionStatus → fulfil once. Fulfilment is idempotent: the Payment row moves out of
 * PENDING with a conditional update inside the same transaction that grants the goods, so repeated IPNs, the
 * return page and the reconciliation job can all call handle() safely.
 */
/** How long a failed payment may still turn into a paid one. */
const RETRY = DAY;
/** A payment for the same materials started this short ago is opened again instead of a second one. */
const SAME_ORDER = 30 * 60_000;
const again = (p: Payment) =>
  p.status === 'PENDING' || (p.status === 'FAILED' && Date.now() - p.createdAt.getTime() < RETRY);

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly pesapal: PesapalClient,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
    private readonly notify: NotificationService,
    private readonly own: OwnershipService,
  ) {}

  // ───────────────────────── create ─────────────────────────

  async buyMaterials(user: RequestUser, materialIds: string[]) {
    const ids = [...new Set(materialIds)];
    const materials = await this.prisma.material.findMany({
      where: { id: { in: ids }, status: 'PUBLISHED' },
      select: {
        id: true,
        title: true,
        priceUGX: true,
        fileKey: true,
        provider: { select: { userId: true } },
      },
    });
    if (materials.length !== ids.length)
      throw new NotFoundException('One of these materials is not available');
    if (materials.some((m) => m.priceUGX <= 0))
      throw new BadRequestException('Free materials are added with “Get free”');
    if (materials.some((m) => m.provider.userId === user.id))
      throw new BadRequestException('You cannot buy your own material');
    const owned = await this.prisma.libraryItem.findMany({
      where: { userId: user.id, materialId: { in: ids } },
      select: { materialId: true },
    });
    if (owned.length) throw new ConflictException('Already in your library');
    if (materials.some((m) => !m.fileKey))
      throw new BadRequestException('The file of this material is not here yet. Please try again later');
    const total = materials.reduce((s, m) => s + m.priceUGX, 0);
    // The same thing asked a moment ago and not paid yet: the same payment again, so nobody pays twice.
    const open = await this.prisma.order.findFirst({
      where: {
        userId: user.id,
        type: 'MATERIALS',
        status: 'PENDING',
        totalUGX: total,
        createdAt: { gt: new Date(Date.now() - SAME_ORDER) },
        items: { every: { materialId: { in: ids } } },
        payments: { some: { status: 'PENDING', redirectUrl: { not: null } } },
      },
      include: {
        items: true,
        payments: { where: { status: 'PENDING' }, orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (open && open.items.length === ids.length && open.payments[0]?.redirectUrl)
      return {
        orderId: open.id,
        merchantRef: open.merchantRef,
        redirectUrl: open.payments[0].redirectUrl,
      };
    const order = await this.prisma.order.create({
      data: {
        userId: user.id,
        type: 'MATERIALS',
        merchantRef: newMerchantRef(),
        totalUGX: total,
        items: { create: materials.map((m) => ({ materialId: m.id, priceUGX: m.priceUGX })) },
      },
    });
    const description =
      materials.length === 1 ? materials[0]!.title : `${materials.length} learning materials`;
    return this.checkout(user, order, description);
  }

  async buyPlan(user: RequestUser, kind: ListingKind, planCode: PlanCode, id?: string) {
    if (planCode === 'FREE') throw new BadRequestException('The Free plan needs no payment');
    // At sign-up there is no school yet: the plan waits on the person (attachPlans; owner, 2027-01-02).
    const listing = await this.myListing(user, kind, id).catch((e: unknown) => {
      const owner = user.role === (kind === 'school' ? 'SCHOOL_ADMIN' : 'INSTITUTION_ADMIN');
      if (owner && e instanceof NotFoundException) return null;
      throw e;
    });
    const where = !listing
      ? { createdById: user.id, ...noListing }
      : kind === 'school'
        ? { schoolId: listing.id }
        : { institutionId: listing.id };
    // Not verified yet: they can pay now, and the term starts the day we verify them (owner, 2026-12-28).
    if (listing?.status === 'SUSPENDED')
      throw new BadRequestException('Your page is paused. Please contact us first');
    const paid = await this.prisma.subscription.count({ where: { ...where, ...waiting } });
    if (paid)
      throw new ConflictException('You have paid already. Your plan starts the day we verify your listing');
    const plan = await this.prisma.plan.findUnique({ where: { code: planCode } });
    if (!plan || !plan.active) throw new NotFoundException('Plan not available');
    const sub = await this.prisma.subscription.create({
      data: {
        planId: plan.id,
        priceUGX: plan.priceUGX,
        createdById: user.id,
        ...where,
      },
    });
    const order = await this.prisma.order.create({
      data: {
        userId: user.id,
        type: 'SUBSCRIPTION',
        merchantRef: newMerchantRef(),
        totalUGX: plan.priceUGX,
        subscriptionId: sub.id,
      },
    });
    return this.checkout(user, order, `${plan.name} plan${listing ? ` for ${listing.name}` : ''}`);
  }

  /** Sign-up: the plan this person paid for before they have a school, or null. */
  async waitingWithoutListing(user: RequestUser) {
    const sub = await this.prisma.subscription.findFirst({
      where: { createdById: user.id, ...noListing, ...waiting },
      select: { plan: { select: { name: true } } },
    });
    return { plan: sub?.plan.name ?? null };
  }

  /** Parent / student pass (Day, Week or Month). Price from the settings, never from the client. */
  async buyPass(user: RequestUser, code: PassPlan) {
    const def = PASS_PLANS.find((p) => p.code === code);
    if (!def) throw new BadRequestException('Unknown pass');
    const priceUGX = (await this.settings.all())[def.priceKey];
    if (!Number.isInteger(priceUGX) || priceUGX <= 0)
      throw new BadRequestException('This pass is not on sale');
    const pass = await this.prisma.accessPass.create({ data: { userId: user.id, plan: code, priceUGX } });
    const order = await this.prisma.order.create({
      data: {
        userId: user.id,
        type: 'ACCESS_PASS',
        merchantRef: newMerchantRef(),
        totalUGX: priceUGX,
        accessPassId: pass.id,
      },
    });
    return this.checkout(user, order, def.name);
  }

  private async checkout(user: RequestUser, order: Order, description: string) {
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { name: true, phone: true, email: true },
    });
    const [firstName, ...rest] = u.name.trim().split(/\s+/);
    const r = await this.pesapal.submitOrder({
      merchantRef: order.merchantRef,
      amountUGX: order.totalUGX,
      description,
      callbackUrl: `${web()}/payments/return`,
      customer: {
        phone: u.phone,
        email: u.email,
        firstName: firstName ?? 'Customer',
        lastName: rest.join(' ') || '-',
      },
    });
    await this.prisma.payment.create({
      data: {
        orderId: order.id,
        trackingId: r.trackingId,
        merchantRef: order.merchantRef,
        redirectUrl: r.redirectUrl,
        amountUGX: order.totalUGX,
      },
    });
    await this.audit.log({
      actorId: user.id,
      entity: 'Order',
      entityId: order.id,
      action: 'checkout',
      after: { type: order.type, totalUGX: order.totalUGX },
    });
    return { orderId: order.id, merchantRef: order.merchantRef, redirectUrl: r.redirectUrl };
  }

  /** The caller's own listing; `asked` counts for the super admin only, who can pay for any school. */
  private async myListing(user: RequestUser, kind: ListingKind, asked?: string) {
    const chosen = user.role === 'SUPER_ADMIN' ? asked : undefined;
    if (kind === 'school') {
      const id = chosen ?? (await this.own.mySchoolId(user));
      await this.own.assertSchool(user, id);
      return this.prisma.school.findUniqueOrThrow({
        where: { id },
        select: { id: true, name: true, slug: true, status: true, planCode: true },
      });
    }
    const id = chosen ?? (await this.own.myInstitutionId(user));
    await this.own.assertInstitution(user, id);
    return this.prisma.institution.findUniqueOrThrow({
      where: { id },
      select: { id: true, name: true, slug: true, status: true, planCode: true },
    });
  }

  // ───────────────────────── confirm (IPN / return page / reconciliation) ─────────────────────────

  /** Ask Pesapal for the status and apply it. Safe to call any number of times for the same payment. */
  async handle(trackingId: string): Promise<{ payment: Payment; changed: boolean }> {
    const payment = await this.prisma.payment.findUnique({ where: { trackingId } });
    if (!payment) throw new NotFoundException('Unknown payment');
    await this.prisma.payment.update({
      where: { id: payment.id },
      data: { ipnCount: { increment: 1 }, lastIpnAt: new Date() },
    });
    // FAILED is asked again too: after a wrong PIN people pay on the same Pesapal page, and that money counts.
    if (!['PENDING', 'FAILED', 'COMPLETED'].includes(payment.status)) return { payment, changed: false };

    const st = await this.pesapal.getStatus(trackingId);
    if (payment.status === 'COMPLETED') {
      if (st.status === 'REVERSED') await this.reversed(payment, st);
      return { payment, changed: false };
    }
    if (st.status === 'PENDING' || (st.status === 'INVALID' && st.statusCode === null))
      return { payment, changed: false };

    // Never trust an amount we did not ask for.
    const amountOk =
      st.amount === payment.amountUGX &&
      st.currency.toUpperCase() === 'UGX' &&
      (!st.merchantRef || st.merchantRef === payment.merchantRef);
    const next =
      st.status === 'COMPLETED' && !amountOk
        ? 'INVALID'
        : st.status === 'COMPLETED'
          ? 'COMPLETED'
          : st.status === 'FAILED'
            ? 'FAILED'
            : st.status === 'INVALID'
              ? 'INVALID'
              : 'REVERSED';
    if (next === 'INVALID' && st.status === 'COMPLETED')
      this.logger.error(
        `Amount mismatch on ${payment.merchantRef}: expected ${payment.amountUGX} UGX, got ${st.amount} ${st.currency}`,
      );
    // Pesapal says INVALID for orders the customer has not paid yet; keep those pending.
    if (next === 'INVALID' && st.status === 'INVALID') return { payment, changed: false };

    if (next === payment.status) return { payment, changed: false };

    const done = await this.prisma.$transaction(async (tx) => {
      const n = await tx.payment.updateMany({
        where: { id: payment.id, status: payment.status },
        data: {
          status: next,
          statusCode: st.statusCode,
          method: st.method,
          confirmationCode: st.confirmationCode,
          rawStatus: st.raw as Prisma.InputJsonValue,
        },
      });
      if (n.count === 0) return false; // someone else handled it
      const order = await tx.order.findUniqueOrThrow({ where: { id: payment.orderId } });
      if (next === 'COMPLETED') {
        await tx.order.update({ where: { id: order.id }, data: { status: 'PAID', paidAt: new Date() } });
        if (order.type === 'MATERIALS') await this.fulfilMaterials(tx, order);
        else if (order.type === 'ACCESS_PASS') await this.fulfilPass(tx, order);
        else await this.fulfilSubscription(tx, order);
      } else {
        await tx.order.update({ where: { id: order.id }, data: { status: 'FAILED' } });
        if (order.subscriptionId)
          await tx.subscription.update({
            where: { id: order.subscriptionId },
            data: { status: 'CANCELLED' },
          });
        if (order.accessPassId)
          await tx.accessPass.update({ where: { id: order.accessPassId }, data: { status: 'CANCELLED' } });
      }
      await this.audit.log(
        {
          actorId: null,
          entity: 'Payment',
          entityId: payment.id,
          action: `payment_${next.toLowerCase()}`,
          after: { amount: st.amount, method: st.method, code: st.confirmationCode },
        },
        tx,
      );
      return true;
    });
    const fresh = await this.prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
    if (done && next === 'COMPLETED') await this.afterPaid(payment.orderId, fresh);
    return { payment: fresh, changed: done };
  }

  /** Each material: library access for the buyer, an Earning for the provider, balance and sales count. */
  private async fulfilMaterials(tx: Tx, order: Order) {
    const s = await this.settings.all();
    const items = await tx.orderItem.findMany({
      where: { orderId: order.id },
      include: { material: { select: { providerId: true } } },
    });
    for (const it of items) {
      await tx.libraryItem.upsert({
        where: { userId_materialId: { userId: order.userId, materialId: it.materialId } },
        update: {},
        create: { userId: order.userId, materialId: it.materialId, orderId: order.id, source: 'PURCHASE' },
      });
      // Only the platform sells e-learning (owner, 2026-12-18): all of the price is the platform's; nothing is owed
      // to the seller profile (kept as a record of each sale).
      const split = splitEarning(it.priceUGX, 100, s.pesapalFeePct, 'PLATFORM');
      await tx.earning.create({
        data: {
          providerId: it.material.providerId,
          orderId: order.id,
          orderItemId: it.id,
          materialId: it.materialId,
          grossUGX: split.gross,
          commissionUGX: split.commission,
          feeUGX: split.fee,
          netUGX: split.net,
        },
      });
      await tx.providerProfile.update({
        where: { id: it.material.providerId },
        data: { balanceUGX: { increment: split.net } },
      });
      await tx.material.update({ where: { id: it.materialId }, data: { salesCount: { increment: 1 } } });
    }
  }

  /**
   * Same plan as the active one → renewal, starts when the current term ends. A different plan → starts now and
   * replaces the current one (no pro-rata refunds in the MVP). Featured plan → featured until the end date.
   */
  private async fulfilSubscription(tx: Tx, order: Order) {
    // Locked: their school may be saved at this moment (attachPlans).
    await tx.$queryRaw`SELECT id FROM "Subscription" WHERE id = ${order.subscriptionId} FOR UPDATE`;
    const sub = await tx.subscription.findUniqueOrThrow({
      where: { id: order.subscriptionId! },
      include: { plan: true },
    });
    if (!sub.schoolId && !sub.institutionId) {
      // Paid at sign-up, before the school is saved: it waits for attachPlans().
      await tx.subscription.update({ where: { id: sub.id }, data: { status: 'ACTIVE' } });
      return;
    }
    const listing = sub.schoolId ? { schoolId: sub.schoolId } : { institutionId: sub.institutionId! };
    // The row is locked, so a payment and our "verify" at the same moment cannot miss each other.
    const [row] = sub.schoolId
      ? await tx.$queryRaw<
          { status: string }[]
        >`SELECT status::text FROM "School" WHERE id = ${sub.schoolId} FOR UPDATE`
      : await tx.$queryRaw<
          { status: string }[]
        >`SELECT status::text FROM "Institution" WHERE id = ${sub.institutionId} FOR UPDATE`;
    if (row?.status !== 'VERIFIED') {
      // Paid before we verified them: the plan's features open now, the days start with startWaitingTerms().
      await tx.subscription.update({ where: { id: sub.id }, data: { status: 'ACTIVE' } });
      const data = { planCode: sub.plan.code };
      if (sub.schoolId) await tx.school.update({ where: { id: sub.schoolId }, data });
      else await tx.institution.update({ where: { id: sub.institutionId! }, data });
      return;
    }
    const now = new Date();
    const current = await tx.subscription.findFirst({
      where: { ...listing, status: 'ACTIVE', endsAt: { gt: now }, id: { not: sub.id } },
      orderBy: { endsAt: 'desc' },
      include: { plan: true },
    });
    let startsAt = now;
    if (current && current.plan.code === sub.plan.code) startsAt = current.endsAt!;
    else if (current)
      await tx.subscription.updateMany({
        where: { ...listing, status: 'ACTIVE', id: { not: sub.id } },
        data: { status: 'CANCELLED' },
      });
    const endsAt = new Date(startsAt.getTime() + sub.plan.periodDays * DAY);
    await tx.subscription.update({ where: { id: sub.id }, data: { status: 'ACTIVE', startsAt, endsAt } });
    const data = {
      planCode: sub.plan.code,
      ...(sub.plan.code === 'FEATURED' ? { isFeatured: true, featuredUntil: endsAt } : {}),
    };
    if (sub.schoolId) await tx.school.update({ where: { id: sub.schoolId }, data });
    else await tx.institution.update({ where: { id: sub.institutionId! }, data });
  }

  /** A pass bought while another is still running starts when that one ends (passes add up). */
  private async fulfilPass(tx: Tx, order: Order) {
    // The person was deleted while the payment was open: the money is recorded, there is no pass to start.
    if (!order.accessPassId) return;
    const pass = await tx.accessPass.findUniqueOrThrow({ where: { id: order.accessPassId } });
    const days = PASS_PLANS.find((p) => p.code === pass.plan)!.days;
    const now = new Date();
    const last = await tx.accessPass.findFirst({
      where: { userId: pass.userId, status: 'ACTIVE', endsAt: { gt: now }, id: { not: pass.id } },
      orderBy: { endsAt: 'desc' },
    });
    const startsAt = last?.endsAt ?? now;
    const endsAt = new Date(startsAt.getTime() + days * DAY);
    await tx.accessPass.update({ where: { id: pass.id }, data: { status: 'ACTIVE', startsAt, endsAt } });
  }

  private async afterPaid(orderId: string, payment: Payment) {
    const order = await this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        items: { include: { material: { select: { title: true, slug: true } } } },
        accessPass: true,
        user: { select: { deletedAt: true } },
        subscription: {
          include: {
            plan: true,
            school: { select: { slug: true, name: true } },
            institution: { select: { slug: true, name: true } },
          },
        },
      },
    });
    const listing = order.subscription?.school ?? order.subscription?.institution;
    const kind = order.subscription?.school ? 'school' : 'institution';
    const until = (d: Date | null | undefined) =>
      d?.toLocaleDateString('en-GB', {
        timeZone: 'Africa/Kampala',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    const pass = order.accessPass;
    const items =
      order.type === 'MATERIALS'
        ? order.items.map((i) => `${i.material.title}: ${formatUGX(i.priceUGX)}`).join('<br>')
        : pass
          ? `${passName(pass.plan)} until ${until(pass.endsAt)}`
          : `${order.subscription?.plan.name} plan${listing ? ` for ${listing.name}` : ''} ${order.subscription?.endsAt ? `until ${until(order.subscription.endsAt)}` : '(starts the day we verify you)'}`;
    const receipt = {
      ref: order.merchantRef,
      items,
      // What it was for, in the dashboard too; a list of materials is only in the email.
      what: order.type === 'MATERIALS' ? '' : items,
      total: order.totalUGX,
      method: payment.method ?? 'Pesapal',
      link:
        order.type === 'MATERIALS'
          ? '/dashboard/library'
          : pass
            ? '/search'
            : listing
              ? `/dashboard/${kind}/plans`
              : '/dashboard',
      ctaLabel: order.type === 'MATERIALS' ? 'Open My Library' : pass ? 'Find schools' : 'View plan',
    };
    // Somebody who was deleted meanwhile has no phone or email any more.
    if (!order.user.deletedAt)
      await this.notify.send({
        userId: order.userId,
        template: 'receipt',
        // Schools sign up without an email: a plan is worth an SMS (the reference helps when they call us).
        channels: order.type === 'SUBSCRIPTION' ? ['email', 'inApp', 'sms'] : ['email', 'inApp'],
        data: receipt,
      });
    // The whole team sees it in the dashboard, whoever paid, e.g. the super admin (owner, 2026-12-29).
    const sub = order.subscription;
    if (sub?.schoolId || sub?.institutionId) {
      const team = await this.prisma.membership.findMany({
        where: {
          ...(sub.schoolId ? { schoolId: sub.schoolId } : { institutionId: sub.institutionId }),
          userId: { not: order.userId },
        },
        select: { userId: true },
      });
      for (const m of team)
        await this.notify.send({ userId: m.userId, template: 'receipt', channels: ['inApp'], data: receipt });
    }
    if (listing) this.audit.revalidate([`${kind}:${listing.slug}`, 'listings']);
  }

  /** A completed payment later reversed (chargeback / MoMo reversal): flag it; an admin decides what to undo. */
  private async reversed(payment: Payment, st: PesapalStatus) {
    const n = await this.prisma.payment.updateMany({
      where: { id: payment.id, status: 'COMPLETED' },
      data: { status: 'REVERSED', statusCode: st.statusCode, rawStatus: st.raw as Prisma.InputJsonValue },
    });
    if (n.count) {
      await this.audit.log({
        actorId: null,
        entity: 'Payment',
        entityId: payment.id,
        action: 'payment_reversed',
        after: { merchantRef: payment.merchantRef },
      });
      this.logger.warn(
        `Payment ${payment.merchantRef} was REVERSED by Pesapal. Check the reconciliation report`,
      );
    }
  }

  /** Return page: the buyer may arrive before the IPN; check with Pesapal if still pending. */
  async status(user: RequestUser, ref: { trackingId?: string; merchantRef?: string }) {
    const payment = await this.prisma.payment.findFirst({
      where: ref.trackingId ? { trackingId: ref.trackingId } : { merchantRef: ref.merchantRef },
      include: {
        order: {
          include: {
            items: { include: { material: { select: { title: true, slug: true, id: true } } } },
            subscription: { include: { plan: { select: { name: true } } } },
            accessPass: { select: { plan: true, endsAt: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.order.userId !== user.id && !['SUPER_ADMIN', 'MODERATOR'].includes(user.role))
      throw new ForbiddenException();
    let status = payment.status;
    if (again(payment) && payment.trackingId) status = (await this.handle(payment.trackingId)).payment.status;
    const o = payment.order;
    return {
      merchantRef: o.merchantRef,
      type: o.type,
      totalUGX: o.totalUGX,
      status,
      method: payment.method,
      items: o.items.map((i) => ({
        id: i.material.id,
        title: i.material.title,
        slug: i.material.slug,
        priceUGX: i.priceUGX,
      })),
      plan: o.subscription?.plan.name ?? (o.accessPass ? passName(o.accessPass.plan) : null),
      kind: o.subscription?.schoolId ? 'school' : o.subscription?.institutionId ? 'institution' : null,
      passEndsAt: o.accessPass?.endsAt ?? null,
      retryUrl: status === 'PENDING' ? payment.redirectUrl : null,
    };
  }

  // ───────────────────────── history ─────────────────────────

  async myOrders(user: RequestUser) {
    const orders = await this.prisma.order.findMany({
      where: { userId: user.id, type: 'MATERIALS' },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        items: { include: { material: { select: { id: true, title: true, slug: true } } } },
        payments: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    return orders.map((o) => ({
      id: o.id,
      merchantRef: o.merchantRef,
      totalUGX: o.totalUGX,
      status: o.status,
      createdAt: o.createdAt,
      paidAt: o.paidAt,
      method: o.payments[0]?.method ?? null,
      retryUrl: o.status === 'PENDING' ? (o.payments[0]?.redirectUrl ?? null) : null,
      items: o.items.map((i) => ({
        id: i.material.id,
        title: i.material.title,
        slug: i.material.slug,
        priceUGX: i.priceUGX,
      })),
    }));
  }

  async mySubscriptionPayments(user: RequestUser, kind: ListingKind, id?: string) {
    const listing = await this.myListing(user, kind, id);
    const orders = await this.prisma.order.findMany({
      where: {
        type: 'SUBSCRIPTION',
        subscription: kind === 'school' ? { schoolId: listing.id } : { institutionId: listing.id },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { subscription: { include: { plan: { select: { name: true } } } } },
    });
    return {
      items: orders.map((o) => ({
        id: o.id,
        merchantRef: o.merchantRef,
        totalUGX: o.totalUGX,
        status: o.status,
        createdAt: o.createdAt,
        paidAt: o.paidAt,
        plan: o.subscription?.plan.name ?? null,
        startsAt: o.subscription?.startsAt ?? null,
        endsAt: o.subscription?.endsAt ?? null,
      })),
    };
  }

  /** Pending payments older than 15 minutes whose IPN never arrived: ask Pesapal (run by the scheduler). */
  async reconcilePending(maxAgeHours = 48) {
    const rows = await this.prisma.payment.findMany({
      where: {
        trackingId: { not: null },
        createdAt: { lt: new Date(Date.now() - 15 * 60_000), gt: new Date(Date.now() - maxAgeHours * 36e5) },
        OR: [{ status: 'PENDING' }, { status: 'FAILED', createdAt: { gt: new Date(Date.now() - RETRY) } }],
      },
      take: 200,
      select: { trackingId: true },
    });
    let changed = 0;
    for (const r of rows) {
      try {
        if ((await this.handle(r.trackingId!)).changed) changed++;
      } catch (e) {
        this.logger.warn(`Reconcile ${r.trackingId} failed: ${(e as Error).message}`);
      }
    }
    // Orders nobody paid within 48 h are closed so they do not clutter history.
    const stale = await this.prisma.order.updateMany({
      where: { status: 'PENDING', createdAt: { lt: new Date(Date.now() - maxAgeHours * 36e5) } },
      data: { status: 'CANCELLED' },
    });
    await this.prisma.subscription.updateMany({
      where: { status: 'PENDING_PAYMENT', createdAt: { lt: new Date(Date.now() - maxAgeHours * 36e5) } },
      data: { status: 'CANCELLED' },
    });
    await this.prisma.accessPass.updateMany({
      where: { status: 'PENDING_PAYMENT', createdAt: { lt: new Date(Date.now() - maxAgeHours * 36e5) } },
      data: { status: 'CANCELLED' },
    });
    return { checked: rows.length, changed, cancelled: stale.count };
  }
}
