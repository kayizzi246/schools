import 'server-only';
import { cookies } from 'next/headers';

/** Server-side API calls (RSC). Forwards the user's cookies so personalised data works when logged in. */
const INTERNAL = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export async function serverApi<T>(
  path: string,
  init: RequestInit & { revalidate?: number | false; tags?: string[]; auth?: boolean } = {},
): Promise<T | null> {
  const { revalidate, tags, auth, ...rest } = init;
  const headers = new Headers(rest.headers);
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
