import { randomUUID } from 'node:crypto';
import { env } from '../config/env';

/**
 * Minimal Sentry-compatible error reporting (no SDK): when SENTRY_DSN is set, unexpected errors are sent as an
 * envelope to the DSN's project (works with Sentry, GlitchTip and other Sentry-protocol servers).
 * Never throws and never blocks the request. Request bodies, cookies and headers are not sent (privacy).
 */
interface Dsn {
  url: string;
  key: string;
}
let parsed: Dsn | null | undefined;

function dsn(): Dsn | null {
  if (parsed !== undefined) return parsed;
  parsed = null;
  if (!env.SENTRY_DSN) return null;
  try {
    const u = new URL(env.SENTRY_DSN); // https://<key>@<host>/<projectId>
    const project = u.pathname.replace(/^\//, '');
    parsed = { key: u.username, url: `${u.protocol}//${u.host}/api/${project}/envelope/` };
  } catch {
    parsed = null;
  }
  return parsed;
}

export function reportError(
  error: unknown,
  context: { route?: string; method?: string; userId?: string; tags?: Record<string, string> } = {},
) {
  const d = dsn();
  if (!d) return;
  const err = error instanceof Error ? error : new Error(String(error));
  const eventId = randomUUID().replace(/-/g, '');
  const event = {
    event_id: eventId,
    timestamp: Date.now() / 1000,
    platform: 'node',
    level: 'error',
    environment: env.SENTRY_ENVIRONMENT ?? env.NODE_ENV,
    server_name: 'api',
    transaction: context.route ? `${context.method ?? ''} ${context.route}`.trim() : undefined,
    user: context.userId ? { id: context.userId } : undefined,
    tags: context.tags,
    exception: {
      values: [
        {
          type: err.name,
          value: err.message,
          stacktrace: {
            frames: (err.stack ?? '')
              .split('\n')
              .slice(1, 30)
              .reverse()
              .map((l) => ({ function: l.trim().replace(/^at /, '') })),
          },
        },
      ],
    },
  };
  const body = `${JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() })}\n${JSON.stringify({ type: 'event' })}\n${JSON.stringify(event)}\n`;
  fetch(d.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-sentry-envelope',
      'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${d.key}, sentry_client=edu-api/1.0`,
    },
    body,
    signal: AbortSignal.timeout(5000),
  }).catch(() => undefined);
}

/** Catch crashes outside requests (queues, timers). */
export function installProcessHandlers() {
  process.on('unhandledRejection', (r) => reportError(r, { tags: { kind: 'unhandledRejection' } }));
  process.on('uncaughtException', (e) => {
    reportError(e, { tags: { kind: 'uncaughtException' } });
    setTimeout(() => process.exit(1), 1000);
  });
}
