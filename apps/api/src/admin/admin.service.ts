import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type PayoutStatus, type PlanCode, type Role, type UserStatus } from '@edu/db';
import { ROLES, normalizeUgPhone, slugify, type SiteContent } from '@edu/shared';
import { AuditService } from '../audit/audit.service';
import type { RequestUser } from '../common/request-user';
import { NotificationService } from '../notifications/notification.service';
import { attachPlans } from '../payments/waiting-terms';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { ModerationService } from './moderation.service';

const PAGE = 30;

/** Platform administration (SUPER_ADMIN), plus the overview moderators also see. */
@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notify: NotificationService,
    private readonly settings: SettingsService,
    private readonly moderation: ModerationService,
  ) {}

  async overview() {
    const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    const [
      queue,
      schools,
      institutions,
      materials,
      revenue,
      commission,
      payoutsWaiting,
      users,
      enquiries30d,
      recent,
    ] = await Promise.all([
      this.moderation.counts(),
      this.prisma.school.count({ where: { status: 'VERIFIED' } }),
      this.prisma.institution.count({ where: { status: 'VERIFIED' } }),
      this.prisma.material.count({ where: { status: 'PUBLISHED' } }),
      this.prisma.order.aggregate({
        where: { status: 'PAID', paidAt: { gte: monthStart } },
        _sum: { totalUGX: true },
      }),
      this.prisma.earning.aggregate({
        where: { createdAt: { gte: monthStart } },
        _sum: { commissionUGX: true },
      }),
      this.prisma.payout.count({ where: { status: { in: ['REQUESTED', 'APPROVED'] } } }),
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.enquiry.count({ where: { createdAt: { gte: new Date(Date.now() - 30 * 864e5) } } }),
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: { actor: { select: { name: true } } },
      }),
    ]);
    return {
      kpis: {
        waiting: queue.all,
        liveSchools: schools,
        liveInstitutions: institutions,
        publishedMaterials: materials,
        revenueThisMonthUGX: revenue._sum.totalUGX ?? 0,
        commissionThisMonthUGX: commission._sum.commissionUGX ?? 0,
        payoutsWaiting,
        users,
        enquiries30d,
      },
      queue,
      recent: recent.map((a) => ({
        id: a.id,
        actor: a.actor?.name ?? 'System',
        entity: a.entity,
        action: a.action,
        createdAt: a.createdAt,
      })),
    };
  }

  /**
   * The super admin's home page (owner, 2026-12-19): the last `days` days next to the same time before them, the
   * newest listings, how many listings are live, and where the messages to schools come from.
   */
  async dashboard(days: number) {
    const now = Date.now();
    const from = new Date(now - days * 864e5);
    const before = new Date(now - 2 * days * 864e5);
    const inPeriod = { gte: from };
    const inBefore = { gte: before, lt: from };
    const paid = (paidAt: Prisma.DateTimeFilter) =>
      this.prisma.order.aggregate({ where: { status: 'PAID', paidAt }, _sum: { totalUGX: true } });
    const listed = {
      where: { status: { not: 'DRAFT' as const } },
      orderBy: { createdAt: 'desc' as const },
      take: 12,
      select: {
        id: true,
        slug: true,
        name: true,
        status: true,
        profileScore: true,
        createdAt: true,
        memberships: {
          where: { role: 'OWNER' as const },
          take: 1,
          select: { user: { select: { name: true } } },
        },
      },
    };
    const [
      paidNow,
      paidBefore,
      leadsNow,
      leadsBefore,
      leadsOpen,
      users,
      usersNow,
      schoolsNow,
      institutionsNow,
      schoolStatus,
      institutionStatus,
      schools,
      institutions,
      districts,
      series,
    ] = await Promise.all([
      paid(inPeriod),
      paid(inBefore),
      this.prisma.enquiry.count({ where: { createdAt: inPeriod } }),
      this.prisma.enquiry.count({ where: { createdAt: inBefore } }),
      this.prisma.enquiry.count({ where: { createdAt: inPeriod, status: 'NEW' } }),
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { createdAt: inPeriod, deletedAt: null } }),
      this.prisma.school.count({ where: { status: { not: 'DRAFT' }, createdAt: inPeriod } }),
      this.prisma.institution.count({ where: { status: { not: 'DRAFT' }, createdAt: inPeriod } }),
      this.prisma.school.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.institution.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.school.findMany(listed),
      this.prisma.institution.findMany(listed),
      this.prisma.$queryRaw<{ name: string; count: number }[]>`
        SELECT d.name, count(*)::int AS count
          FROM "Enquiry" e
          LEFT JOIN "School" s ON s.id = e."schoolId"
          LEFT JOIN "Institution" i ON i.id = e."institutionId"
          JOIN "District" d ON d.id = COALESCE(s."districtId", i."districtId")
         WHERE e."createdAt" >= ${from}
         GROUP BY d.name ORDER BY count DESC, d.name LIMIT 7`,
      this.dailySeries(from),
    ]);
    const split = (rows: { status: string; _count: { _all: number } }[]) => {
      const n = (s: string) => rows.find((r) => r.status === s)?._count._all ?? 0;
      return { live: n('VERIFIED'), waiting: n('PENDING'), stopped: n('REJECTED') + n('SUSPENDED') };
    };
    const row = (kind: 'school' | 'institution') => (x: (typeof schools)[number]) => ({
      kind,
      id: x.id,
      slug: x.slug,
      name: x.name,
      owner: x.memberships[0]?.user.name ?? null,
      status: x.status,
      score: x.profileScore,
      createdAt: x.createdAt,
    });
    return {
      days,
      payments: { now: paidNow._sum.totalUGX ?? 0, before: paidBefore._sum.totalUGX ?? 0 },
      leads: { now: leadsNow, before: leadsBefore, answered: leadsNow - leadsOpen },
      users: { total: users, added: usersNow },
      listingsAdded: schoolsNow + institutionsNow,
      progress: { school: split(schoolStatus), institution: split(institutionStatus) },
      latest: [...schools.map(row('school')), ...institutions.map(row('institution'))].sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
      ),
      districts,
      series,
    };
  }

  /** One row per Kampala day since `from`. The first day only counts from that hour, so the days add up to the totals. */
  private dailySeries(from: Date) {
    const day = (column: string) =>
      Prisma.raw(`(${column} AT TIME ZONE 'UTC' AT TIME ZONE 'Africa/Kampala')::date`);
    return this.prisma.$queryRaw<
      { day: string; payments: number; leads: number; users: number; listings: number }[]
    >`
      WITH paid AS (SELECT ${day('"paidAt"')} AS d, sum("totalUGX")::float8 AS n FROM "Order"
                     WHERE status = 'PAID' AND "paidAt" >= ${from} GROUP BY 1),
           leads AS (SELECT ${day('"createdAt"')} AS d, count(*)::int AS n FROM "Enquiry"
                      WHERE "createdAt" >= ${from} GROUP BY 1),
           people AS (SELECT ${day('"createdAt"')} AS d, count(*)::int AS n FROM "User"
                       WHERE "createdAt" >= ${from} AND "deletedAt" IS NULL GROUP BY 1),
           listed AS (SELECT ${day('"createdAt"')} AS d, count(*)::int AS n
                        FROM (SELECT "createdAt" FROM "School" WHERE status <> 'DRAFT' AND "createdAt" >= ${from}
                              UNION ALL
                              SELECT "createdAt" FROM "Institution" WHERE status <> 'DRAFT' AND "createdAt" >= ${from}) x
                       GROUP BY 1)
      SELECT to_char(g.d, 'YYYY-MM-DD') AS day, COALESCE(paid.n, 0) AS payments, COALESCE(leads.n, 0) AS leads,
             COALESCE(people.n, 0) AS users, COALESCE(listed.n, 0) AS listings
        FROM generate_series((${from}::timestamptz AT TIME ZONE 'Africa/Kampala')::date,
                             (now() AT TIME ZONE 'Africa/Kampala')::date, '1 day') g(d)
        LEFT JOIN paid ON paid.d = g.d::date
        LEFT JOIN leads ON leads.d = g.d::date
        LEFT JOIN people ON people.d = g.d::date
        LEFT JOIN listed ON listed.d = g.d::date
       ORDER BY g.d`;
  }

  // ───────────────────────── users ─────────────────────────

  async users(q: { q?: string; role?: string; status?: string; page?: number }) {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(q.q && {
        OR: [
          { name: { contains: q.q, mode: 'insensitive' } },
          { phone: { contains: q.q.replace(/\s/g, '') } },
          { email: { contains: q.q, mode: 'insensitive' } },
        ],
      }),
      ...((ROLES as readonly string[]).includes(q.role ?? '') && { role: q.role as Role }),
      ...(['ACTIVE', 'SUSPENDED'].includes(q.status ?? '') && { status: q.status as UserStatus }),
    };
    const page = Math.max(1, q.page ?? 1);
    const [total, rows] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE,
        take: PAGE,
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          role: true,
          status: true,
          isPhoneVerified: true,
          lastLoginAt: true,
          createdAt: true,
          memberships: {
            select: { school: { select: { name: true } }, institution: { select: { name: true } } },
          },
          _count: { select: { orders: { where: { status: 'PAID' } } } },
          // Not paid yet: the money may still come.
          orders: { where: { status: 'PENDING' }, select: { id: true }, take: 1 },
        },
      }),
    ]);
    return {
      total,
      page,
      pageSize: PAGE,
      items: rows.map(({ memberships, _count, orders, ...u }) => ({
        ...u,
        runs: memberships.flatMap((m) => m.school?.name ?? m.institution?.name ?? []),
        paid: _count.orders,
        openPayment: orders.length > 0,
      })),
    };
  }

  async updateUser(admin: RequestUser, id: string, input: { role?: Role; status?: UserStatus }) {
    if (id === admin.id) throw new BadRequestException('You cannot change your own account here');
    const before = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { role: true, status: true },
    });
    if (!before) throw new NotFoundException('User not found');
    const u = await this.prisma.user.update({
      where: { id },
      data: input,
      select: { id: true, role: true, status: true },
    });
    if (input.status === 'SUSPENDED' || (input.role && input.role !== before.role)) {
      // Force a fresh login so the new role/status applies everywhere.
      await this.prisma.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    await this.audit.log({
      actorId: admin.id,
      entity: 'User',
      entityId: id,
      action: 'update',
      before,
      after: input,
    });
    return u;
  }

  // ───────────────────────── listing owners ─────────────────────────

  /**
   * Link an owner account to a listing that has none (bulk-imported listings). The person registers first as a
   * school/institution account; one account manages at most one listing of each kind (same rule as self sign-up).
   */
  async assignOwner(admin: RequestUser, kind: 'school' | 'institution', id: string, rawPhone: string) {
    const phone = normalizeUgPhone(rawPhone);
    if (!phone) throw new BadRequestException('Enter a valid Ugandan phone number');
    const where = kind === 'school' ? { schoolId: id } : { institutionId: id };
    const listing =
      kind === 'school'
        ? await this.prisma.school.findUnique({ where: { id }, select: { id: true, name: true } })
        : await this.prisma.institution.findUnique({ where: { id }, select: { id: true, name: true } });
    if (!listing) throw new NotFoundException('Listing not found');
    const user = await this.prisma.user.findUnique({
      where: { phone },
      select: { id: true, name: true, role: true },
    });
    if (!user)
      throw new NotFoundException(`No account with ${phone}. Ask the owner to register as a ${kind} first.`);
    const need = kind === 'school' ? 'SCHOOL_ADMIN' : 'INSTITUTION_ADMIN';
    if (user.role !== need)
      throw new BadRequestException(`${user.name} is not registered as a ${kind} account`);
    const [owner, other] = await Promise.all([
      this.prisma.membership.findFirst({ where: { ...where, role: 'OWNER' }, select: { id: true } }),
      this.prisma.membership.findFirst({
        where: {
          userId: user.id,
          ...(kind === 'school' ? { schoolId: { not: null } } : { institutionId: { not: null } }),
        },
        select: { id: true },
      }),
    ]);
    if (owner) throw new ConflictException('This listing already has an owner');
    if (other) throw new ConflictException(`${user.name} already manages another ${kind}`);
    await this.prisma.$transaction(async (tx) => {
      await tx.membership.create({ data: { userId: user.id, role: 'OWNER', ...where } });
      await attachPlans(tx, user.id, where);
    });
    await this.audit.log({
      actorId: admin.id,
      entity: kind === 'school' ? 'School' : 'Institution',
      entityId: id,
      action: 'assign_owner',
      after: { userId: user.id, phone },
    });
    if (kind === 'school') {
      const { slug } = await this.prisma.school.findUniqueOrThrow({ where: { id }, select: { slug: true } });
      this.audit.revalidate([`school:${slug}`, 'listings']);
    }
    return { ok: true, owner: { id: user.id, name: user.name } };
  }

  // ───────────────────────── lists ─────────────────────────

  async lists() {
    const [subjects, facilities, districts] = await Promise.all([
      this.prisma.subject.findMany({
        orderBy: { name: 'asc' },
        include: { _count: { select: { materials: true } } },
      }),
      this.prisma.facility.findMany({
        orderBy: { name: 'asc' },
        include: { _count: { select: { schools: true } } },
      }),
      this.prisma.district.findMany({
        orderBy: { name: 'asc' },
        include: {
          region: { select: { name: true } },
          _count: { select: { schools: true, institutions: true } },
        },
      }),
    ]);
    return {
      subjects: subjects.map((s) => ({ slug: s.slug, name: s.name, used: s._count.materials })),
      facilities: facilities.map((f) => ({ slug: f.slug, name: f.name, used: f._count.schools })),
      districts: districts.map((d) => ({
        slug: d.slug,
        name: d.name,
        region: d.region.name,
        used: d._count.schools + d._count.institutions,
      })),
    };
  }

  async addListItem(admin: RequestUser, kind: 'subjects' | 'facilities', name: string) {
    const slug = slugify(name);
    if (!slug) throw new BadRequestException('Enter a name');
    try {
      const row =
        kind === 'subjects'
          ? await this.prisma.subject.create({ data: { slug, name } })
          : await this.prisma.facility.create({ data: { slug, name } });
      await this.audit.log({
        actorId: admin.id,
        entity: kind === 'subjects' ? 'Subject' : 'Facility',
        entityId: row.id,
        action: 'create',
        after: { slug, name },
      });
      return { slug, name };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new BadRequestException('That name already exists');
      throw e;
    }
  }

  async removeListItem(admin: RequestUser, kind: 'subjects' | 'facilities', slug: string) {
    if (kind === 'subjects') {
      const s = await this.prisma.subject.findUnique({
        where: { slug },
        include: { _count: { select: { materials: true } } },
      });
      if (!s) throw new NotFoundException('Not found');
      if (s._count.materials)
        throw new BadRequestException(`Used by ${s._count.materials} materials, so it cannot be removed`);
      await this.prisma.subject.delete({ where: { slug } });
      await this.audit.log({
        actorId: admin.id,
        entity: 'Subject',
        entityId: s.id,
        action: 'delete',
        before: { slug, name: s.name },
      });
    } else {
      const f = await this.prisma.facility.findUnique({
        where: { slug },
        include: { _count: { select: { schools: true } } },
      });
      if (!f) throw new NotFoundException('Not found');
      if (f._count.schools)
        throw new BadRequestException(`Used by ${f._count.schools} schools, so it cannot be removed`);
      await this.prisma.facility.delete({ where: { slug } });
      await this.audit.log({
        actorId: admin.id,
        entity: 'Facility',
        entityId: f.id,
        action: 'delete',
        before: { slug, name: f.name },
      });
    }
    return { ok: true };
  }

  // ───────────────────────── featured ─────────────────────────

  async featured() {
    const now = new Date();
    const live = { isFeatured: true, OR: [{ featuredUntil: null }, { featuredUntil: { gt: now } }] };
    const [schools, institutions] = await Promise.all([
      this.prisma.school.findMany({
        where: live,
        select: {
          id: true,
          name: true,
          slug: true,
          featuredUntil: true,
          planCode: true,
          district: { select: { name: true } },
        },
        orderBy: { featuredUntil: 'asc' },
      }),
      this.prisma.institution.findMany({
        where: live,
        select: {
          id: true,
          name: true,
          slug: true,
          featuredUntil: true,
          planCode: true,
          district: { select: { name: true } },
        },
        orderBy: { featuredUntil: 'asc' },
      }),
    ]);
    return {
      featuredPerPage: await this.settings.get('featuredPerPage', 3),
      items: [
        ...schools.map((s) => ({
          type: 'SCHOOL' as const,
          id: s.id,
          name: s.name,
          slug: s.slug,
          district: s.district.name,
          until: s.featuredUntil,
          planCode: s.planCode,
        })),
        ...institutions.map((i) => ({
          type: 'INSTITUTION' as const,
          id: i.id,
          name: i.name,
          slug: i.slug,
          district: i.district.name,
          until: i.featuredUntil,
          planCode: i.planCode,
        })),
      ],
    };
  }

  async setFeatured(admin: RequestUser, type: 'SCHOOL' | 'INSTITUTION', id: string, until: Date | null) {
    if (until && until.getTime() <= Date.now())
      throw new BadRequestException('The end date must be in the future');
    const row =
      type === 'SCHOOL'
        ? await this.prisma.school.findUnique({ where: { id } })
        : await this.prisma.institution.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Listing not found');
    if (until && row.status !== 'VERIFIED')
      throw new BadRequestException('Only verified listings can be featured');
    const data = until
      ? { isFeatured: true, featuredUntil: until }
      : { isFeatured: false, featuredUntil: null };
    if (type === 'SCHOOL') await this.prisma.school.update({ where: { id }, data });
    else await this.prisma.institution.update({ where: { id }, data });
    await this.audit.log({
      actorId: admin.id,
      entity: type === 'SCHOOL' ? 'School' : 'Institution',
      entityId: id,
      action: until ? 'feature' : 'unfeature',
      before: { isFeatured: row.isFeatured, featuredUntil: row.featuredUntil },
      after: data,
    });
    this.audit.revalidate([`${type === 'SCHOOL' ? 'school' : 'institution'}:${row.slug}`, 'listings']);
    return { ok: true };
  }

  /** Verified listings matching a name, for the "add featured" picker. */
  async findListings(q: string) {
    const where = { status: 'VERIFIED' as const, name: { contains: q, mode: 'insensitive' as const } };
    const [s, i] = await Promise.all([
      this.prisma.school.findMany({
        where,
        take: 8,
        select: { id: true, name: true, district: { select: { name: true } } },
      }),
      this.prisma.institution.findMany({
        where,
        take: 8,
        select: { id: true, name: true, district: { select: { name: true } } },
      }),
    ]);
    return [
      ...s.map((x) => ({ type: 'SCHOOL' as const, id: x.id, name: x.name, district: x.district.name })),
      ...i.map((x) => ({ type: 'INSTITUTION' as const, id: x.id, name: x.name, district: x.district.name })),
    ];
  }

  // ───────────────────────── plans & settings ─────────────────────────

  plans() {
    return this.prisma.plan.findMany({ orderBy: { priceUGX: 'asc' } });
  }

  async updatePlan(
    admin: RequestUser,
    code: PlanCode,
    input: { name: string; priceUGX: number; periodDays: number; features: string[]; active: boolean },
  ) {
    const before = await this.prisma.plan.findUnique({ where: { code } });
    if (!before) throw new NotFoundException('Plan not found');
    if (code === 'FREE' && (input.priceUGX !== 0 || !input.active))
      throw new BadRequestException('The Free plan must stay free and active');
    const p = await this.prisma.plan.update({ where: { code }, data: input });
    await this.audit.log({
      actorId: admin.id,
      entity: 'Plan',
      entityId: p.id,
      action: 'update',
      before,
      after: input,
    });
    return p;
  }

  async getSettings() {
    return this.settings.all();
  }

  async updateSettings(admin: RequestUser, input: Record<string, unknown>) {
    const before = await this.settings.all();
    for (const [k, v] of Object.entries(input))
      await this.settings.set(k as keyof typeof before, v, admin.id);
    await this.audit.log({
      actorId: admin.id,
      entity: 'Setting',
      entityId: 'settings',
      action: 'update',
      before: Object.fromEntries(Object.keys(input).map((k) => [k, before[k as keyof typeof before]])),
      after: input,
    });
    return this.settings.all();
  }

  siteContent() {
    return this.settings.siteContent();
  }

  /** Words and contacts of the public website: saved, logged, and the public pages refreshed at once. */
  async updateSiteContent(admin: RequestUser, input: SiteContent) {
    const before = await this.settings.siteContent();
    await this.settings.set(SettingsService.SITE, input, admin.id);
    await this.audit.log({
      actorId: admin.id,
      entity: 'Setting',
      entityId: SettingsService.SITE,
      action: 'update',
      before,
      after: input,
    });
    this.audit.revalidate(['site']);
    return this.settings.siteContent();
  }

  // ───────────────────────── payouts ─────────────────────────

  async payouts(status?: PayoutStatus) {
    const rows = await this.prisma.payout.findMany({
      where: status ? { status } : {},
      orderBy: { requestedAt: 'desc' },
      take: 200,
      include: {
        provider: { select: { displayName: true, balanceUGX: true, user: { select: { phone: true } } } },
      },
    });
    return rows.map((p) => ({
      ...p,
      providerName: p.provider.displayName,
      providerPhone: p.provider.user.phone,
      balanceUGX: p.provider.balanceUGX,
      provider: undefined,
    }));
  }

  async payoutAction(
    admin: RequestUser,
    id: string,
    action: 'approve' | 'reject' | 'paid',
    extra: { reason?: string; reference?: string },
  ) {
    const p = await this.prisma.payout.findUnique({
      where: { id },
      include: { provider: { select: { userId: true } } },
    });
    if (!p) throw new NotFoundException('Payout not found');
    const allowed: Record<typeof action, PayoutStatus[]> = {
      approve: ['REQUESTED'],
      reject: ['REQUESTED', 'APPROVED'],
      paid: ['APPROVED'],
    };
    if (!allowed[action].includes(p.status))
      throw new BadRequestException(`Cannot ${action} a payout that is ${p.status.toLowerCase()}`);
    if (action === 'reject' && !extra.reason) throw new BadRequestException('Give a reason');
    if (action === 'paid' && !extra.reference)
      throw new BadRequestException('Enter the Mobile Money / bank reference');
    const updated = await this.prisma.$transaction(async (tx) => {
      // Conditional update so two admins clicking at once cannot both act.
      const data =
        action === 'approve'
          ? { status: 'APPROVED' as const, approvedById: admin.id, approvedAt: new Date() }
          : action === 'paid'
            ? { status: 'PAID' as const, paidById: admin.id, paidAt: new Date(), reference: extra.reference }
            : { status: 'REJECTED' as const, reason: extra.reason };
      const n = await tx.payout.updateMany({ where: { id, status: p.status }, data });
      if (n.count === 0) throw new BadRequestException('This payout was changed by someone else. Refresh.');
      if (action === 'reject')
        await tx.providerProfile.update({
          where: { id: p.providerId },
          data: { balanceUGX: { increment: p.amountUGX } },
        });
      await this.audit.log(
        {
          actorId: admin.id,
          entity: 'Payout',
          entityId: id,
          action,
          before: { status: p.status },
          after: data,
          reason: extra.reason ?? null,
        },
        tx,
      );
      return tx.payout.findUniqueOrThrow({ where: { id } });
    });
    if (action === 'paid')
      await this.notify.send({
        userId: p.provider.userId,
        template: 'payout_sent',
        data: { amount: String(p.amountUGX), number: p.number, reference: extra.reference ?? '' },
      });
    if (action === 'reject')
      await this.notify.send({
        userId: p.provider.userId,
        template: 'payout_rejected',
        data: { reason: extra.reason ?? '' },
      });
    return updated;
  }

  // ───────────────────────── audit & analytics ─────────────────────────

  async auditLog(q: {
    entity?: string;
    entityId?: string;
    actorId?: string;
    action?: string;
    page?: number;
  }) {
    const where: Prisma.AuditLogWhereInput = {
      ...(q.entity && { entity: q.entity }),
      ...(q.entityId && { entityId: q.entityId }),
      ...(q.actorId && { actorId: q.actorId }),
      ...(q.action && { action: { contains: q.action } }),
    };
    const page = Math.max(1, q.page ?? 1);
    const [total, rows, entities] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE,
        take: PAGE,
        include: { actor: { select: { name: true, role: true } } },
      }),
      this.prisma.auditLog.findMany({
        distinct: ['entity'],
        select: { entity: true },
        orderBy: { entity: 'asc' },
      }),
    ]);
    return {
      total,
      page,
      pageSize: PAGE,
      entities: entities.map((e) => e.entity),
      items: rows.map((r) => ({
        ...r,
        actorName: r.actor?.name ?? 'System',
        actorRole: r.actor?.role ?? null,
        actor: undefined,
      })),
    };
  }

  async searchAnalytics(days: number) {
    const since = new Date(Date.now() - Math.min(Math.max(days, 1), 365) * 864e5);
    const [totals, top, zero, filters, byCategory] = await Promise.all([
      this.prisma.$queryRaw<
        { searches: number; sessions: number; zero: number; clicked: number; avg_ms: number }[]
      >`
        SELECT count(*)::int searches, count(DISTINCT "sessionId")::int sessions, count(*) FILTER (WHERE "resultsCount" = 0)::int zero,
               count(*) FILTER (WHERE "clickedId" IS NOT NULL)::int clicked, COALESCE(avg("tookMs"),0)::int avg_ms
          FROM "SearchLog" WHERE "createdAt" >= ${since}`,
      this.prisma.$queryRaw<
        { query: string; category: string; searches: number; avg_results: number; clicks: number }[]
      >`
        SELECT lower(trim(query)) query, category::text category, count(*)::int searches, avg("resultsCount")::int avg_results, count("clickedId")::int clicks
          FROM "SearchLog" WHERE "createdAt" >= ${since} AND query IS NOT NULL AND trim(query) <> ''
         GROUP BY 1, 2 ORDER BY searches DESC LIMIT 30`,
      this.prisma.$queryRaw<{ query: string; category: string; searches: number; last: Date }[]>`
        SELECT lower(trim(query)) query, category::text category, count(*)::int searches, max("createdAt") last
          FROM "SearchLog" WHERE "createdAt" >= ${since} AND "resultsCount" = 0 AND query IS NOT NULL AND trim(query) <> ''
         GROUP BY 1, 2 ORDER BY searches DESC LIMIT 30`,
      this.prisma.$queryRaw<{ filter: string; uses: number }[]>`
        SELECT k AS "filter", count(*)::int uses FROM "SearchLog", jsonb_object_keys(filters) k
         WHERE "createdAt" >= ${since} AND jsonb_typeof(filters) = 'object' GROUP BY k ORDER BY uses DESC LIMIT 25`,
      this.prisma.$queryRaw<{ category: string; searches: number }[]>`
        SELECT category::text category, count(*)::int searches FROM "SearchLog" WHERE "createdAt" >= ${since} GROUP BY 1 ORDER BY 2 DESC`,
    ]);
    return { since, totals: totals[0], top, zero, filters, byCategory };
  }

  assertSuper(user: RequestUser) {
    if (user.role !== 'SUPER_ADMIN') throw new ForbiddenException('Only a super admin can do this');
  }
}
