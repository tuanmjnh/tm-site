import { NextRequest, NextResponse } from 'next/server';
import {
  readSiteSessionFromRequest,
  setSiteSessionCookie,
  type SiteCustomerSession,
} from '@/lib/auth/google-oauth';
import { getServerEnv } from '@/lib/config/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = readSiteSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const { adminApiUrl } = getServerEnv();
  if (!adminApiUrl) {
    return NextResponse.json(
      { ok: true, profile: session.customer },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const upstream = await fetch(`${adminApiUrl}/api/v1/portal/profile`, {
    headers: { Authorization: `Bearer ${session.sessionToken}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  const body = await upstream.json().catch(() => ({}));
  return NextResponse.json(body, {
    status: upstream.status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function PATCH(req: NextRequest) {
  const session = readSiteSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const { adminApiUrl } = getServerEnv();
  if (!adminApiUrl) {
    return NextResponse.json(
      { error: 'Admin API is not configured' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const payload = await req.json().catch(() => null);
  if (!payload || typeof payload !== 'object') {
    return NextResponse.json(
      { error: 'Invalid JSON payload' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const upstream = await fetch(`${adminApiUrl}/api/v1/portal/profile`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.sessionToken}`,
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });

  const body = (await upstream.json().catch(() => ({}))) as {
    ok?: boolean;
    profile?: SiteCustomerSession;
  };
  const res = NextResponse.json(body, {
    status: upstream.status,
    headers: { 'Cache-Control': 'no-store' },
  });
  if (upstream.ok && body.profile) {
    setSiteSessionCookie(res, session.sessionToken, body.profile);
  }
  return res;
}
