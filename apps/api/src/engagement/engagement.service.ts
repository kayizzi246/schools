import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { TargetType } from '@edu/db';
import { cleanReview, type ReviewInput } from '@edu/shared';
import { AuditService } from '../audit/audit.service';
import type { RequestUser } from '../common/request-user';
import { PrismaService } from '../prisma/prisma.service';
import { StatsService } from '../stats/stats.service';
import { publicUrl } from '../storage/storage.util';
import { RatingsService } from './ratings.service';

const FK: Record<TargetType, 'schoolId' | 'institutionId' | 'programmeId' | 'materialId'> = {
  SCHOOL: 'schoolId',
  INSTITUTION: 'institutionId',
  PROGRAMME: 'programmeId',
  MATERIAL: 'materialId',
};

/** The small version of a photo (the original upload can be several MB). */
function thumb(photo?: { key: string; variants: unknown }): string | null {
  if (!photo) return null;
  const v = (photo.variants ?? {}) as Record<string, string>;
  return publicUrl(v.sm ?? v.md ?? photo.key);
}

@Injectable()
export class EngagementService implements OnApplicationBootstrap {
  private readonly log = new Logger(EngagementService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly stats: StatsService,
    private readonly ratings: RatingsService,
    private readonly audit: AuditService,
  ) {}

  private async assertPublic(type: TargetType, id: string) {
    const ok =
      type === 'SCHOOL'
        ? await this.prisma.school.count({ where: { id, status: 'VERIFIED' } })
        : type === 'INSTITUTION'
          ? await this.prisma.institution.count({ where: { id, status: 'VERIFIED' } })
          : type === 'PROGRAMME'
            ? await this.prisma.programme.count({
                where: { id, status: 'PUBLISHED', institution: { status: 'VERIFIED' } },
              })
            : await this.prisma.material.count({ where: { id, status: 'PUBLISHED' } });
    if (!ok) throw new NotFoundException('Not found');
  }

  /** Toggle an item in the shortlist. Returns the new state. */
  async toggleShortlist(user: RequestUser, targetType: TargetType, targetId: string) {
    const existing = await this.prisma.shortlistItem.findUnique({
      where: { userId_targetType_targetId: { userId: user.id, targetType, targetId } },
    });
    if (existing) {
      await this.prisma.shortlistItem.delete({ where: { id: existing.id } });
      return { shortlisted: false };
    }
    await this.assertPublic(targetType, targetId);
    await this.prisma.shortlistItem.create({
      data: { userId: user.id, targetType, targetId, [FK[targetType]]: targetId },
    });
    await this.stats.bump(targetType, targetId, 'shortlists');
    return { shortlisted: true };
  }

  async shortlist(user: RequestUser) {
    const items = await this.prisma.shortlistItem.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        school: {
          select: {
            id: true,
            slug: true,
            name: true,
            minFeeUGX: true,
            avgRating: true,
            reviewCount: true,
            levels: true,
            boardingType: true,
            categoryKnown: true,
            district: { select: { name: true } },
            photos: { take: 1, orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
          },
        },
        institution: {
          select: {
            id: true,
            slug: true,
            name: true,
            type: true,
            avgRating: true,
            reviewCount: true,
            district: { select: { name: true } },
          },
        },
        programme: {
          select: {
            id: true,
            slug: true,
            name: true,
            awardLevel: true,
            tuitionPerSemesterUGX: true,
            institution: { select: { name: true } },
          },
        },
        material: {
          select: { id: true, slug: true, title: true, priceUGX: true, type: true, avgRating: true },
        },
      },
    });
    return items.map((i) => ({
      id: i.id,
      targetType: i.targetType,
      targetId: i.targetId,
      createdAt: i.createdAt,
      school: i.school && {
        ...i.school,
        imageUrl: thumb(i.school.photos[0]),
        boardingType: i.school.categoryKnown ? i.school.boardingType : '',
        photos: undefined,
      },
      institution: i.institution,
      programme: i.programme,
      material: i.material,
    }));
  }

  async shortlistIds(user: RequestUser) {
    const items = await this.prisma.shortlistItem.findMany({
      where: { userId: user.id },
      select: { targetId: true },
    });
    return items.map((i) => i.targetId);
  }

  /** Shown at once (owner, 2026-12-30), without bad words; an admin can take it down later. */
  async createReview(user: RequestUser, input: ReviewInput) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!u.isPhoneVerified) throw new ForbiddenException('Confirm your phone number before writing a review');
    await this.assertPublic(input.targetType, input.targetId);
    if (input.targetType === 'MATERIAL') {
      const owned = await this.prisma.libraryItem.findUnique({
        where: { userId_materialId: { userId: user.id, materialId: input.targetId } },
      });
      if (!owned) throw new ForbiddenException('Get this material first, then review it');
    }
    // It goes live without a check, so nobody praises (or paints black) the page they run.
    const own =
      input.targetType !== 'MATERIAL' &&
      (await this.prisma.membership.count({
        where: { userId: user.id, [FK[input.targetType]]: input.targetId },
      }));
    if (own) throw new ForbiddenException('You cannot rate a page you manage');
    const exists = await this.prisma.review.findUnique({
      where: {
        userId_targetType_targetId: {
          userId: user.id,
          targetType: input.targetType,
          targetId: input.targetId,
        },
      },
    });
    if (exists) throw new ConflictException('You have already reviewed this');
    const r = await this.prisma.review.create({
      data: {
        userId: user.id,
        targetType: input.targetType,
        targetId: input.targetId,
        [FK[input.targetType]]: input.targetId,
        rating: input.rating,
        comment: cleanReview(input.comment),
        status: 'PUBLISHED',
      },
    });
    await this.ratings.recompute(input.targetType, input.targetId);
    this.audit.revalidate(['listings', 'home']);
    return { id: r.id, status: r.status, comment: r.comment, message: 'Thank you! Your rating is live.' };
  }

  onApplicationBootstrap() {
    void this.publishWaiting().catch((e: unknown) => this.log.error(`Waiting reviews: ${String(e)}`));
  }

  /**
   * Reviews from before 2026-12-30 waited for an admin: every review is published now (owner, 2026-12-30). Only one by
   * the page's own team stays in the queue. Nothing to do after the first start.
   */
  async publishWaiting() {
    const waiting = await this.prisma.review.findMany({ where: { status: 'PENDING' } });
    let done = 0;
    for (const r of waiting) {
      const own =
        r.targetType !== 'MATERIAL' &&
        (await this.prisma.membership.count({ where: { userId: r.userId, [FK[r.targetType]]: r.targetId } }));
      if (own) continue;
      await this.prisma.review.update({
        where: { id: r.id },
        data: { status: 'PUBLISHED', comment: cleanReview(r.comment) },
      });
      await this.ratings.recompute(r.targetType, r.targetId);
      done++;
    }
    if (done) {
      this.audit.revalidate(['listings', 'home']);
      this.log.log(`${done} waiting review(s) published`);
    }
    return done;
  }

  async myReviews(user: RequestUser) {
    return this.prisma.review.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } });
  }
}
