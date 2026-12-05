import { Injectable } from '@nestjs/common';
import type { TargetType } from '@edu/db';
import { PrismaService } from '../prisma/prisma.service';

/** Recomputes avgRating/reviewCount from PUBLISHED reviews after moderation. */
@Injectable()
export class RatingsService {
  constructor(private readonly prisma: PrismaService) {}

  async recompute(targetType: TargetType, targetId: string) {
    const agg = await this.prisma.review.aggregate({
      where: { targetType, targetId, status: 'PUBLISHED' },
      _avg: { rating: true },
      _count: true,
    });
    const data = { avgRating: Math.round((agg._avg.rating ?? 0) * 100) / 100, reviewCount: agg._count };
    if (targetType === 'SCHOOL') await this.prisma.school.update({ where: { id: targetId }, data });
    if (targetType === 'INSTITUTION') await this.prisma.institution.update({ where: { id: targetId }, data });
    if (targetType === 'MATERIAL') await this.prisma.material.update({ where: { id: targetId }, data });
  }
}
