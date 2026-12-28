import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { PASS_PLANS } from '@edu/shared';
import type { RequestUser } from '../common/request-user';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';

const STAFF = new Set(['MODERATOR', 'SUPER_ADMIN']);

/** What a locked profile still shows: enough to know which page it is, nothing a parent pays for. */
export interface Teaser {
  kind: 'school' | 'institution' | 'programme' | 'compare';
  name: string;
  district?: string | null;
  imageUrl?: string | null;
}

/**
 * Parent / student passes (docs/DECISIONS.md): institution and programme profiles, their full lists and Compare, and
 * the details of bursaries open only with an active pass. Schools are free (owner, 2026-12-28). Moderators and admins never need one.
 */
@Injectable()
export class AccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  async plans() {
    const s = await this.settings.all();
    return PASS_PLANS.map((p) => ({ code: p.code, name: p.name, days: p.days, priceUGX: s[p.priceKey] }));
  }

  /** The pass running now, if any. */
  activePass(userId: string) {
    const now = new Date();
    return this.prisma.accessPass.findFirst({
      where: { userId, status: 'ACTIVE', startsAt: { lte: now }, endsAt: { gt: now } },
      orderBy: { endsAt: 'desc' },
    });
  }

  async canView(user: RequestUser | undefined) {
    if (!env.ACCESS_PASS_REQUIRED) return true;
    if (!user) return false;
    if (STAFF.has(user.role)) return true;
    return Boolean(await this.activePass(user.id));
  }

  /** Throws 402 with a teaser when the visitor has no pass. */
  async assertCanView(user: RequestUser | undefined, teaser: Teaser) {
    if (await this.canView(user)) return;
    throw new HttpException(
      { statusCode: 402, locked: true, message: 'A pass is needed to open this page', teaser },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }

  /** The small "My pass" pop-up: pass now, until when (passes add up), and the pass payments. */
  async mine(user: RequestUser) {
    const now = new Date();
    const [active, last, orders] = await Promise.all([
      this.activePass(user.id),
      this.prisma.accessPass.findFirst({
        where: { userId: user.id, status: 'ACTIVE', endsAt: { gt: now } },
        orderBy: { endsAt: 'desc' },
      }),
      this.prisma.order.findMany({
        where: { userId: user.id, type: 'ACCESS_PASS' },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: { accessPass: true, payments: { orderBy: { createdAt: 'desc' }, take: 1 } },
      }),
    ]);
    const name = (code: string) => PASS_PLANS.find((p) => p.code === code)?.name ?? 'Pass';
    return {
      unlocked: !env.ACCESS_PASS_REQUIRED || STAFF.has(user.role) || Boolean(active),
      active: active ? { plan: active.plan, name: name(active.plan), endsAt: active.endsAt } : null,
      accessUntil: last?.endsAt ?? null,
      payments: orders.map((o) => ({
        id: o.id,
        merchantRef: o.merchantRef,
        name: o.accessPass ? name(o.accessPass.plan) : 'Pass',
        totalUGX: o.totalUGX,
        status: o.status,
        method: o.payments[0]?.method ?? null,
        createdAt: o.createdAt,
        paidAt: o.paidAt,
        startsAt: o.accessPass?.startsAt ?? null,
        endsAt: o.accessPass?.endsAt ?? null,
        retryUrl: o.status === 'PENDING' ? (o.payments[0]?.redirectUrl ?? null) : null,
      })),
    };
  }
}
