import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { ChangeRequest, Prisma } from '@edu/db';
import type { DecisionInput, FeesInput, MaterialInput, ProgrammeInput } from '@edu/shared';
import { AuditService } from '../audit/audit.service';
import { BursariesService } from '../bursaries/bursaries.service';
import type { RequestUser } from '../common/request-user';
import { RatingsService } from '../engagement/ratings.service';
import { ManageService } from '../manage/manage.service';
import { MediaQueue } from '../media/media.queue';
import { NotificationService } from '../notifications/notification.service';
import { startWaitingTerms } from '../payments/waiting-terms';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { publicUrl } from '../storage/storage.util';

export type QueueKind = 'school' | 'institution' | 'material' | 'review' | 'change' | 'bursary';
export type QueueFilter =
  'all' | 'schools' | 'institutions' | 'materials' | 'reviews' | 'changes' | 'bursaries';
type Tx = Prisma.TransactionClient;

export interface QueueItem {
  kind: QueueKind;
  id: string;
  title: string;
  subtitle: string;
  label: string;
  submittedAt: Date;
}

/** Verification queue for moderators: new listings, materials, reviews and edits to live listings. */
@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notify: NotificationService,
    private readonly ratings: RatingsService,
    private readonly manage: ManageService,
    private readonly storage: StorageService,
    private readonly media: MediaQueue,
    private readonly bursaries: BursariesService,
  ) {}

  async counts() {
    const [schools, institutions, materials, reviews, changes, bursaries] = await Promise.all([
      this.prisma.school.count({ where: { status: 'PENDING' } }),
      this.prisma.institution.count({ where: { status: 'PENDING' } }),
      this.prisma.material.count({ where: { status: 'IN_REVIEW' } }),
      this.prisma.review.count({ where: { status: 'PENDING' } }),
      this.prisma.changeRequest.count({ where: { status: 'PENDING' } }),
      this.bursaries.pendingCount(),
    ]);
    return {
      schools,
      institutions,
      materials,
      reviews,
      changes,
      bursaries,
      all: schools + institutions + materials + reviews + changes + bursaries,
    };
  }

  /** Oldest first, so nothing waits forever. */
  async queue(
    filter: QueueFilter,
  ): Promise<{ items: QueueItem[]; counts: Awaited<ReturnType<ModerationService['counts']>> }> {
    const want = (f: QueueFilter) => filter === 'all' || filter === f;
    const items: QueueItem[] = [];
    if (want('schools')) {
      const rows = await this.prisma.school.findMany({
        where: { status: 'PENDING' },
        orderBy: { updatedAt: 'asc' },
        take: 100,
        include: { district: { select: { name: true } } },
      });
      items.push(
        ...rows.map((s) => ({
          kind: 'school' as const,
          id: s.id,
          title: s.name,
          subtitle: s.district.name,
          label: 'New school',
          submittedAt: s.updatedAt,
        })),
      );
    }
    if (want('institutions')) {
      const rows = await this.prisma.institution.findMany({
        where: { status: 'PENDING' },
        orderBy: { updatedAt: 'asc' },
        take: 100,
        include: { district: { select: { name: true } } },
      });
      items.push(
        ...rows.map((i) => ({
          kind: 'institution' as const,
          id: i.id,
          title: i.name,
          subtitle: i.district.name,
          label: 'New institution',
          submittedAt: i.updatedAt,
        })),
      );
    }
    if (want('materials')) {
      const rows = await this.prisma.material.findMany({
        where: { status: 'IN_REVIEW' },
        orderBy: { updatedAt: 'asc' },
        take: 100,
        include: { provider: { select: { displayName: true } } },
      });
      items.push(
        ...rows.map((m) => ({
          kind: 'material' as const,
          id: m.id,
          title: m.title,
          subtitle: m.provider.displayName,
          label: 'New material',
          submittedAt: m.updatedAt,
        })),
      );
    }
    if (want('reviews')) {
      const rows = await this.prisma.review.findMany({
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        take: 100,
        include: { user: { select: { name: true } } },
      });
      // The Reviews tab also has the newest live ones, to take one down.
      if (filter === 'reviews')
        rows.push(
          ...(await this.prisma.review.findMany({
            where: { status: 'PUBLISHED' },
            orderBy: { createdAt: 'desc' },
            take: 100,
            include: { user: { select: { name: true } } },
          })),
        );
      const names = await this.targetNames(rows.map((r) => ({ type: r.targetType, id: r.targetId })));
      items.push(
        ...rows.map((r) => ({
          kind: 'review' as const,
          id: r.id,
          title: `${r.rating}★ on ${names.get(r.targetId) ?? 'listing'}`,
          subtitle: `by ${r.user.name}${r.comment ? `: ${r.comment.slice(0, 90)}` : ''}`,
          label: r.status === 'PUBLISHED' ? 'Live' : 'Review',
          submittedAt: r.createdAt,
        })),
      );
    }
    if (want('changes')) {
      const rows = await this.prisma.changeRequest.findMany({
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        take: 100,
      });
      const names = await this.entityNames(rows);
      items.push(
        ...rows.map((c) => ({
          kind: 'change' as const,
          id: c.id,
          title: names.get(c.entityId) ?? c.entity,
          subtitle: `${c.entity} · ${this.sectionLabel(c.section)}`,
          label: c.section === 'programme_new' ? 'New programme' : 'Edit',
          submittedAt: c.createdAt,
        })),
      );
    }
    if (want('bursaries')) items.push(...(await this.bursaries.pending()));
    items.sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());
    return { items, counts: await this.counts() };
  }

  /** Delete a review or a bursary for good (owner, 2026-12-30). Nobody gets a message; "Reject" sends one. */
  async remove(admin: RequestUser, kind: 'review' | 'bursary', id: string) {
    if (kind === 'bursary') {
      const b = await this.prisma.bursary.findUnique({
        where: { id },
        select: { schoolId: true, institutionId: true },
      });
      const listing = b?.schoolId ?? b?.institutionId;
      if (!b || !listing) throw new NotFoundException('Bursary not found');
      return this.bursaries.remove(admin, b.schoolId ? 'school' : 'institution', listing, id);
    }
    const r = await this.prisma.review.findUnique({
      where: { id },
      select: { targetType: true, targetId: true, rating: true, status: true },
    });
    if (!r) throw new NotFoundException('Review not found');
    await this.prisma.review.delete({ where: { id } });
    await this.audit.log({ actorId: admin.id, entity: 'Review', entityId: id, action: 'delete', before: r });
    if (r.status === 'PUBLISHED') {
      await this.ratings.recompute(r.targetType, r.targetId);
      this.audit.revalidate(['listings', 'home']);
    }
    return { ok: true };
  }

  sectionLabel(section: string) {
    if (section.startsWith('document:')) return 'Document';
    return (
      (
        {
          fees: 'Fees',
          programme: 'Programme details',
          programme_new: 'New programme',
          material: 'Material update',
        } as Record<string, string>
      )[section] ?? section
    );
  }

  private async targetNames(list: { type: string; id: string }[]) {
    const ids = (t: string) => list.filter((x) => x.type === t).map((x) => x.id);
    const [s, i, m, p] = await Promise.all([
      this.prisma.school.findMany({ where: { id: { in: ids('SCHOOL') } }, select: { id: true, name: true } }),
      this.prisma.institution.findMany({
        where: { id: { in: ids('INSTITUTION') } },
        select: { id: true, name: true },
      }),
      this.prisma.material.findMany({
        where: { id: { in: ids('MATERIAL') } },
        select: { id: true, title: true },
      }),
      this.prisma.programme.findMany({
        where: { id: { in: ids('PROGRAMME') } },
        select: { id: true, name: true },
      }),
    ]);
    return new Map<string, string>([
      ...s.map((x) => [x.id, x.name] as const),
      ...i.map((x) => [x.id, x.name] as const),
      ...m.map((x) => [x.id, x.title] as const),
      ...p.map((x) => [x.id, x.name] as const),
    ]);
  }

  private entityNames(rows: { entity: string; entityId: string }[]) {
    const map: Record<string, string> = {
      School: 'SCHOOL',
      Institution: 'INSTITUTION',
      Material: 'MATERIAL',
      Programme: 'PROGRAMME',
    };
    return this.targetNames(rows.map((r) => ({ type: map[r.entity] ?? r.entity, id: r.entityId })));
  }

  // ───────────────────────── detail ─────────────────────────

  async detail(kind: QueueKind, id: string) {
    switch (kind) {
      case 'school':
        return {
          kind,
          item: await this.manage.getSchool(id),
          strength: await this.manage.strength('school', id),
        };
      case 'institution':
        return {
          kind,
          item: await this.manage.getInstitution(id),
          strength: await this.manage.strength('institution', id),
        };
      case 'material': {
        const m = await this.prisma.material.findUnique({
          where: { id },
          include: {
            subject: true,
            provider: { include: { user: { select: { name: true, phone: true } } } },
          },
        });
        if (!m) throw new NotFoundException('Material not found');
        return {
          kind,
          item: {
            ...m,
            searchVector: undefined,
            coverUrl: m.coverKey ? publicUrl(m.coverKey) : null,
            previewUrl: m.previewKey ? publicUrl(m.previewKey) : null,
            fileUrl: m.fileKey ? await this.storage.presignGet('private', m.fileKey, 600) : null,
          },
        };
      }
      case 'review': {
        const r = await this.prisma.review.findUnique({
          where: { id },
          include: { user: { select: { name: true, phone: true, createdAt: true } } },
        });
        if (!r) throw new NotFoundException('Review not found');
        const names = await this.targetNames([{ type: r.targetType, id: r.targetId }]);
        const others = await this.prisma.review.count({ where: { userId: r.userId } });
        return { kind, item: { ...r, targetName: names.get(r.targetId) ?? '', authorReviews: others } };
      }
      case 'bursary':
        return { kind, item: await this.bursaries.detail(id) };
      case 'change': {
        const c = await this.prisma.changeRequest.findUnique({ where: { id } });
        if (!c) throw new NotFoundException('Change request not found');
        const names = await this.entityNames([c]);
        const submitter = await this.prisma.user.findUnique({
          where: { id: c.submittedById },
          select: { name: true, phone: true },
        });
        let documentUrl: string | null = null;
        if (c.section.startsWith('document:')) {
          const doc = await this.prisma.listingDocument.findUnique({ where: { id: c.section.slice(9) } });
          documentUrl = doc ? await this.storage.presignGet('private', doc.key, 600) : null;
        }
        let fileUrl: string | null = null;
        const after = c.after as Record<string, unknown>;
        if (c.entity === 'Material' && typeof after.fileKey === 'string')
          fileUrl = await this.storage.presignGet('private', after.fileKey, 600);
        return {
          kind,
          item: {
            ...c,
            entityName: names.get(c.entityId) ?? c.entity,
            sectionLabel: this.sectionLabel(c.section),
            submitter,
            documentUrl,
            fileUrl,
          },
        };
      }
    }
  }

  // ───────────────────────── decisions ─────────────────────────

  async decide(admin: RequestUser, kind: QueueKind, id: string, d: DecisionInput) {
    switch (kind) {
      case 'school':
      case 'institution':
        return this.decideListing(admin, kind, id, d);
      case 'material':
        return this.decideMaterial(admin, id, d);
      case 'review':
        return this.decideReview(admin, id, d);
      case 'change':
        return this.decideChange(admin, id, d);
      case 'bursary':
        return this.bursaries.decide(admin, id, d);
    }
  }

  private async owners(where: { schoolId?: string; institutionId?: string }) {
    return this.prisma.membership.findMany({ where: { ...where, role: 'OWNER' }, select: { userId: true } });
  }

  private async decideListing(
    admin: RequestUser,
    kind: 'school' | 'institution',
    id: string,
    d: DecisionInput,
  ) {
    const before =
      kind === 'school'
        ? await this.prisma.school.findUnique({ where: { id } })
        : await this.prisma.institution.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Listing not found');
    if (before.status !== 'PENDING')
      throw new BadRequestException(`This listing is ${before.status.toLowerCase()}, not waiting for review`);
    const approve = d.decision === 'approve';
    const reason = approve ? null : d.decision === 'changes' ? `Changes needed: ${d.reason}` : d.reason;
    const data = approve
      ? { status: 'VERIFIED' as const, verifiedAt: new Date(), rejectionReason: null }
      : { status: 'REJECTED' as const, rejectionReason: reason };
    await this.prisma.$transaction(async (tx) => {
      if (kind === 'school') await tx.school.update({ where: { id }, data });
      else await tx.institution.update({ where: { id }, data });
      // A plan paid for while they waited starts today.
      if (approve) await startWaitingTerms(tx, kind === 'school' ? { schoolId: id } : { institutionId: id });
      await this.audit.log(
        {
          actorId: admin.id,
          entity: kind === 'school' ? 'School' : 'Institution',
          entityId: id,
          action: approve ? 'verify' : d.decision === 'changes' ? 'request_changes' : 'reject',
          before: { status: before.status },
          after: { status: data.status },
          reason,
        },
        tx,
      );
    });
    for (const o of await this.owners(kind === 'school' ? { schoolId: id } : { institutionId: id })) {
      await this.notify.send({
        userId: o.userId,
        template: approve ? 'listing_approved' : 'listing_rejected',
        data: { name: before.name, reason: reason ?? '' },
      });
    }
    this.audit.revalidate([`${kind}:${before.slug}`, 'listings']);
    return { status: data.status };
  }

  private async decideMaterial(admin: RequestUser, id: string, d: DecisionInput) {
    const m = await this.prisma.material.findUnique({
      where: { id },
      include: { provider: { select: { userId: true } } },
    });
    if (!m) throw new NotFoundException('Material not found');
    if (m.status !== 'IN_REVIEW') throw new BadRequestException('This material is not waiting for review');
    const approve = d.decision === 'approve';
    const reason = approve ? null : d.decision === 'changes' ? `Changes needed: ${d.reason}` : d.reason;
    if (approve && !m.fileKey) throw new BadRequestException('There is no file to publish');
    const data = approve
      ? { status: 'PUBLISHED' as const, publishedAt: m.publishedAt ?? new Date(), rejectionReason: null }
      : { status: 'REJECTED' as const, rejectionReason: reason };
    await this.prisma.$transaction(async (tx) => {
      await tx.material.update({ where: { id }, data });
      await this.audit.log(
        {
          actorId: admin.id,
          entity: 'Material',
          entityId: id,
          action: approve ? 'publish' : d.decision === 'changes' ? 'request_changes' : 'reject',
          before: { status: m.status },
          after: { status: data.status },
          reason,
        },
        tx,
      );
    });
    await this.notify.send({
      userId: m.provider.userId,
      template: approve ? 'material_approved' : 'material_rejected',
      data: { title: m.title, slug: m.slug, reason: reason ?? '' },
    });
    this.audit.revalidate([`material:${m.slug}`, 'listings']);
    return { status: data.status };
  }

  private async decideReview(admin: RequestUser, id: string, d: DecisionInput) {
    const r = await this.prisma.review.findUnique({ where: { id } });
    if (!r) throw new NotFoundException('Review not found');
    // Reviews go live by themselves, so a live one can still be taken down.
    if (r.status !== 'PENDING' && !(r.status === 'PUBLISHED' && d.decision === 'reject'))
      throw new BadRequestException('This review was already moderated');
    const approve = d.decision === 'approve';
    const status = approve ? ('PUBLISHED' as const) : ('REJECTED' as const);
    await this.prisma.$transaction(async (tx) => {
      await tx.review.update({
        where: { id },
        data: { status, moderatedById: admin.id, rejectReason: approve ? null : d.reason },
      });
      await this.audit.log(
        {
          actorId: admin.id,
          entity: 'Review',
          entityId: id,
          action: approve ? 'publish' : 'reject',
          before: { status: r.status },
          after: { status },
          reason: approve ? null : d.reason,
        },
        tx,
      );
    });
    if (approve || r.status === 'PUBLISHED') {
      await this.ratings.recompute(r.targetType, r.targetId);
      this.audit.revalidate(['listings', 'home']);
    }
    await this.notify.send({
      userId: r.userId,
      template: 'review_moderated',
      data: { result: approve ? 'published' : 'not published', reason: approve ? '' : (d.reason ?? '') },
    });
    return { status };
  }

  private async decideChange(admin: RequestUser, id: string, d: DecisionInput) {
    const c = await this.prisma.changeRequest.findUnique({ where: { id } });
    if (!c) throw new NotFoundException('Change request not found');
    if (c.status !== 'PENDING') throw new BadRequestException('This change was already reviewed');
    const approve = d.decision === 'approve';
    const status = approve
      ? ('APPROVED' as const)
      : d.decision === 'changes'
        ? ('CHANGES_REQUESTED' as const)
        : ('REJECTED' as const);
    const reason = approve ? null : (d.reason ?? null);
    const listing = await this.listingOf(c);
    await this.prisma.$transaction(async (tx) => {
      if (approve) await this.apply(tx, c);
      else if (c.section === 'programme_new')
        await tx.programme.update({ where: { id: c.entityId }, data: { status: 'REJECTED' } });
      await tx.changeRequest.update({
        where: { id },
        data: { status, reason, reviewedById: admin.id, reviewedAt: new Date() },
      });
      await this.audit.log(
        {
          actorId: admin.id,
          entity: c.entity,
          entityId: c.entityId,
          action: `change_${status.toLowerCase()}`,
          before: c.before,
          after: c.after,
          reason,
        },
        tx,
      );
      if (listing) await this.refreshPendingFlag(tx, listing.kind, listing.id);
    });
    await this.notify.send({
      userId: c.submittedById,
      template: 'change_reviewed',
      data: {
        section: this.sectionLabel(c.section),
        name: listing?.name ?? '',
        result: approve ? 'approved' : d.decision === 'changes' ? 'returned for changes' : 'not approved',
        reason: reason ?? '',
      },
    });
    if (
      approve &&
      c.entity === 'Material' &&
      typeof (c.after as Record<string, unknown>).fileKey === 'string'
    )
      await this.media.materialPreview(c.entityId);
    if (listing)
      this.audit.revalidate([
        `${listing.kind}:${listing.slug}`,
        'listings',
        ...(listing.extraTag ? [listing.extraTag] : []),
      ]);
    return { status };
  }

  /** The school/institution a change belongs to (Material changes have none). */
  private async listingOf(c: ChangeRequest): Promise<{
    kind: 'school' | 'institution';
    id: string;
    name: string;
    slug: string;
    extraTag?: string;
  } | null> {
    if (c.entity === 'School') {
      const s = await this.prisma.school.findUnique({
        where: { id: c.entityId },
        select: { id: true, name: true, slug: true },
      });
      return s ? { kind: 'school', ...s } : null;
    }
    if (c.entity === 'Institution') {
      const i = await this.prisma.institution.findUnique({
        where: { id: c.entityId },
        select: { id: true, name: true, slug: true },
      });
      return i ? { kind: 'institution', ...i } : null;
    }
    if (c.entity === 'Programme') {
      const p = await this.prisma.programme.findUnique({
        where: { id: c.entityId },
        select: { slug: true, institution: { select: { id: true, name: true, slug: true } } },
      });
      return p ? { kind: 'institution', ...p.institution, extraTag: `programme:${p.slug}` } : null;
    }
    if (c.entity === 'Material') {
      const m = await this.prisma.material.findUnique({
        where: { id: c.entityId },
        select: { slug: true, title: true },
      });
      this.audit.revalidate(m ? [`material:${m.slug}`] : []);
    }
    return null;
  }

  /** Apply an approved change to the live data. */
  private async apply(tx: Tx, c: ChangeRequest) {
    const after = c.after as Record<string, unknown>;
    if (c.entity === 'School' && c.section === 'fees')
      return ManageService.applyFees(tx, c.entityId, after as unknown as FeesInput);
    if (c.entity === 'Programme' && c.section === 'programme_new') {
      const p = await tx.programme.findUniqueOrThrow({ where: { id: c.entityId } });
      await ManageService.applyProgramme(tx, p.institutionId, p.id, after as unknown as ProgrammeInput);
      await tx.programme.update({ where: { id: c.entityId }, data: { status: 'PUBLISHED' } });
      return;
    }
    if (c.entity === 'Programme' && c.section === 'programme') {
      const p = await tx.programme.findUniqueOrThrow({ where: { id: c.entityId } });
      return ManageService.applyProgramme(tx, p.institutionId, p.id, after as unknown as ProgrammeInput);
    }
    if (c.section.startsWith('document:')) return; // the document is already stored; approval just confirms it
    if (c.entity === 'Material' && c.section === 'material') {
      const m = await tx.material.findUniqueOrThrow({ where: { id: c.entityId } });
      const a = after as Partial<MaterialInput> & { fileKey?: string; fileMime?: string; fileSize?: number };
      const subject = a.subjectSlug ? await tx.subject.findUnique({ where: { slug: a.subjectSlug } }) : null;
      const data: Prisma.MaterialUpdateInput = {
        ...(a.title !== undefined && { title: a.title }),
        ...(a.type !== undefined && { type: a.type }),
        ...(a.level !== undefined && { level: a.level }),
        ...(a.classLabel !== undefined && { classLabel: a.classLabel }),
        ...(a.curriculum !== undefined && { curriculum: a.curriculum }),
        ...(a.year !== undefined && { year: a.year }),
        ...(a.description !== undefined && { description: a.description }),
        ...(a.priceUGX !== undefined && { priceUGX: a.priceUGX }),
        ...(a.pages !== undefined && { pages: a.pages }),
        ...(subject && { subject: { connect: { id: subject.id } } }),
        ...(a.fileKey && {
          fileKey: a.fileKey,
          fileMime: a.fileMime ?? null,
          fileSize: a.fileSize ?? null,
          previewKey: null,
        }),
      };
      await tx.material.update({ where: { id: m.id }, data });
      // The old file stays in storage: buyers of earlier versions may still be downloading it.
      return;
    }
    throw new BadRequestException(`Unknown change type ${c.entity}/${c.section}`);
  }

  private async refreshPendingFlag(tx: Tx, kind: 'school' | 'institution', id: string) {
    const programmeIds =
      kind === 'institution'
        ? (await tx.programme.findMany({ where: { institutionId: id }, select: { id: true } })).map(
            (p) => p.id,
          )
        : [];
    const left = await tx.changeRequest.count({
      where: { status: 'PENDING', entityId: { in: [id, ...programmeIds] } },
    });
    if (kind === 'school') await tx.school.update({ where: { id }, data: { hasPendingChanges: left > 0 } });
    else await tx.institution.update({ where: { id }, data: { hasPendingChanges: left > 0 } });
  }
}
