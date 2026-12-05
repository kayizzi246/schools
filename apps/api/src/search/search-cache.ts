import { createHash } from 'node:crypto';
import IORedis from 'ioredis';
import { env } from '../config/env';

/**
 * Short-lived Redis cache for search responses (popular searches hit the same filters again and again).
 * - TTL: SEARCH_CACHE_SECONDS (default 60; 0 disables). Off in tests.
 * - Keys carry a version number; any change to public listings bumps it (see AuditService.revalidate), so a
 *   newly approved or edited listing is searchable at once.
 * - Searches near a location are not cached (almost every one is unique).
 * - Redis being down never breaks search: every error is ignored.
 */
let client: IORedis | null | undefined;
function redis(): IORedis | null {
  if (client !== undefined) return client;
  client = null;
  if (env.NODE_ENV === 'test' || env.SEARCH_CACHE_SECONDS <= 0) return null;
  client = new IORedis(env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
  });
  client.on('error', () => undefined);
  void client.connect().catch(() => undefined);
  return client;
}

const VERSION_KEY = 'search:version';

export async function cacheKey(params: object): Promise<string | null> {
  const r = redis();
  if (!r || r.status !== 'ready') return null;
  const version = (await r.get(VERSION_KEY).catch(() => null)) ?? '0';
  const day = new Date().toISOString().slice(0, 10); // featured rotation changes daily
  const hash = createHash('sha1').update(JSON.stringify(params)).digest('hex');
  return `search:v${version}:${day}:${hash}`;
}

export async function getCached<T>(key: string | null): Promise<T | null> {
  if (!key) return null;
  const raw = await redis()
    ?.get(key)
    .catch(() => null);
  return raw ? (JSON.parse(raw) as T) : null;
}

export async function setCached(key: string | null, value: unknown) {
  if (!key) return;
  await redis()
    ?.set(key, JSON.stringify(value), 'EX', env.SEARCH_CACHE_SECONDS)
    .catch(() => undefined);
}

/** Invalidate every cached search (old keys simply expire). */
export function bumpSearchCache() {
  void redis()
    ?.incr(VERSION_KEY)
    .catch(() => undefined);
}
