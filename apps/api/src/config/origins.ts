/**
 * The addresses the website is opened from (WEB_ORIGIN, comma-separated), each with and without "www.". A visitor on the
 * one that was left out used to be blocked on every request and only saw "check your connection" (2026-12-28).
 */
export function webOrigins(list: string): string[] {
  const out = new Set<string>();
  for (const raw of list.split(',')) {
    const origin = raw.trim().replace(/\/$/, '');
    if (!origin) continue;
    out.add(origin);
    const m = /^(https?:\/\/)(www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(:\d+)?$/i.exec(origin);
    // Not for IP addresses: they have no "www.".
    if (m && !/^[\d.]+$/.test(m[3]!)) out.add(`${m[1]}${m[2] ? '' : 'www.'}${m[3]}${m[4] ?? ''}`);
  }
  return [...out];
}
