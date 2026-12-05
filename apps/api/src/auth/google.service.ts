import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { env } from '../config/env';

export interface GoogleProfile {
  sub: string;
  email: string | null;
  emailVerified: boolean;
  name: string;
}

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

/**
 * "Sign in with Google" using the OAuth 2.0 authorization-code flow (server side, no extra library).
 * Disabled until GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set.
 */
@Injectable()
export class GoogleAuthService {
  get enabled() {
    return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  }

  get redirectUri() {
    return `${env.API_PUBLIC_URL.replace(/\/$/, '')}/auth/google/callback`;
  }

  authUrl(state: string) {
    const q = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });
    return `${AUTH_URL}?${q}`;
  }

  /**
   * Swap the one-time code for an ID token and read the profile from it. The token comes straight from Google's
   * token endpoint over TLS, authenticated with our client secret, so OpenID Connect (Core §3.1.3.7) lets us
   * skip the signature check; issuer, audience and expiry are still checked.
   */
  async exchange(code: string): Promise<GoogleProfile> {
    if (!this.enabled) throw new ServiceUnavailableException('Google sign-in is not set up');
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: this.redirectUri,
        grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new UnauthorizedException('Google sign-in failed');
    const { id_token: idToken } = (await res.json()) as { id_token?: string };
    if (!idToken) throw new UnauthorizedException('Google sign-in failed');
    return parseGoogleIdToken(idToken, env.GOOGLE_CLIENT_ID);
  }
}

/** Reads and checks the claims of a Google ID token received directly from Google. */
export function parseGoogleIdToken(idToken: string, clientId: string, now = Date.now()): GoogleProfile {
  const part = idToken.split('.')[1];
  if (!part) throw new UnauthorizedException('Google sign-in failed');
  let p: Record<string, unknown>;
  try {
    p = JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<string, unknown>;
  } catch {
    throw new UnauthorizedException('Google sign-in failed');
  }
  if (
    typeof p.sub !== 'string' ||
    !ISSUERS.has(String(p.iss)) ||
    p.aud !== clientId ||
    typeof p.exp !== 'number' ||
    p.exp * 1000 < now
  ) {
    throw new UnauthorizedException('Google sign-in failed');
  }
  const email = typeof p.email === 'string' ? p.email.toLowerCase() : null;
  const name =
    typeof p.name === 'string' && p.name.trim().length >= 2 ? p.name.trim().slice(0, 80) : 'New user';
  return { sub: p.sub, email, emailVerified: p.email_verified === true, name };
}
