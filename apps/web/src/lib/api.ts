/** Browser-side API client. Sends cookies; on 401 tries one silent refresh, then retries. */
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

export async function api<T = unknown>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
  retry = true,
): Promise<T> {
  const { json, headers, ...rest } = init;
  const res = await fetch(`${API_URL}${path}`, {
    credentials: 'include',
    ...rest,
    headers: { ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    if (await refresh()) return api<T>(path, init, false);
  }
  // A gateway/overload blip (502/503/504) often clears at once. Retry a safe request once; never a POST, which
  // could run twice (e.g. a second sign-up). The user retries the rest by hand after the clearer error below.
  const method = (rest.method ?? 'GET').toUpperCase();
  if (retry && (method === 'GET' || method === 'HEAD') && [502, 503, 504].includes(res.status)) {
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
