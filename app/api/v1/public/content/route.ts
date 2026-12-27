import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { ArticleFormatSchema, type ArticleFormat } from '@/lib/api/schemas';
import { toSafeErrorPayload } from '@/lib/api/errors';
import { loadArticlesPage } from '@/server/loaders/storefront';
import type { ArticleMongoSort } from '@/server/db/repositories/content-repository';

export async function GET(req: NextRequest) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const sp = req.nextUrl.searchParams;
  const locale = sp.get('locale') === 'en' ? 'en' : 'vi';

  const parsedPage = Number.parseInt(sp.get('page') ?? '1', 10);
  const parsedLimit = Number.parseInt(sp.get('limit') ?? '12', 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  // Strictly cap batch size to 24 per request for large collections
  const limit =
    Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.min(parsedLimit, 24)
      : 12;

  const rawFormat = sp.get('format')?.trim();
  const parsedFormat =
    rawFormat && rawFormat !== 'all'
      ? ArticleFormatSchema.safeParse(rawFormat)
      : null;
  const format: ArticleFormat | 'all' = parsedFormat?.success
    ? parsedFormat.data
    : 'all';

  const rawSort = sp.get('sort')?.trim();
  const sort: ArticleMongoSort =
    rawSort === 'oldest' || rawSort === 'title' ? rawSort : 'newest';

  const category = sp.get('category')?.trim().slice(0, 120) || undefined;
  const q = sp.get('q')?.trim().slice(0, 500) || undefined;
  const includeFacets = sp.get('facets') === '1';

  try {
    const result = await loadArticlesPage(
      {
        format,
        category,
        q,
        sort,
        page,
        limit,
        includeFacets,
      },
      locale
    );

    return NextResponse.json(result.data, {
      status: 200,
      headers: {
        'X-Request-Id': requestId,
        'X-TM-Data-Source': result.source,
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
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
