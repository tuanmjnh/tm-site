import { NextRequest, NextResponse } from 'next/server';
import {
  createOAuthStateCookieValue,
  getGoogleCallbackUrl,
  resolveGoogleOAuthConfig,
  setOAuthStateCookie,
} from '@/lib/auth/google-oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const redirectTo = req.nextUrl.searchParams.get('next') ?? '/account';
  const config = await resolveGoogleOAuthConfig();

  if (!config.enabled || !config.clientId || !config.clientSecret) {
    const errorUrl = new URL('/account', req.url);
    errorUrl.searchParams.set('error', 'google_oauth_not_configured');
    return NextResponse.redirect(errorUrl);
  }

  const { value, payload, codeChallenge } =
    createOAuthStateCookieValue(redirectTo);

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', config.clientId);
  authUrl.searchParams.set('redirect_uri', getGoogleCallbackUrl());
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', payload.state);
  authUrl.searchParams.set('nonce', payload.nonce);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('prompt', 'select_account');

  const res = NextResponse.redirect(authUrl);
  setOAuthStateCookie(res, value);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
