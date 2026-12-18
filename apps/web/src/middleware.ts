import { jwtVerify } from 'jose';
import { NextResponse, type NextRequest } from 'next/server';
import type { Role } from '@edu/shared';
import { canOpen, homeFor } from './lib/roles';
import { internalHeaders } from './lib/internal-headers';

const API = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const secret = new TextEncoder().encode(process.env.JWT_ACCESS_SECRET ?? '');

async function roleFrom(token?: string): Promise<Role | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    return (payload.role as Role) ?? null;
  } catch {
    return null;
  }
}

/** Protects /dashboard/* by role. Silently refreshes an expired access token using the refresh cookie. */
export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  let role = await roleFrom(req.cookies.get('access_token')?.value);
  let setCookies: string[] = [];

  if (!role && req.cookies.get('refresh_token')) {
    try {
      const r = await fetch(`${API}/auth/refresh`, {
        method: 'POST',
        headers: { cookie: req.headers.get('cookie') ?? '', ...internalHeaders(req.headers) },
      });
      if (r.ok) {
        setCookies = r.headers.getSetCookie();
        const access = setCookies
          .find((c) => c.startsWith('access_token='))
          ?.split(';')[0]
          ?.slice('access_token='.length);
        role = await roleFrom(access);
      }
    } catch {
      /* API unreachable → treat as logged out */
    }
  }

  let res: NextResponse;
  if (!role) {
    const url = new URL('/login', req.url);
    url.searchParams.set('next', pathname + search);
    res = NextResponse.redirect(url);
  } else if (pathname === '/dashboard' && homeFor(role) !== '/dashboard') {
    res = NextResponse.redirect(new URL(homeFor(role), req.url));
  } else if (!canOpen(role, pathname)) {
    res = NextResponse.redirect(new URL(homeFor(role), req.url));
  } else if (setCookies.length) {
    // Pass the refreshed cookies to this request's server components as well as to the browser.
    const headers = new Headers(req.headers);
    const fresh = setCookies.map((c) => c.split(';')[0]).join('; ');
    headers.set('cookie', [req.headers.get('cookie'), fresh].filter(Boolean).join('; '));
    res = NextResponse.next({ request: { headers } });
  } else {
    res = NextResponse.next();
  }
  for (const c of setCookies) res.headers.append('set-cookie', c);
  return res;
}

export const config = { matcher: ['/dashboard/:path*'] };
