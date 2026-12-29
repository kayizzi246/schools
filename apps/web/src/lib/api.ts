/** Browser-side API client. Sends cookies; on 401 tries one silent refresh, then retries. */
import { forListing } from './acting';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body: { message?: string | string[]; errors?: { path: string; message: string }[] } = {},
  ) {
    super(message);
  }
  fieldErrors(): Record<string, string> {
    return Object.fromEntries((this.body.errors ?? []).map((e) => [e.path, e.message]));
  }
}

let refreshing: Promise<boolean> | null = null;
async function refresh(): Promise<boolean> {
  refreshing ??= fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => setTimeout(() => (refreshing = null), 0));
  return refreshing;
}

/** Could not reach the server at all (no answer, or the browser blocked it). */
export class NetworkError extends Error {}

export async function api<T = unknown>(
  address: string,
  init: RequestInit & { json?: unknown } = {},
  retry = true,
): Promise<T> {
  const path = forListing(address);
  const { json, headers, ...rest } = init;
  const method = (rest.method ?? 'GET').toUpperCase();
  const read = method === 'GET' || method === 'HEAD';
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      credentials: 'include',
      ...rest,
      headers: { ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch (e) {
    if (rest.signal?.aborted) throw e;
    // Mobile data drops for a second: try once more. Only reads and a password login, which do no harm twice.
    if (retry && (read || path === '/auth/login')) {
      await new Promise((r) => setTimeout(r, 900));
      return api<T>(path, init, false);
    }
    throw new NetworkError(
      typeof navigator !== 'undefined' && navigator.onLine === false
        ? 'You are offline. Connect to the internet, then try again.'
        : 'We could not reach our server. Please try again in a moment.',
    );
  }
  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    if (await refresh()) return api<T>(path, init, false);
  }
  // A gateway/overload blip (502/503/504) often clears at once. Retry a safe request once; never a POST, which
  // could run twice (e.g. a second sign-up). The user retries the rest by hand after the clearer error below.
  if (retry && read && [502, 503, 504].includes(res.status)) {
    await new Promise((r) => setTimeout(r, 400));
    return api<T>(path, init, false);
  }
  const text = await res.text();
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    // Our API always answers with JSON. A non-JSON body means a proxy / gateway error page (502, 504, 520…),
    // an overloaded server or a wrong API URL — not the user's own connection. Surface it as a real error
    // instead of letting the SyntaxError fall through as a misleading "check your connection".
    throw new ApiError(
      res.status || 502,
      'The server is busy right now. Please wait a moment and try again.',
    );
  }
  if (!res.ok) {
    const b = (body ?? {}) as ApiError['body'];
    const msg = Array.isArray(b.message)
      ? b.message.join(', ')
      : (b.message ?? `Request failed (${res.status})`);
    throw new ApiError(res.status, msg, b);
  }
  return body as T;
}
