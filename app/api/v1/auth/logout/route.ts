import { NextResponse } from 'next/server';
import { clearSiteSessionCookie } from '@/lib/auth/google-oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  const res = NextResponse.json(
    { ok: true },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
  clearSiteSessionCookie(res);
  return res;
}
