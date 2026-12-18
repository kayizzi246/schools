import 'server-only';
import { cookies, headers as requestHeaders } from 'next/headers';
import { internalHeaders } from './internal-headers';

/** Server-side API calls (RSC). Forwards the user's cookies so personalised data works when logged in. */
const INTERNAL = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export async function serverApi<T>(
  path: string,
  init: RequestInit & { revalidate?: number | false; tags?: string[]; auth?: boolean } = {},
): Promise<T | null> {
  const { revalidate, tags, auth, ...rest } = init;
  const headers = new Headers(rest.headers);
  // Cached calls must not read the request (that would make the page dynamic): they go without the visitor IP.
  const extra = internalHeaders(auth ? await requestHeaders() : null);
  for (const [k, v] of Object.entries(extra)) headers.set(k, v);
  if (auth) {
    const jar = await cookies();
    headers.set('cookie', jar.toString());
  }
  try {
    const res = await fetch(`${INTERNAL}${path}`, {
      ...rest,
      headers,
      ...(auth ? { cache: 'no-store' as const } : { next: { revalidate: revalidate ?? 60, tags } }),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`API ${path} → ${res.status}`);
    return (await res.json()) as T;
  } catch (e) {
    console.error(e);
    if (auth) return null;
    throw e;
  }
}

/** What the API still shows for a locked page (no pass yet). */
export interface Teaser {
  kind: 'school' | 'institution' | 'programme' | 'compare';
  name: string;
  district?: string | null;
  imageUrl?: string | null;
}
export type Gated<T> = { data: T; locked?: undefined } | { data?: undefined; locked: Teaser };

/**
 * Profiles (school, institution, programme) open only with a parent / student pass, so they are fetched per
 * visitor with their cookies and never cached. 404 → null; 402 → { locked: teaser }.
 */
export async function serverProfile<T>(path: string): Promise<Gated<T> | null> {
  const jar = await cookies();
  const res = await fetch(`${INTERNAL}${path}`, {
    headers: { cookie: jar.toString(), ...internalHeaders(await requestHeaders()) },
    cache: 'no-store',
  });
  if (res.status === 404) return null;
  if (res.status === 402) {
    const body = (await res.json().catch(() => ({}))) as { teaser?: Teaser };
    return { locked: body.teaser ?? { kind: 'school', name: 'This page' } };
  }
  if (!res.ok) throw new Error(`API ${path} → ${res.status}`);
  return { data: (await res.json()) as T };
}
