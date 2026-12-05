/**
 * Browser error reporting to a Sentry-compatible server (Sentry, GlitchTip) when NEXT_PUBLIC_SENTRY_DSN is set.
 * No SDK: one envelope per error, at most 10 per page load. Sends the message, stack and page path only.
 */
let sent = 0;

export function reportClientError(error: unknown, extra: { digest?: string } = {}) {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn || typeof window === 'undefined' || sent >= 10) return;
  sent++;
  try {
    const u = new URL(dsn);
    const url = `${u.protocol}//${u.host}/api/${u.pathname.replace(/^\//, '')}/envelope/?sentry_key=${u.username}&sentry_version=7`;
    const err = error instanceof Error ? error : new Error(String(error));
    const id = crypto.randomUUID().replace(/-/g, '');
    const event = {
      event_id: id,
      timestamp: Date.now() / 1000,
      platform: 'javascript',
      level: 'error',
      environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
      request: { url: window.location.origin + window.location.pathname },
      tags: extra.digest ? { digest: extra.digest } : undefined,
      exception: {
        values: [
          {
            type: err.name,
            value: err.message,
            stacktrace: {
              frames: (err.stack ?? '')
                .split('\n')
                .slice(1, 25)
                .reverse()
                .map((l) => ({ function: l.trim() })),
            },
          },
        ],
      },
    };
    const body = `${JSON.stringify({ event_id: id, sent_at: new Date().toISOString() })}\n${JSON.stringify({ type: 'event' })}\n${JSON.stringify(event)}\n`;
    void fetch(url, {
      method: 'POST',
      body,
      keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    }).catch(() => undefined);
  } catch {
    // never let reporting break the page
  }
}
