import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { toSafeErrorPayload } from '@/lib/api/errors';
import { loadProductBySlug } from '@/server/loaders/storefront';

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-_]{0,140}$/i;

export async function GET(req: NextRequest) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const sp = req.nextUrl.searchParams;
  const locale = sp.get('locale') === 'en' ? 'en' : 'vi';
  const rawSlugs = sp.get('slugs') ?? '';

  const slugs = Array.from(
    new Set(
      rawSlugs
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && SLUG_PATTERN.test(s))
    )
  ).slice(0, 3);

  if (slugs.length === 0) {
    return NextResponse.json(
      { items: [] },
      {
        status: 200,
        headers: { 'X-Request-Id': requestId },
      }
    );
  }

  try {
    const results = await Promise.all(
      slugs.map((slug) =>
        loadProductBySlug(slug, locale).catch(() => ({
          data: null,
          source: 'fixture' as const,
        }))
      )
    );

    const items = results
      .map((res) => res.data)
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .map((item) => ({
        id: item.id,
        slug: item.slug,
        sku: item.sku,
        name: item.name,
        shortDescription: item.shortDescription,
        thumbnail: item.thumbnail,
        price: item.price,
        brand: item.brand,
        category: item.category,
        availability: item.availability,
        stock: item.stock,
        hasModel3d: Boolean(item.model3d?.url || item.hasModel3d),
        canonicalPath: item.canonicalPath,
        variants: item.variants,
        attributes: item.attributes,
      }));

    return NextResponse.json(
      { items },
      {
        status: 200,
        headers: {
          'X-Request-Id': requestId,
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=60',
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
