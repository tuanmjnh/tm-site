import 'server-only';

import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { getServerEnv } from '@/lib/config/env';

export const OAUTH_STATE_COOKIE = 'tm_site_oauth_state';
export const SITE_SESSION_COOKIE = 'tm_site_session';

const OAUTH_STATE_TTL_SEC = 10 * 60; // 10 minutes
const SITE_SESSION_TTL_SEC = 12 * 60 * 60; // 12 hours
const MIN_SECRET_LENGTH = 32;

export interface OAuthStatePayload {
  state: string;
  nonce: string;
  codeVerifier: string;
  redirectTo: string;
  exp: number;
}

export interface SiteCustomerSession {
  customerCode: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  address: string;
  city: string;
  segment: string;
  loyaltyPoints: number;
  totalOrders: number;
  totalSpent: number;
}

export interface SiteSessionPayload {
  sessionToken: string;
  customer: SiteCustomerSession;
  exp: number;
}

function getSigningKey(): Buffer {
  const { authSecret } = getServerEnv();
  if (authSecret && authSecret.length >= MIN_SECRET_LENGTH) {
    return crypto.createHash('sha256').update(authSecret).digest();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      `AUTH_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters in production.`
    );
  }
  return crypto
    .createHash('sha256')
    .update(`tm-site-dev:${process.cwd()}`)
    .digest();
}

export function signCookiePayload<T extends object>(payload: T): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyCookiePayload<T extends { exp?: number }>(
  token: string | undefined | null
): T | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const expected = crypto
      .createHmac('sha256', getSigningKey())
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as T;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!parsed.exp || parsed.exp <= nowSec) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isSecureCookieContext(): boolean {
  if (process.env.NODE_ENV === 'production') return true;
  const { appUrl } = getServerEnv();
  return appUrl.startsWith('https://');
}

export function sanitizeRedirectPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/account';
  return raw.slice(0, 200);
}

export function createPkcePair(): {
  codeVerifier: string;
  codeChallenge: string;
} {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function createOAuthStateCookieValue(
  redirectTo: string
): { value: string; payload: OAuthStatePayload; codeChallenge: string } {
  const { codeVerifier, codeChallenge } = createPkcePair();
  const payload: OAuthStatePayload = {
    state: crypto.randomBytes(24).toString('base64url'),
    nonce: crypto.randomBytes(24).toString('base64url'),
    codeVerifier,
    redirectTo: sanitizeRedirectPath(redirectTo),
    exp: Math.floor(Date.now() / 1000) + OAUTH_STATE_TTL_SEC,
  };
  return {
    value: signCookiePayload(payload),
    payload,
    codeChallenge,
  };
}

export function setOAuthStateCookie(res: NextResponse, value: string): void {
  res.cookies.set(OAUTH_STATE_COOKIE, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookieContext(),
    path: '/api/v1/auth/google',
    maxAge: OAUTH_STATE_TTL_SEC,
  });
}

export function clearOAuthStateCookie(res: NextResponse): void {
  res.cookies.set(OAUTH_STATE_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookieContext(),
    path: '/api/v1/auth/google',
    maxAge: 0,
  });
}

export function setSiteSessionCookie(
  res: NextResponse,
  sessionToken: string,
  customer: SiteCustomerSession,
  expiresAtIso?: string
): void {
  const parsedExp = expiresAtIso
    ? Math.floor(new Date(expiresAtIso).getTime() / 1000)
    : 0;
  const nowSec = Math.floor(Date.now() / 1000);
  const exp =
    parsedExp > nowSec ? parsedExp : nowSec + SITE_SESSION_TTL_SEC;
  const maxAge = Math.max(60, exp - nowSec);

  const value = signCookiePayload<SiteSessionPayload>({
    sessionToken,
    customer,
    exp,
  });

  res.cookies.set(SITE_SESSION_COOKIE, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookieContext(),
    path: '/',
    maxAge,
  });
}

export function clearSiteSessionCookie(res: NextResponse): void {
  res.cookies.set(SITE_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookieContext(),
    path: '/',
    maxAge: 0,
  });
}

export function readSiteSessionFromRequest(
  req: NextRequest
): SiteSessionPayload | null {
  return verifyCookiePayload<SiteSessionPayload>(
    req.cookies.get(SITE_SESSION_COOKIE)?.value
  );
}

export function getGoogleCallbackUrl(): string {
  const { appUrl } = getServerEnv();
  return `${appUrl}/api/v1/auth/google/callback`;
}

export interface ResolvedGoogleOAuthConfig {
  enabled: boolean;
  clientId: string;
  clientSecret: string;
  source: 'admin' | 'env' | 'none';
}

export async function resolveGoogleOAuthConfig(): Promise<ResolvedGoogleOAuthConfig> {
  const env = getServerEnv();
  let clientId = env.authGoogleId ?? '';
  const clientSecret = env.authGoogleSecret ?? '';
  let source: 'admin' | 'env' | 'none' = clientId ? 'env' : 'none';
  let adminEnabled = false;

  if (env.adminApiUrl) {
    try {
      const res = await fetch(`${env.adminApiUrl}/api/v1/public/auth-config`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          googleEnabled?: boolean;
          googleClientId?: string;
        };
        if (data.googleClientId?.trim()) {
          clientId = data.googleClientId.trim();
          source = 'admin';
        }
        adminEnabled = Boolean(data.googleEnabled);
      }
    } catch {
      // Fallback gracefully to local env when tm-admin is unreachable.
    }
  }

  const enabled = Boolean(
    (adminEnabled || env.googleOAuthEnabled) && clientId && clientSecret
  );
  return { enabled, clientId, clientSecret, source };
}

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  emailVerified: true;
  name: string;
  picture: string;
}

function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  const parts = jwt.split('.');
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    return JSON.parse(
      Buffer.from(parts[1], 'base64url').toString('utf8')
    ) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function verifyGoogleIdToken(
  idToken: string,
  expectedClientId: string,
  expectedNonce: string
): Promise<VerifiedGoogleIdentity | null> {
  const jwtPayload = decodeJwtPayload(idToken);
  if (jwtPayload?.nonce && jwtPayload.nonce !== expectedNonce) {
    return null;
  }

  const infoUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`;
  const res = await fetch(infoUrl, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;

  const claims = (await res.json()) as Record<string, unknown>;
  const aud = String(claims.aud ?? '');
  const iss = String(claims.iss ?? '');
  const sub = String(claims.sub ?? '').trim();
  const email = String(claims.email ?? '').trim().toLowerCase();
  const emailVerified =
    claims.email_verified === true || claims.email_verified === 'true';
  const exp = Number(claims.exp ?? 0);
  const nowSec = Math.floor(Date.now() / 1000);

  if (aud !== expectedClientId) return null;
  if (iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') {
    return null;
  }
  if (!sub || !email || !emailVerified || !exp || exp <= nowSec) return null;

  return {
    sub,
    email,
    emailVerified: true,
    name: String(claims.name ?? email.split('@')[0] ?? 'Customer').trim(),
    picture: String(claims.picture ?? '').trim(),
  };
}
