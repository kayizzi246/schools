import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@edu/db';
import {
  BURSARY_LEVELS,
  slugify,
  type BursaryInput,
  type BursarySearch,
  type DecisionInput,
} from '@edu/shared';
import { AuditService } from '../audit/audit.service';
import type { RequestUser } from '../common/request-user';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { publicUrl } from '../storage/storage.util';
import { hasBadge } from '../listings/badge';

type Kind = 'school' | 'institution';
export const BURSARY_PAGE_SIZE = 20;

const owner = (kind: Kind, id: string) => (kind === 'school' ? { schoolId: id } : { institutionId: id });
/** Start of today in Kampala (UTC+3), as a UTC instant: a bursary is open through its deadline day. */
const todayKampala = () => {
  const now = new Date(Date.now() + 3 * 3600_000);
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
};
const toDate = (d: string | null | undefined) => (d ? new Date(`${d}T00:00:00Z`) : null);

const providerSelect = {
  select: {
    name: true,
    slug: true,
    status: true,
    logoKey: true,
    district: { select: { name: true, slug: true } },
    photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 1, select: { key: true } },
  },
} satisfies Prisma.SchoolDefaultArgs;

/**
 * Bursaries directory. Schools and institutions add bursaries in their dashboard; every new or edited bursary
 * waits for a moderator (status PENDING) and is listed only when PUBLISHED, its listing is VERIFIED and its
 * deadline has not passed.
 */
@Injectable()
export class BursariesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notify: NotificationService,
  ) {}

  // ───────────── dashboard (ownership is checked by the manage controller) ─────────────

  async forListing(kind: Kind, id: string) {
    const rows = await this.prisma.bursary.findMany({
      where: owner(kind, id),
      orderBy: [{ createdAt: 'desc' }],
    });
    return rows.map((b) => this.dashboardView(b));
  }

  async create(user: RequestUser, kind: Kind, id: string, input: BursaryInput) {
    const listing = await this.listingName(kind, id);
    const b = await this.prisma.bursary.create({
      data: {
        ...this.data(input),
        ...owner(kind, id),
        slug: await this.uniqueSlug(`${input.title} ${listing}`),
        ...this.statusFor(user, null),
      },
    });
    await this.audit.log({
      actorId: user.id,
      entity: 'Bursary',
      entityId: b.id,
      action: 'create',
      after: { title: b.title, status: b.status },
    });
    if (b.status === 'PUBLISHED') this.audit.revalidate(['bursaries']);
    return this.dashboardView(b);
  }

  /** The super admin's own bursaries need no check: listed at once (owner, 2026-12-28). */
  private statusFor(user: RequestUser, publishedAt: Date | null) {
    return user.role === 'SUPER_ADMIN'
      ? { status: 'PUBLISHED' as const, publishedAt: publishedAt ?? new Date() }
      : { status: 'PENDING' as const };
  }

  /** Any edit goes back to Pending: it leaves the directory until a moderator checks it again. */
  async update(user: RequestUser, kind: Kind, id: string, bursaryId: string, input: BursaryInput) {
    const before = await this.mine(kind, id, bursaryId);
    const b = await this.prisma.bursary.update({
      where: { id: bursaryId },
      data: { ...this.data(input), ...this.statusFor(user, before.publishedAt), rejectionReason: null },
    });
    await this.audit.log({
      actorId: user.id,
      entity: 'Bursary',
      entityId: b.id,
      action: 'update',
      before: { title: before.title, status: before.status },
      after: { title: b.title, status: b.status },
    });
    if ([before.status, b.status].includes('PUBLISHED')) this.audit.revalidate(['bursaries']);
    return this.dashboardView(b);
  }

  async remove(user: RequestUser, kind: Kind, id: string, bursaryId: string) {
    const before = await this.mine(kind, id, bursaryId);
    await this.prisma.bursary.delete({ where: { id: bursaryId } });
    await this.audit.log({
      actorId: user.id,
      entity: 'Bursary',
      entityId: bursaryId,
      action: 'delete',
      before: { title: before.title, status: before.status },
    });
    if (before.status === 'PUBLISHED') this.audit.revalidate(['bursaries']);
    return { ok: true };
  }

  // ───────────── public directory ─────────────

  private publicWhere(p: Omit<BursarySearch, 'page' | 'level'>, open: boolean): Prisma.BursaryWhereInput {
    const verified = { status: 'VERIFIED' as const };
    const inDistrict = p.district ? { district: { slug: p.district } } : {};
    const and: Prisma.BursaryWhereInput[] = [
      { status: 'PUBLISHED' },
      { OR: [{ deadline: null }, { deadline: { gte: todayKampala() } }] },
      {
        OR: [{ school: { ...verified, ...inDistrict } }, { institution: { ...verified, ...inDistrict } }],
      },
    ];
    if (p.cover) and.push({ cover: p.cover });
    if (p.q) {
      const has = { contains: p.q, mode: 'insensitive' as const };
      // Without a pass only the title is searched, so a search cannot tell who gives the bursary.
      and.push({
        OR: open
          ? [{ title: has }, { eligibility: has }, { school: { name: has } }, { institution: { name: has } }]
          : [{ title: has }],
      });
    }
    return { AND: and };
  }

  /**
   * The directory. `open` = the visitor has a pass. Without one the list shows what a bursary covers and its
   * deadline; who gives it, who can apply and how are left out of the answer (owner, 2026-12-28).
   */
  async search(p: BursarySearch, open: boolean) {
    const base = this.publicWhere(p, open);
    const where: Prisma.BursaryWhereInput = p.level ? { AND: [base, { levels: { has: p.level } }] } : base;
    const [total, allCount, rows, ...levelCounts] = await Promise.all([
      this.prisma.bursary.count({ where }),
      this.prisma.bursary.count({ where: base }),
      this.prisma.bursary.findMany({
        where,
        // Closing soonest first; open-all-year ones after, newest first.
        orderBy: [{ deadline: { sort: 'asc', nulls: 'last' } }, { publishedAt: 'desc' }],
        skip: (p.page - 1) * BURSARY_PAGE_SIZE,
        take: BURSARY_PAGE_SIZE,
        include: {
          school: {
            select: {
              ...providerSelect.select,
              needsClaim: true,
              _count: { select: { memberships: true } },
            },
          },
          institution: providerSelect,
        },
      }),
      ...BURSARY_LEVELS.map((level) =>
        this.prisma.bursary.count({ where: { AND: [base, { levels: { has: level } }] } }),
      ),
    ]);
    return {
      locked: !open,
      total,
      page: p.page,
      pageSize: BURSARY_PAGE_SIZE,
      allCount,
      levelCounts: Object.fromEntries(BURSARY_LEVELS.map((l, i) => [l, levelCounts[i] ?? 0])),
      items: rows.map((b) => {
        const prov = b.school ?? b.institution;
        return {
          id: b.id,
          title: b.title,
          levels: b.levels,
          cover: b.cover,
          percentOff: b.percentOff,
          amountUGX: b.amountUGX,
          places: b.places,
          deadline: b.deadline,
          eligibility: open ? b.eligibility : null,
          howToApply: open ? b.howToApply : null,
          provider:
            (open &&
              prov && {
                kind: b.school ? ('school' as const) : ('institution' as const),
                verified: b.school ? hasBadge(b.school) : true,
                name: prov.name,
                slug: prov.slug,
                district: prov.district.name,
                logoUrl: prov.logoKey ? publicUrl(prov.logoKey) : null,
                imageUrl: prov.photos[0] ? publicUrl(prov.photos[0].key) : null,
              }) ||
            null,
        };
      }),
    };
  }

  // ───────────── moderation ─────────────

  pendingCount() {
    return this.prisma.bursary.count({ where: { status: 'PENDING' } });
  }

  async pending() {
    const rows = await this.prisma.bursary.findMany({
      where: { status: 'PENDING' },
      orderBy: { updatedAt: 'asc' },
      take: 100,
      include: { school: { select: { name: true } }, institution: { select: { name: true } } },
    });
    return rows.map((b) => ({
      kind: 'bursary' as const,
      id: b.id,
      title: b.title,
      subtitle: (b.school ?? b.institution)?.name ?? '',
      label: b.publishedAt ? 'Bursary edit' : 'New bursary',
      submittedAt: b.updatedAt,
    }));
  }

  async detail(id: string) {
    const b = await this.prisma.bursary.findUnique({
      where: { id },
      include: {
        school: { select: { name: true, slug: true, status: true } },
        institution: { select: { name: true, slug: true, status: true } },
      },
    });
    if (!b) throw new NotFoundException('Bursary not found');
    const prov = b.school ?? b.institution;
    return {
      ...this.dashboardView(b),
      provider: prov && {
        kind: b.school ? 'school' : 'institution',
        name: prov.name,
        slug: prov.slug,
        status: prov.status,
      },
    };
  }

  async decide(admin: RequestUser, id: string, d: DecisionInput) {
    const b = await this.prisma.bursary.findUnique({ where: { id } });
    if (!b) throw new NotFoundException('Bursary not found');
    if (b.status !== 'PENDING') throw new BadRequestException('This bursary is not waiting for review');
    const approve = d.decision === 'approve';
    const reason = approve ? null : d.decision === 'changes' ? `Changes needed: ${d.reason}` : d.reason;
    const data = approve
      ? { status: 'PUBLISHED' as const, publishedAt: b.publishedAt ?? new Date(), rejectionReason: null }
      : { status: 'REJECTED' as const, rejectionReason: reason };
    await this.prisma.$transaction(async (tx) => {
      await tx.bursary.update({ where: { id }, data });
      await this.audit.log(
        {
          actorId: admin.id,
          entity: 'Bursary',
          entityId: id,
          action: approve ? 'publish' : d.decision === 'changes' ? 'request_changes' : 'reject',
          before: { status: b.status },
          after: { status: data.status },
          reason,
        },
        tx,
      );
    });
    const owners = await this.prisma.membership.findMany({
      where: {
        ...(b.schoolId ? { schoolId: b.schoolId } : { institutionId: b.institutionId }),
        role: 'OWNER',
      },
      select: { userId: true },
    });
    for (const o of owners) {
      await this.notify.send({
        userId: o.userId,
        template: approve ? 'bursary_approved' : 'bursary_rejected',
        data: { title: b.title, reason: reason ?? '' },
      });
    }
    this.audit.revalidate(['bursaries']);
    return { status: data.status };
  }

  // ───────────── helpers ─────────────

  private data(input: BursaryInput) {
    return {
      title: input.title,
      levels: input.levels,
      cover: input.cover,
      percentOff: input.percentOff,
      amountUGX: input.amountUGX,
      places: input.places,
      deadline: toDate(input.deadline),
      eligibility: input.eligibility,
      howToApply: input.howToApply,
    };
  }

  private dashboardView(b: {
    id: string;
    slug: string;
    title: string;
    levels: string[];
    cover: string;
    percentOff: number | null;
    amountUGX: number | null;
    places: number | null;
    deadline: Date | null;
    eligibility: string;
    howToApply: string;
    status: string;
    rejectionReason: string | null;
    publishedAt: Date | null;
    updatedAt: Date;
  }) {
    return {
      id: b.id,
      slug: b.slug,
      title: b.title,
      levels: b.levels,
      cover: b.cover,
      percentOff: b.percentOff,
      amountUGX: b.amountUGX,
      places: b.places,
      deadline: b.deadline ? b.deadline.toISOString().slice(0, 10) : null,
      eligibility: b.eligibility,
      howToApply: b.howToApply,
      status: b.status,
      rejectionReason: b.rejectionReason,
      publishedAt: b.publishedAt,
      updatedAt: b.updatedAt,
    };
  }

  private async mine(kind: Kind, id: string, bursaryId: string) {
    const b = await this.prisma.bursary.findFirst({ where: { id: bursaryId, ...owner(kind, id) } });
    if (!b) throw new NotFoundException('Bursary not found');
    return b;
  }

  private async listingName(kind: Kind, id: string) {
    const l =
      kind === 'school'
        ? await this.prisma.school.findUnique({ where: { id }, select: { name: true } })
        : await this.prisma.institution.findUnique({ where: { id }, select: { name: true } });
    if (!l) throw new NotFoundException('Listing not found');
    return l.name;
  }

  private async uniqueSlug(base: string) {
    const root = slugify(base).slice(0, 80) || 'bursary';
    for (let n = 1; ; n++) {
      const slug = n === 1 ? root : `${root}-${n}`;
      if (!(await this.prisma.bursary.findUnique({ where: { slug }, select: { id: true } }))) return slug;
    }
  }
}
