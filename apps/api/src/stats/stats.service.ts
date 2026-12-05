import { Injectable } from '@nestjs/common';
import { Prisma, type TargetType } from '@edu/db';
import { PrismaService } from '../prisma/prisma.service';

type Counter = 'views' | 'enquiries' | 'shortlists' | 'clicks';

/** Daily counters per listing, used for dashboard analytics and "popular" ranking. */
@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  async bump(targetType: TargetType, targetId: string, counter: Counter, by = 1) {
    const col = Prisma.raw(`"${counter}"`);
    await this.prisma.$executeRaw`
      INSERT INTO "DailyStat" (id, date, "targetType", "targetId", ${col})
      VALUES (gen_random_uuid()::text, (now() AT TIME ZONE 'Africa/Kampala')::date, ${targetType}::"TargetType", ${targetId}, ${by})
      ON CONFLICT (date, "targetType", "targetId") DO UPDATE SET ${col} = "DailyStat".${col} + ${by}`;
  }

  async series(targetType: TargetType, targetIds: string[], days: number) {
    if (!targetIds.length) return [];
    return this.prisma.$queryRaw<
      { date: Date; views: number; enquiries: number; shortlists: number; clicks: number }[]
    >`
      SELECT g.d::date AS date, COALESCE(sum(s.views),0)::int views, COALESCE(sum(s.enquiries),0)::int enquiries,
             COALESCE(sum(s.shortlists),0)::int shortlists, COALESCE(sum(s.clicks),0)::int clicks
        FROM generate_series((now() AT TIME ZONE 'Africa/Kampala')::date - ${days - 1}::int, (now() AT TIME ZONE 'Africa/Kampala')::date, '1 day') g(d)
        LEFT JOIN "DailyStat" s ON s.date = g.d::date AND s."targetType" = ${targetType}::"TargetType" AND s."targetId" IN (${Prisma.join(targetIds)})
       GROUP BY g.d ORDER BY g.d`;
  }

  /** Nightly: popularity30d = views/10 + enquiries*5 + shortlists*2 over the last 30 days. */
  async refreshPopularity() {
    for (const [table, type] of [
      ['School', 'SCHOOL'],
      ['Institution', 'INSTITUTION'],
      ['Programme', 'PROGRAMME'],
      ['Material', 'MATERIAL'],
    ] as const) {
      await this.prisma.$executeRawUnsafe(`
        UPDATE "${table}" t SET "popularity30d" = COALESCE(x.score, 0)
          FROM (SELECT t2.id, (SELECT (COALESCE(sum(views),0) / 10 + COALESCE(sum(enquiries),0) * 5 + COALESCE(sum(shortlists),0) * 2)::int
                                 FROM "DailyStat" s WHERE s."targetType" = '${type}' AND s."targetId" = t2.id AND s.date > now()::date - 30) score
                  FROM "${table}" t2) x
         WHERE x.id = t.id`);
    }
  }
}
