import { NextRequest, NextResponse } from 'next/server';
import {
  clearOAuthStateCookie,
  getGoogleCallbackUrl,
  OAUTH_STATE_COOKIE,
  resolveGoogleOAuthConfig,
  setSiteSessionCookie,
  verifyCookiePayload,
  verifyGoogleIdToken,
  type OAuthStatePayload,
  type SiteCustomerSession,
} from '@/lib/auth/google-oauth';
import { getServerEnv } from '@/lib/config/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function redirectWithError(req: NextRequest, code: string): NextResponse {
  const target = new URL('/account', getServerEnv().appUrl || req.url);
  target.searchParams.set('error', code);
  const res = NextResponse.redirect(target);
  clearOAuthStateCookie(res);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

export async function GET(req: NextRequest) {
  const oauthError = req.nextUrl.searchParams.get('error');
  if (oauthError) {
    return redirectWithError(req, 'google_oauth_cancelled');
  }

  const code = req.nextUrl.searchParams.get('code')?.trim() || '';
  const returnedState = req.nextUrl.searchParams.get('state')?.trim() || '';
  const stateCookie = req.cookies.get(OAUTH_STATE_COOKIE)?.value;
  const savedState = verifyCookiePayload<OAuthStatePayload>(stateCookie);

  if (!code || !returnedState || !savedState || savedState.state !== returnedState) {
    return redirectWithError(req, 'invalid_oauth_state');
  }

  const config = await resolveGoogleOAuthConfig();
  if (!config.enabled || !config.clientId || !config.clientSecret) {
    return redirectWithError(req, 'google_oauth_not_configured');
  }

  const env = getServerEnv();
  if (!env.adminApiUrl || !env.serviceKey) {
    return redirectWithError(req, 'auth_backend_not_configured');
  }

  try {
    // 1. Exchange authorization code for Google tokens with PKCE.
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: getGoogleCallbackUrl(),
        grant_type: 'authorization_code',
        code_verifier: savedState.codeVerifier,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });

    if (!tokenRes.ok) {
      return redirectWithError(req, 'token_exchange_failed');
    }

    const tokenJson = (await tokenRes.json()) as { id_token?: string };
    if (!tokenJson.id_token) {
      return redirectWithError(req, 'missing_id_token');
    }

    // 2. Verify Google ID token claims (aud, iss, exp, email_verified, nonce).
    const identity = await verifyGoogleIdToken(
      tokenJson.id_token,
      config.clientId,
      savedState.nonce
    );
    if (!identity) {
      return redirectWithError(req, 'invalid_id_token');
    }

    // 3. Exchange verified identity with tm-admin central governance.
    const exchangeRes = await fetch(
      `${env.adminApiUrl}/api/v1/service/customers/oauth-exchange`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Service-Key': env.serviceKey,
        },
        body: JSON.stringify({
          provider: 'google',
          providerSubject: identity.sub,
          email: identity.email,
          emailVerified: true,
          displayName: identity.name,
          avatarUrl: identity.picture,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      }
    );

    const exchangeJson = (await exchangeRes.json().catch(() => ({}))) as {
      ok?: boolean;
      code?: string;
      sessionToken?: string;
      expiresAt?: string;
      customer?: SiteCustomerSession;
    };

    if (exchangeRes.status === 403) {
      return redirectWithError(
        req,
        exchangeJson.code || 'account_suspended'
      );
    }

    if (!exchangeRes.ok || !exchangeJson.sessionToken || !exchangeJson.customer) {
      return redirectWithError(req, 'admin_exchange_failed');
    }

    const redirectTarget = new URL(savedState.redirectTo || '/account', env.appUrl);
    const res = NextResponse.redirect(redirectTarget);
    clearOAuthStateCookie(res);
    setSiteSessionCookie(
      res,
      exchangeJson.sessionToken,
      exchangeJson.customer,
      exchangeJson.expiresAt
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch {
    return redirectWithError(req, 'oauth_callback_error');
  }
}
