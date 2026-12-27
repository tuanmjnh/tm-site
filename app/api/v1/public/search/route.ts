import { NextRequest, NextResponse } from 'next/server';
import { loadUniversalSearch } from '@/server/loaders/storefront';
import { toSafeErrorPayload } from '@/lib/api/errors';
import { getServerLocale } from '@/lib/i18n/server-locale';

export async function GET(req: NextRequest) {
  try {
    const q = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 500);
    const limitParam = req.nextUrl.searchParams.get('limit');
    const localeParam = req.nextUrl.searchParams.get('locale');
    const locale =
      localeParam === 'en' || localeParam === 'vi'
        ? localeParam
        : await getServerLocale();

    const limit = Math.min(20, Math.max(1, Number(limitParam) || 8));
    const result = await loadUniversalSearch(q, locale);

    return NextResponse.json(
      {
        query: result.data.query,
        items: result.data.products.slice(0, limit),
        articles: result.data.articles.slice(0, limit),
        categories: result.data.categories.slice(0, limit),
        articleCategories: result.data.articleCategories.slice(0, limit),
        pages: result.data.pages.slice(0, limit),
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
          'X-TM-Data-Source': result.source,
        },
      }
    );
  } catch (error) {
    const err = toSafeErrorPayload(error, crypto.randomUUID());
    return NextResponse.json(err.body, { status: err.status });
  }
}
