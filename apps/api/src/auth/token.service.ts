import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Role, User } from '@edu/db';
import type { CookieOptions, Response } from 'express';
import { randomToken, sha256 } from '../common/crypto';
import type { RequestUser } from '../common/request-user';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';

const ACCESS_TTL_SEC = 15 * 60;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Readable "has logged in on this browser" marker; the web's AuthProvider looks for it. */
export const SIGNED_IN_COOKIE = 'sp_in';

/** A refresh token used again this soon after its rotation is a parallel request, not a stolen token. */
const REUSE_GRACE_MS = 30_000;

@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  signAccess(user: Pick<User, 'id' | 'role'>) {
    return this.jwt.sign(
      { sub: user.id, role: user.role },
      { secret: env.JWT_ACCESS_SECRET, expiresIn: ACCESS_TTL_SEC },
    );
  }

  verifyAccess(token: string): RequestUser | null {
    try {
      const p = this.jwt.verify<{ sub: string; role: Role }>(token, { secret: env.JWT_ACCESS_SECRET });
      return { id: p.sub, role: p.role };
    } catch {
      return null;
    }
  }

  /** Issue a new refresh token; familyId links rotations of one login so reuse can revoke all of them. */
  async issueRefresh(userId: string, familyId?: string, userAgent?: string) {
    const token = randomToken(48);
    const row = await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: sha256(token),
        familyId: familyId ?? randomToken(12),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        userAgent: userAgent?.slice(0, 200),
      },
    });
    return { token, row };
  }

  /**
   * Rotate a refresh token. Returns the user and a new token, or null if invalid.
   * If an already-rotated token is presented again (theft/reuse), the whole family is revoked.
   */
  async rotate(token: string, userAgent?: string) {
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: true },
    });
    if (!row) return null;
    if (row.revokedAt) {
      // Just replaced by a parallel request (two tabs, prefetches): not theft. That request set the new cookie.
      if (row.replacedBy && Date.now() - row.revokedAt.getTime() < REUSE_GRACE_MS) return null;
      await this.prisma.refreshToken.updateMany({
        where: { familyId: row.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return null;
    }
    if (row.expiresAt < new Date() || row.user.status !== 'ACTIVE') return null;
    const next = await this.issueRefresh(row.userId, row.familyId, userAgent);
    const updated = await this.prisma.refreshToken.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: new Date(), replacedBy: next.row.id },
    });
    if (updated.count === 0) return null; // lost a race with a parallel refresh
    return { user: row.user, refresh: next.token };
  }

  async revoke(token: string) {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private cookieBase(): CookieOptions {
    return {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: 'lax',
      domain: env.COOKIE_DOMAIN,
      path: '/',
    };
  }

  setAuthCookies(res: Response, access: string, refresh: string) {
    res.cookie('access_token', access, { ...this.cookieBase(), maxAge: ACCESS_TTL_SEC * 1000 });
    res.cookie('refresh_token', refresh, { ...this.cookieBase(), maxAge: REFRESH_TTL_MS });
    // Readable marker (no secret in it): pages ask the API "who am I?" only when it is there, so visitors who never
    // logged in save two calls on every first page load.
    res.cookie(SIGNED_IN_COOKIE, '1', { ...this.cookieBase(), httpOnly: false, maxAge: REFRESH_TTL_MS });
  }

  clearAuthCookies(res: Response) {
    res.clearCookie('access_token', this.cookieBase());
    res.clearCookie('refresh_token', this.cookieBase());
    res.clearCookie(SIGNED_IN_COOKIE, { ...this.cookieBase(), httpOnly: false });
  }

  /** Long-lived random device id, used to detect logins from new devices. */
  ensureDeviceCookie(existing: string | undefined, res: Response) {
    if (existing && existing.length >= 16) return existing;
    const id = randomToken(18);
    res.cookie('did', id, { ...this.cookieBase(), maxAge: 5 * 365 * 24 * 3600 * 1000 });
    return id;
  }
}
