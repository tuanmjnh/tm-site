import { NextRequest, NextResponse } from 'next/server';
import {
  readSiteSessionFromRequest,
  resolveGoogleOAuthConfig,
} from '@/lib/auth/google-oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = readSiteSessionFromRequest(req);
  const google = await resolveGoogleOAuthConfig();

  return NextResponse.json(
    {
      authenticated: Boolean(session),
      googleOAuthEnabled: google.enabled,
      customer: session?.customer ?? null,
    },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    }
  );
}
