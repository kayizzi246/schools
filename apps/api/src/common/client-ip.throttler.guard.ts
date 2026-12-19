import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { env } from '../config/env';
import { visitorIp } from './cloudflare';
import { safeEqual } from './crypto';

/** Header the web server adds to its own API calls: the shared REVALIDATE_SECRET. */
export const INTERNAL_KEY_HEADER = 'x-internal-key';
/** The visitor's address and their cf-connecting-ip, as the web server saw them (only trusted with the internal key). */
export const CLIENT_IP_HEADER = 'x-client-ip';
export const CLIENT_CF_HEADER = 'x-client-cf';

function header(req: Request, name: string): string | undefined {
  const v = req.headers[name];
  return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
}

/**
 * Who a request counts against in the rate limits. Behind Cloudflare → Coolify proxy → gateway, `req.ip` is a
 * proxy, and the web server's own calls all come from one container: without this every visitor would share one
 * bucket and a single busy minute would block the whole site.
 */
export function clientKey(req: Request): string {
  const key = header(req, INTERNAL_KEY_HEADER);
  if (key && env.REVALIDATE_SECRET && safeEqual(key, env.REVALIDATE_SECRET))
    return `web:${visitorIp(header(req, CLIENT_IP_HEADER), header(req, CLIENT_CF_HEADER)) ?? 'server'}`;
  return visitorIp(req.ip, header(req, 'cf-connecting-ip')) ?? 'unknown';
}

@Injectable()
export class ClientIpThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(req: Record<string, unknown>): Promise<string> {
    return Promise.resolve(clientKey(req as unknown as Request));
  }
}
