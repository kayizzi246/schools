import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@edu/db';
import { UPLOAD_KINDS, slugify, type MaterialInput, type UploadKind } from '@edu/shared';
import type { z } from 'zod';
import type { providerProfileSchema } from '@edu/shared';
import { AuditService } from '../audit/audit.service';
import { OwnershipService } from '../auth/ownership.service';
import type { RequestUser } from '../common/request-user';
import { MediaQueue } from '../media/media.queue';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { ScanService } from '../storage/scan.service';
import { StorageService } from '../storage/storage.service';
import { publicUrl } from '../storage/storage.util';

type ProfileInput = z.infer<typeof providerProfileSchema>;
const EDITABLE_DIRECT = new Set(['DRAFT', 'IN_REVIEW', 'REJECTED']);

/** Content providers: materials, uploads, earnings and payout requests. Every method works on the caller's own profile. */
@Injectable()
export class ProviderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly own: OwnershipService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly scan: ScanService,
    private readonly settings: SettingsService,
    private readonly media: MediaQueue,
  ) {}

  async me(user: RequestUser) {
    const p = await this.prisma.providerProfile.findUnique({ where: { userId: user.id } });
    return { profile: p };
  }

  /** Create or update the provider profile (payout details included). */
  async saveProfile(user: RequestUser, input: ProfileInput) {
    if (input.payoutMethod && !input.payoutNumber)
      throw new BadRequestException('Add the number or account for payouts');
    const before = await this.prisma.providerProfile.findUnique({ where: { userId: user.id } });
    const data = {
      displayName: input.displayName,
      type: input.type,
      bio: input.bio,
      payoutMethod: input.payoutMethod ?? null,
      payoutAccountName: input.payoutAccountName,
      payoutNumber: input.payoutNumber,
    };
    const p = await this.prisma.providerProfile.upsert({
      where: { userId: user.id },
      update: data,
      create: { ...data, userId: user.id },
    });
    await this.audit.log({
      actorId: user.id,
      entity: 'ProviderProfile',
      entityId: p.id,
      action: before ? 'update' : 'create',
      before,
      after: data,
    });
    return { profile: p };
  }

  async overview(user: RequestUser) {
    const p = await this.own.myProvider(user);
    // The super admin sees every material and every sale: the platform is the only seller (owner, 2026-12-18).
    const all = user.role === 'SUPER_ADMIN';
    const mine = all ? {} : { providerId: p.id };
    const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    const [month, published, rating, weeks, materials, earnings, payouts, minPayoutUGX] = await Promise.all([
      this.prisma.earning.aggregate({
        where: { ...mine, createdAt: { gte: monthStart } },
        _sum: { grossUGX: true, netUGX: true, feeUGX: true },
        _count: true,
      }),
      this.prisma.material.count({ where: { ...mine, status: 'PUBLISHED' } }),
      this.prisma.material.aggregate({
        where: { ...mine, status: 'PUBLISHED', reviewCount: { gt: 0 } },
        _avg: { avgRating: true },
      }),
      this.prisma.$queryRaw<{ week: Date; net: number; sales: number }[]>`
        SELECT g.w::date AS week, COALESCE(sum(CASE WHEN ${all} THEN e."grossUGX" - e."feeUGX" ELSE e."netUGX" END),0)::int AS net, count(e.id)::int AS sales
          FROM generate_series(date_trunc('week', now()) - interval '7 weeks', date_trunc('week', now()), interval '1 week') g(w)
          LEFT JOIN "Earning" e ON (${all} OR e."providerId" = ${p.id}) AND date_trunc('week', e."createdAt") = g.w
         GROUP BY g.w ORDER BY g.w`,
      this.materials(all ? null : p.id),
      this.prisma.earning.findMany({
        where: mine,
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: { material: { select: { title: true } } },
      }),
      this.prisma.payout.findMany({
        where: { providerId: all ? '-' : p.id },
        orderBy: { requestedAt: 'desc' },
        take: 20,
      }),
      this.settings.get('minPayoutUGX', 50_000),
    ]);
    return {
      profile: p,
      kpis: {
        balanceUGX: p.balanceUGX,
        salesThisMonth: month._count,
        grossThisMonthUGX: month._sum.grossUGX ?? 0,
        // The platform keeps the price less the payment fee; a seller kept its share (net).
        netThisMonthUGX: all
          ? (month._sum.grossUGX ?? 0) - (month._sum.feeUGX ?? 0)
          : (month._sum.netUGX ?? 0),
        published,
        rating: rating._avg.avgRating ?? 0,
      },
      weeks: weeks.map((w) => ({ week: w.week.toISOString().slice(0, 10), net: w.net, sales: w.sales })),
      materials,
      earnings: earnings.map((e) => ({
        id: e.id,
        title: e.material.title,
        grossUGX: e.grossUGX,
        commissionUGX: e.commissionUGX,
        feeUGX: e.feeUGX,
        netUGX: e.netUGX,
        createdAt: e.createdAt,
      })),
      payouts,
      minPayoutUGX,
    };
  }

  /** One seller's materials, or (null) all of them. */
  private async materials(providerId: string | null) {
    const rows = await this.prisma.material.findMany({
      where: { ...(providerId ? { providerId } : {}), status: { not: 'REMOVED' } },
      orderBy: { updatedAt: 'desc' },
      include: { subject: { select: { name: true, slug: true } } },
    });
    const pending = await this.prisma.changeRequest.findMany({
      where: { entity: 'Material', entityId: { in: rows.map((r) => r.id) }, status: 'PENDING' },
      select: { entityId: true },
    });
    const p = new Set(pending.map((x) => x.entityId));
    return rows.map((m) => ({
      id: m.id,
      slug: m.slug,
      title: m.title,
      type: m.type,
      level: m.level,
      classLabel: m.classLabel,
      subject: m.subject.name,
      subjectSlug: m.subject.slug,
      curriculum: m.curriculum,
      year: m.year,
      description: m.description,
      priceUGX: m.priceUGX,
      pages: m.pages,
      status: m.status,
      rejectionReason: m.rejectionReason,
      hasFile: Boolean(m.fileKey),
      fileMime: m.fileMime,
      fileSize: m.fileSize,
      coverUrl: m.coverKey ? publicUrl(m.coverKey) : null,
      previewUrl: m.previewKey ? publicUrl(m.previewKey) : null,
      salesCount: m.salesCount,
      downloadCount: m.downloadCount,
      avgRating: m.avgRating,
      reviewCount: m.reviewCount,
      hasPendingEdit: p.has(m.id),
      updatedAt: m.updatedAt,
    }));
  }

  async material(user: RequestUser, id: string) {
    const m = await this.own.assertMaterial(user, id);
    return (await this.materials(m.providerId)).find((x) => x.id === id) ?? null;
  }

  /** The super admin's changes need no review: they are the checker (owner, 2026-12-18). */
  private direct(user: RequestUser, status: string) {
    return EDITABLE_DIRECT.has(status) || user.role === 'SUPER_ADMIN';
  }

  private async subjectId(slug: string) {
    const s = await this.prisma.subject.findUnique({ where: { slug } });
    if (!s)
      throw new BadRequestException({
        message: 'Validation failed',
        errors: [{ path: 'subjectSlug', message: 'Choose a subject from the list' }],
      });
    return s.id;
  }

  private async slug(title: string) {
    const base = slugify(title).slice(0, 90) || 'material';
    for (let i = 0; i < 50; i++) {
      const s = i ? `${base}-${i + 1}` : base;
      if (!(await this.prisma.material.findUnique({ where: { slug: s }, select: { id: true } }))) return s;
    }
    return `${base}-${Date.now().toString(36)}`;
  }

  private data(input: MaterialInput, subjectId: string) {
    const { subjectSlug: _s, ...rest } = input;
    return { ...rest, subjectId };
  }

  async create(user: RequestUser, input: MaterialInput) {
    const p = await this.own.myProvider(user);
    const m = await this.prisma.material.create({
      data: {
        ...this.data(input, await this.subjectId(input.subjectSlug)),
        providerId: p.id,
        slug: await this.slug(input.title),
        status: 'DRAFT',
      },
    });
    await this.audit.log({
      actorId: user.id,
      entity: 'Material',
      entityId: m.id,
      action: 'create',
      after: input,
    });
    return { id: m.id, slug: m.slug };
  }

  /** Not public yet → change at once. Published → ChangeRequest (learners keep seeing the current version until approved). */
  async update(user: RequestUser, id: string, input: MaterialInput) {
    const m = await this.own.assertMaterial(user, id);
    if (m.status === 'REMOVED') throw new BadRequestException('This material was removed');
    const subjectId = await this.subjectId(input.subjectSlug);
    if (this.direct(user, m.status)) {
      await this.prisma.material.update({ where: { id }, data: this.data(input, subjectId) });
      if (m.status === 'PUBLISHED') this.audit.revalidate([`material:${m.slug}`, 'listings']);
      await this.audit.log({
        actorId: user.id,
        entity: 'Material',
        entityId: id,
        action: 'update',
        before: this.snapshot(m),
        after: input,
      });
      return { applied: true, pending: false };
    }
    await this.requestChange(user, id, this.snapshot(m), input as unknown as Record<string, unknown>);
    return { applied: false, pending: true };
  }

  private snapshot(m: {
    title: string;
    type: string;
    level: string;
    classLabel: string | null;
    curriculum: string;
    year: number | null;
    description: string | null;
    priceUGX: number;
    pages: number | null;
    fileKey: string | null;
    subjectId: string;
  }) {
    return {
      title: m.title,
      type: m.type,
      level: m.level,
      classLabel: m.classLabel,
      curriculum: m.curriculum,
      year: m.year,
      description: m.description,
      priceUGX: m.priceUGX,
      pages: m.pages,
      fileKey: m.fileKey,
      subjectId: m.subjectId,
    };
  }

  private async requestChange(user: RequestUser, id: string, before: object, after: Record<string, unknown>) {
    await this.prisma.$transaction(async (tx) => {
      // Merge with an edit that is still waiting, so a new file and a new price can be reviewed together.
      const waiting = await tx.changeRequest.findFirst({
        where: { entity: 'Material', entityId: id, section: 'material', status: 'PENDING' },
      });
      const merged = { ...((waiting?.after ?? {}) as Record<string, unknown>), ...after };
      if (waiting)
        await tx.changeRequest.update({
          where: { id: waiting.id },
          data: { after: merged as Prisma.InputJsonValue, createdAt: new Date() },
        });
      else
        await tx.changeRequest.create({
          data: {
            entity: 'Material',
            entityId: id,
            section: 'material',
            before: before as Prisma.InputJsonValue,
            after: merged as Prisma.InputJsonValue,
            submittedById: user.id,
          },
        });
      await this.audit.log(
        { actorId: user.id, entity: 'Material', entityId: id, action: 'request_change', before, after },
        tx,
      );
    });
  }

  async presign(
    user: RequestUser,
    id: string,
    req: {
      kind: UploadKind;
      contentType: string;
      size: number;
      filename: string;
    },
  ) {
    await this.own.assertMaterial(user, id);
    if (req.kind !== 'materialFile' && req.kind !== 'cover')
      throw new BadRequestException('Unsupported upload');
    const rule = UPLOAD_KINDS[req.kind];
    if (!(rule.types as readonly string[]).includes(req.contentType))
      throw new BadRequestException(`Allowed file types: ${rule.types.join(', ')}`);
    if (req.size > rule.maxMB * 1024 * 1024)
      throw new BadRequestException(`Files must be under ${rule.maxMB} MB`);
    const bucket = req.kind === 'cover' ? 'public' : 'private';
    const key = this.storage.newKey(
      `materials/${id}/${req.kind === 'cover' ? 'covers' : 'files'}`,
      req.filename,
    );
    return {
      key,
      url: await this.storage.presignPut(bucket, key, req.contentType, req.size),
      headers: { 'Content-Type': req.contentType },
    };
  }

  /** Confirm an uploaded file or cover: verify the object, then attach it (or queue it for review if published). */
  async attach(user: RequestUser, id: string, kind: 'materialFile' | 'cover', key: string) {
    const m = await this.own.assertMaterial(user, id);
    const prefix = `materials/${id}/${kind === 'cover' ? 'covers' : 'files'}/`;
    if (!key.startsWith(prefix) || key.includes('..')) throw new BadRequestException('Unknown upload');
    const bucket = kind === 'cover' ? 'public' : 'private';
    const h = await this.storage.head(bucket, key);
    if (!h) throw new BadRequestException('Upload not found. Please try again.');
    const rule = UPLOAD_KINDS[kind];
    if (!(rule.types as readonly string[]).includes(h.contentType) || h.size > rule.maxMB * 1024 * 1024) {
      await this.storage.remove(bucket, key);
      throw new BadRequestException('File type or size not allowed');
    }
    if (!(await this.scan.isClean(bucket, key, h.size))) {
      await this.storage.remove(bucket, key);
      throw new BadRequestException('This file was rejected by our virus check.');
    }
    if (kind === 'cover') {
      if (m.coverKey) await this.storage.remove('public', m.coverKey);
      await this.prisma.material.update({ where: { id }, data: { coverKey: key } });
      await this.audit.log({
        actorId: user.id,
        entity: 'Material',
        entityId: id,
        action: 'set_cover',
        after: { key },
      });
      this.audit.revalidate([`material:${m.slug}`]);
      return { applied: true, pending: false };
    }
    const file = { fileKey: key, fileMime: h.contentType, fileSize: h.size };
    if (this.direct(user, m.status)) {
      // A published file stays in storage: buyers of the earlier version may still be downloading it.
      if (m.fileKey && m.fileKey !== key && m.status !== 'PUBLISHED')
        await this.storage.remove('private', m.fileKey);
      await this.prisma.material.update({ where: { id }, data: { ...file, previewKey: null, pages: null } });
      if (m.status === 'PUBLISHED') this.audit.revalidate([`material:${m.slug}`]);
      await this.audit.log({
        actorId: user.id,
        entity: 'Material',
        entityId: id,
        action: 'upload_file',
        after: file,
      });
      await this.media.materialPreview(id);
      return { applied: true, pending: false };
    }
    await this.requestChange(
      user,
      id,
      { fileKey: m.fileKey, fileMime: m.fileMime, fileSize: m.fileSize },
      file,
    );
    return { applied: false, pending: true };
  }

  async submit(user: RequestUser, id: string) {
    const m = await this.own.assertMaterial(user, id);
    if (!['DRAFT', 'REJECTED'].includes(m.status))
      throw new BadRequestException(
        m.status === 'IN_REVIEW' ? 'Already waiting for review' : 'Already published',
      );
    if (!m.fileKey) throw new BadRequestException('Upload the file first');
    if (user.role === 'SUPER_ADMIN') {
      // The platform's own material: live at once.
      await this.prisma.material.update({
        where: { id },
        data: { status: 'PUBLISHED', publishedAt: m.publishedAt ?? new Date(), rejectionReason: null },
      });
      await this.audit.log({
        actorId: user.id,
        entity: 'Material',
        entityId: id,
        action: 'publish',
        before: { status: m.status },
        after: { status: 'PUBLISHED' },
      });
      if (!m.previewKey) await this.media.materialPreview(id);
      this.audit.revalidate([`material:${m.slug}`, 'listings']);
      return { status: 'PUBLISHED' };
    }
    await this.prisma.material.update({
      where: { id },
      data: { status: 'IN_REVIEW', rejectionReason: null },
    });
    await this.audit.log({
      actorId: user.id,
      entity: 'Material',
      entityId: id,
      action: 'submit',
      before: { status: m.status },
      after: { status: 'IN_REVIEW' },
    });
    if (!m.previewKey) await this.media.materialPreview(id);
    return { status: 'IN_REVIEW' };
  }

  /** Learners who bought it keep it in their library; it just disappears from search. */
  async remove(user: RequestUser, id: string) {
    const m = await this.own.assertMaterial(user, id);
    await this.prisma.material.update({ where: { id }, data: { status: 'REMOVED' } });
    await this.prisma.changeRequest.updateMany({
      where: { entity: 'Material', entityId: id, status: 'PENDING' },
      data: { status: 'REJECTED', reason: 'Removed by the provider', reviewedAt: new Date() },
    });
    await this.audit.log({
      actorId: user.id,
      entity: 'Material',
      entityId: id,
      action: 'remove',
      before: { status: m.status },
    });
    this.audit.revalidate([`material:${m.slug}`]);
    return { ok: true };
  }

  /** Payout request: reserves the amount from the balance at once (refunded if an admin rejects it). */
  async requestPayout(user: RequestUser, amountUGX: number) {
    const p = await this.own.myProvider(user);
    if (!p.payoutMethod || !p.payoutNumber)
      throw new BadRequestException('Add your Mobile Money or bank details first');
    const min = await this.settings.get('minPayoutUGX', 50_000);
    if (amountUGX < min)
      throw new BadRequestException(`The minimum payout is UGX ${min.toLocaleString('en-UG')}`);
    const open = await this.prisma.payout.count({
      where: { providerId: p.id, status: { in: ['REQUESTED', 'APPROVED'] } },
    });
    if (open) throw new ConflictException('You already have a payout in progress');
    const payout = await this.prisma.$transaction(async (tx) => {
      const taken = await tx.providerProfile.updateMany({
        where: { id: p.id, balanceUGX: { gte: amountUGX } },
        data: { balanceUGX: { decrement: amountUGX } },
      });
      if (taken.count === 0) throw new BadRequestException('Amount is more than your available balance');
      const row = await tx.payout.create({
        data: {
          providerId: p.id,
          amountUGX,
          method: p.payoutMethod!,
          accountName: p.payoutAccountName,
          number: p.payoutNumber!,
        },
      });
      await this.audit.log(
        { actorId: user.id, entity: 'Payout', entityId: row.id, action: 'request', after: { amountUGX } },
        tx,
      );
      return row;
    });
    return payout;
  }

  assertProviderRole(user: RequestUser) {
    if (!['PROVIDER', 'SCHOOL_ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN'].includes(user.role))
      throw new ForbiddenException('Not a provider account');
  }

  async materialOrThrow(id: string) {
    const m = await this.prisma.material.findUnique({ where: { id } });
    if (!m) throw new NotFoundException('Material not found');
    return m;
  }
}
