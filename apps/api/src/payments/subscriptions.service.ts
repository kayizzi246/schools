import { Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { startWaitingTerms, waiting } from './waiting-terms';

const DAY = 864e5;
const kampala = (d: Date) =>
  d.toLocaleDateString('en-GB', {
    timeZone: 'Africa/Kampala',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

/** Daily plan maintenance: reminders (email 7 days before, SMS 3 days before) and downgrade to Free on expiry. */
@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotificationService,
    private readonly audit: AuditService,
  ) {}

  async daily(now = new Date()) {
    await this.startWaiting(now);
    const reminders7 = await this.remind(now, 7, 'reminder7SentAt', ['email', 'inApp']);
    const reminders3 = await this.remind(now, 3, 'reminder3SentAt', ['sms', 'inApp']);
    const expired = await this.expire(now);
    this.logger.log(
      `Subscriptions: ${reminders7} 7-day and ${reminders3} 3-day reminders, ${expired} expired`,
    );
    return { reminders7, reminders3, expired };
  }

  /** Safety net: a paid term that still waits although its listing is verified (e.g. verified another way). */
  private async startWaiting(now: Date) {
    const subs = await this.prisma.subscription.findMany({
      where: {
        ...waiting,
        OR: [{ school: { status: 'VERIFIED' } }, { institution: { status: 'VERIFIED' } }],
      },
      select: { schoolId: true, institutionId: true },
    });
    for (const s of subs)
      await this.prisma.$transaction((tx) =>
        startWaitingTerms(
          tx,
          s.schoolId ? { schoolId: s.schoolId } : { institutionId: s.institutionId! },
          now,
        ),
      );
  }

  /** Owners of listings whose last active term ends within `days` and that have not renewed. */
  private async remind(
    now: Date,
    days: number,
    field: 'reminder7SentAt' | 'reminder3SentAt',
    channels: ('email' | 'sms' | 'inApp')[],
  ) {
    const subs = await this.prisma.subscription.findMany({
      where: {
        status: 'ACTIVE',
        [field]: null,
        endsAt: { gt: now, lte: new Date(now.getTime() + days * DAY) },
      },
      include: {
        plan: true,
        school: { select: { id: true, name: true } },
        institution: { select: { id: true, name: true } },
      },
    });
    let sent = 0;
    for (const s of subs) {
      const listing = s.schoolId ? { schoolId: s.schoolId } : { institutionId: s.institutionId! };
      // Already renewed: a later active term exists.
      const renewed = await this.prisma.subscription.count({
        where: { ...listing, status: 'ACTIVE', endsAt: { gt: s.endsAt! } },
      });
      const claimed = await this.prisma.subscription.updateMany({
        where: { id: s.id, [field]: null },
        data: { [field]: now },
      });
      if (renewed || !claimed.count) continue;
      const kind = s.schoolId ? 'school' : 'institution';
      for (const userId of await this.owners(listing)) {
        await this.notify.send({
          userId,
          template: 'subscription_expiring',
          channels,
          data: {
            plan: s.plan.name,
            name: (s.school ?? s.institution)?.name,
            date: kampala(s.endsAt!),
            link: `/dashboard/${kind}/plans`,
          },
        });
      }
      sent++;
    }
    return sent;
  }

  /** Mark ended terms EXPIRED; listings with no active term left go back to Free (and lose Featured). */
  private async expire(now: Date) {
    const ended = await this.prisma.subscription.findMany({
      where: { status: 'ACTIVE', endsAt: { lte: now } },
      include: {
        plan: true,
        school: { select: { id: true, name: true, slug: true } },
        institution: { select: { id: true, name: true, slug: true } },
      },
    });
    let count = 0;
    for (const s of ended) {
      const n = await this.prisma.subscription.updateMany({
        where: { id: s.id, status: 'ACTIVE' },
        data: { status: 'EXPIRED' },
      });
      if (!n.count) continue;
      count++;
      const listing = s.schoolId ? { schoolId: s.schoolId } : { institutionId: s.institutionId! };
      const next = await this.prisma.subscription.findFirst({
        where: { ...listing, status: 'ACTIVE', endsAt: { gt: now } },
        orderBy: { startsAt: 'asc' },
        include: { plan: true },
      });
      const kind = s.schoolId ? 'school' : 'institution';
      const l = (s.school ?? s.institution)!;
      if (next) {
        // A renewal starts now: keep the paid plan.
        const data = {
          planCode: next.plan.code,
          ...(next.plan.code === 'FEATURED' ? { isFeatured: true, featuredUntil: next.endsAt } : {}),
        };
        if (s.schoolId) await this.prisma.school.update({ where: { id: s.schoolId }, data });
        else await this.prisma.institution.update({ where: { id: s.institutionId! }, data });
        continue;
      }
      // Manual featuring by an admin (featuredUntil after this term) is kept.
      const row = s.schoolId
        ? await this.prisma.school.findUniqueOrThrow({
            where: { id: s.schoolId },
            select: { featuredUntil: true },
          })
        : await this.prisma.institution.findUniqueOrThrow({
            where: { id: s.institutionId! },
            select: { featuredUntil: true },
          });
      const keepFeatured = row.featuredUntil && row.featuredUntil > now;
      const data = {
        planCode: 'FREE' as const,
        ...(keepFeatured ? {} : { isFeatured: false, featuredUntil: null }),
      };
      if (s.schoolId) await this.prisma.school.update({ where: { id: s.schoolId }, data });
      else await this.prisma.institution.update({ where: { id: s.institutionId! }, data });
      await this.audit.log({
        actorId: null,
        entity: kind === 'school' ? 'School' : 'Institution',
        entityId: l.id,
        action: 'plan_expired',
        before: { planCode: s.plan.code },
        after: data,
      });
      for (const userId of await this.owners(listing))
        await this.notify.send({
          userId,
          template: 'subscription_expired',
          channels: ['email', 'inApp'],
          data: { plan: s.plan.name, name: l.name, link: `/dashboard/${kind}/plans` },
        });
      this.audit.revalidate([`${kind}:${l.slug}`, 'listings']);
    }
    return count;
  }

  private async owners(listing: { schoolId: string } | { institutionId: string }) {
    const m = await this.prisma.membership.findMany({
      where: { ...listing, role: 'OWNER' },
      select: { userId: true },
    });
    return m.map((x) => x.userId);
  }
}
