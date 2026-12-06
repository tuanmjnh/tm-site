import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { toSafeErrorPayload } from '@/lib/api/errors';
import { loadCategories } from '@/server/loaders/storefront';

export async function GET(req: NextRequest) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const locale = req.nextUrl.searchParams.get('locale') === 'en' ? 'en' : 'vi';

  try {
    const result = await loadCategories(locale);
    return NextResponse.json(
      { items: result.data },
      {
        status: 200,
        headers: {
          'X-Request-Id': requestId,
          'X-TM-Data-Source': result.source,
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60',
        },
      }
    );
  } catch (err) {
    const mapped = toSafeErrorPayload(err, requestId);
    return NextResponse.json(mapped.body, {
      status: mapped.status,
      headers: { 'X-Request-Id': requestId },
    });
  }
}
