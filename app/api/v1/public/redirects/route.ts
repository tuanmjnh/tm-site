import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { normalizeRedirectFromPath } from '@tuanmjnh/tm-core';
import { toSafeErrorPayload } from '@/lib/api/errors';
import {
  listPublicRedirects,
  lookupPublicRedirect,
} from '@/server/loaders/storefront';

export async function GET(req: NextRequest) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const rawPath = req.nextUrl.searchParams.get('path');

  try {
    if (rawPath) {
      const normalized = normalizeRedirectFromPath(rawPath);
      const result = await lookupPublicRedirect(normalized);
      return NextResponse.json(result.data, {
        status: 200,
        headers: {
          'X-Request-Id': requestId,
          'X-TM-Data-Source': result.source,
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60',
        },
      });
    }

    const result = await listPublicRedirects();
    return NextResponse.json(result.data, {
      status: 200,
      headers: {
        'X-Request-Id': requestId,
        'X-TM-Data-Source': result.source,
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60',
      },
    });
  } catch (err) {
    const mapped = toSafeErrorPayload(err, requestId);
    return NextResponse.json(mapped.body, {
      status: mapped.status,
      headers: { 'X-Request-Id': requestId },
    });
  }
}
