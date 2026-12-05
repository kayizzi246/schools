import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { bumpSearchCache } from '../search/search-cache';
import type { Prisma } from '@edu/db';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';

type Tx = Prisma.TransactionClient | PrismaService;

/** Who did what to which record. Every admin action and every owner edit is written here. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);
  constructor(private readonly prisma: PrismaService) {}

  log(
    entry: {
      actorId: string | null;
      entity: string;
      entityId: string;
      action: string;
      before?: unknown;
      after?: unknown;
      reason?: string | null;
    },
    tx: Tx = this.prisma,
  ) {
    return tx.auditLog.create({
      data: {
        actorId: entry.actorId,
        entity: entry.entity,
        entityId: entry.entityId,
        action: entry.action,
        before: (entry.before ?? undefined) as Prisma.InputJsonValue | undefined,
        after: (entry.after ?? undefined) as Prisma.InputJsonValue | undefined,
        reason: entry.reason ?? null,
      },
    });
  }

  /** Ask the web app to refresh cached public pages (ISR tags). Fire-and-forget. */
  revalidate(tags: string[]) {
    if (tags.some((t) => t === 'listings' || t.startsWith('material:') || t.startsWith('programme:')))
      bumpSearchCache();
    if (!env.WEB_INTERNAL_URL || !env.REVALIDATE_SECRET || !tags.length) return;
    fetch(`${env.WEB_INTERNAL_URL.replace(/\/$/, '')}/api/revalidate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-revalidate-secret': env.REVALIDATE_SECRET },
      body: JSON.stringify({ tags }),
      signal: AbortSignal.timeout(3000),
    }).catch((e: Error) => this.logger.warn(`revalidate failed: ${e.message}`));
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
