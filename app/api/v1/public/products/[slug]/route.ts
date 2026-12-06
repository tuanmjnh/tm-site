import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { TmApiError, toSafeErrorPayload } from '@/lib/api/errors';
import { loadProductBySlug } from '@/server/loaders/storefront';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const { slug } = await context.params;
  const locale = req.nextUrl.searchParams.get('locale') === 'en' ? 'en' : 'vi';

  if (!slug || !/^[a-z0-9-]+$/i.test(slug)) {
    const mapped = toSafeErrorPayload(
      new TmApiError('VALIDATION_ERROR', 'Đường dẫn sản phẩm không hợp lệ.', 400, requestId),
      requestId
    );
    return NextResponse.json(mapped.body, { status: mapped.status });
  }

  try {
    const result = await loadProductBySlug(slug, locale);
    if (!result.data) {
      const mapped = toSafeErrorPayload(
        new TmApiError('NOT_FOUND', 'Không tìm thấy sản phẩm.', 404, requestId),
        requestId
      );
      return NextResponse.json(mapped.body, { status: mapped.status });
    }
    return NextResponse.json(result.data, {
      status: 200,
      headers: {
        'X-Request-Id': requestId,
        'X-TM-Data-Source': result.source,
        'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=60',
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
