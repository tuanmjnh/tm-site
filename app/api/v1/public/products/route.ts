import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { toSafeErrorPayload } from '@/lib/api/errors';
import {
  normalizePriceRange,
  parseAttrFilters,
  parsePriceParam,
} from '@/lib/storefront/catalog-filters';
import { loadProducts } from '@/server/loaders/storefront';

export async function GET(req: NextRequest) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const sp = req.nextUrl.searchParams;
  const page = Number.parseInt(sp.get('page') ?? '1', 10);
  const limit = Number.parseInt(sp.get('limit') ?? '9', 10);
  const locale = sp.get('locale') === 'en' ? 'en' : 'vi';
  const { minPrice, maxPrice } = normalizePriceRange(
    parsePriceParam(sp.get('minPrice')),
    parsePriceParam(sp.get('maxPrice'))
  );
  const attrs = parseAttrFilters(sp.getAll('attr'));

  try {
    const result = await loadProducts(
      {
        q: sp.get('q')?.trim().slice(0, 500) || undefined,
        category: sp.get('category')?.slice(0, 80) ?? undefined,
        availability: sp.get('availability')?.slice(0, 40) ?? undefined,
        minPrice,
        maxPrice,
        attrs,
        sort: sp.get('sort')?.slice(0, 40) ?? undefined,
        page: Number.isFinite(page) && page > 0 ? page : 1,
        limit: Number.isFinite(limit) && limit > 0 ? Math.min(limit, 24) : 9,
      },
      locale
    );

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
