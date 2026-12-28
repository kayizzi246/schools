import { ForbiddenException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { webOrigins } from '../config/origins';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);
/** Called by other servers, not browsers: no cookies, so no CSRF risk. */
const EXEMPT = [/^\/payments\/ipn\b/, /^\/health\b/];

/**
 * CSRF protection for cookie auth. Cookies are SameSite=Lax (blocks cross-site POSTs from forms on other sites in
 * modern browsers); on top of that, any state-changing request that carries our auth cookies must come from one of
 * our own origins. Browsers always send Origin on cross-origin POST/PUT/PATCH/DELETE; we fall back to Referer.
 * Requests without Origin and Referer (curl, server-to-server, tests) have no ambient browser cookies to abuse.
 */
export function csrfGuard(req: Request, _res: Response, next: NextFunction) {
  if (SAFE.has(req.method) || EXEMPT.some((r) => r.test(req.path))) return next();
  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies ?? {};
  if (!cookies.access_token && !cookies.refresh_token && !cookies.g_pending) return next();
  const allowed = webOrigins(env.WEB_ORIGIN);
  const origin = req.get('origin') ?? (req.get('referer') ? safeOrigin(req.get('referer')!) : undefined);
  if (!origin || allowed.includes(origin)) return next();
  next(new ForbiddenException('Request blocked (cross-site)'));
}

function safeOrigin(url: string) {
  try {
    return new URL(url).origin;
  } catch {
    return 'invalid';
  }
}
