import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
} from '@/lib/seo/metadata';
import { buildDynamicOgImageUrl } from '@/lib/seo/og-url';
import {
  normalizePriceRange,
  parseAttrFilters,
  parsePriceParam,
} from '@/lib/storefront/catalog-filters';
import {
  loadBootstrap,
  loadCategoryBySlug,
  loadProducts,
} from '@/server/loaders/storefront';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { PageHeading } from '@/components/site/page-heading';
import { JsonLd } from '@/components/site/json-ld';
import { ProductCatalogControls } from '@/components/storefront/product-filters';
import { InfiniteProductCatalog } from '@/components/storefront/infinite-product-catalog';
import { EmptyState } from '@/components/site/states';

export const dynamic = 'force-dynamic';

type SearchParams = Promise<{
  q?: string;
  brand?: string;
  availability?: string;
  minPrice?: string;
  maxPrice?: string;
  attr?: string | string[];
  sort?: string;
  page?: string;
}>;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();
  const hasFilters = Boolean(
    sp.q ||
      sp.brand ||
      sp.availability ||
      sp.minPrice ||
      sp.maxPrice ||
      sp.attr ||
      sp.sort ||
      sp.page
  );

  try {
    const [bootRes, catRes] = await Promise.all([
      loadBootstrap(locale),
      loadCategoryBySlug(slug, locale),
    ]);
    if (!catRes.data) {
      return {
        title: locale === 'en' ? 'Category Not Found' : 'Không tìm thấy danh mục',
        robots: { index: false },
      };
    }
    const cat = catRes.data;
    return buildPageMetadata({
      baseUrl: appUrl,
      brandName: bootRes.data.brand.name,
      titleTemplate: bootRes.data.seo?.titleTemplate,
      title: cat.seo?.title ?? cat.name,
      description:
        cat.seo?.description ||
        cat.description ||
        bootRes.data.seo?.defaultDescription ||
        `${cat.name} — ${bootRes.data.brand.name}`,
      canonicalPath: `/categories/${cat.slug}`,
      noindex: hasFilters,
      ogImage:
        cat.image?.url ||
        bootRes.data.seo?.ogImage ||
        bootRes.data.brand.ogImageUrl ||
        buildDynamicOgImageUrl(appUrl, { type: 'brand', locale }),
      ogImageWidth: 1200,
      ogImageHeight: 630,
    });
  } catch {
    return { title: locale === 'en' ? 'Category' : 'Danh mục sản phẩm' };
  }
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();
  const isEn = locale === 'en';
  const page = Number.parseInt(sp.page ?? '1', 10);
  const { minPrice, maxPrice } = normalizePriceRange(
    parsePriceParam(sp.minPrice),
    parsePriceParam(sp.maxPrice)
  );
  const attrs = parseAttrFilters(sp.attr);

  const [catRes, listRes] = await Promise.all([
    loadCategoryBySlug(slug, locale),
    loadProducts({
      category: slug,
      q: sp.q,
      availability: sp.availability,
      minPrice,
      maxPrice,
      attrs,
      sort: sp.sort,
      page: Number.isFinite(page) && page > 0 ? page : 1,
      limit: 9,
      locale,
    }),
  ]);

  const category = catRes.data;
  if (!category) {
    notFound();
  }

  const listing = listRes.data;
  const breadcrumbs = [
    { label: isEn ? 'Home' : 'Trang chủ', href: '/' },
    { label: isEn ? 'Products' : 'Sản phẩm', href: '/products' },
    { label: category.name, href: `/categories/${category.slug}` },
  ];

  return (
    <SiteContainer className="py-10 sm:py-12">
      <JsonLd data={buildBreadcrumbJsonLd(appUrl, breadcrumbs)} />
      <Breadcrumbs items={breadcrumbs} />

      <PageHeading
        eyebrow={isEn ? 'Product category' : 'Danh mục sản phẩm'}
        title={category.name}
        description={category.description}
        className="mb-8"
      />

      <ProductCatalogControls
        facets={listing.facets}
        priceRange={listing.priceRange}
        availableSorts={listing.availableSorts}
        appliedSort={listing.appliedSort}
        totalCount={listing.total}
        lockedCategorySlug={category.slug}
      >
        {listing.items.length === 0 ? (
          <EmptyState
            title={
              isEn
                ? 'No matching products in this category'
                : 'Chưa có sản phẩm phù hợp trong danh mục này'
            }
            description={
              isEn
                ? 'Try resetting filters or exploring other categories.'
                : 'Thử đặt lại bộ lọc hoặc duyệt sang các danh mục khác.'
            }
            actionLabel={isEn ? 'View all products' : 'Xem toàn bộ sản phẩm'}
            actionHref="/products"
          />
        ) : (
          <InfiniteProductCatalog
            key={`cat:${category.slug}|${sp.q ?? ''}|${sp.availability ?? ''}|${minPrice ?? ''}|${maxPrice ?? ''}|${attrs.map((a) => `${a.key}:${a.value}`).join(',')}|${sp.sort ?? ''}|${listing.page}|${locale}`}
            initialItems={listing.items}
            initialPage={listing.page}
            totalPages={listing.totalPages}
            total={listing.total}
            limit={9}
            columns={3}
            queryParams={{
              category: slug,
              q: sp.q,
              availability: sp.availability,
              minPrice,
              maxPrice,
              attrs,
              sort: sp.sort,
            }}
          />
        )}
      </ProductCatalogControls>
    </SiteContainer>
  );
}
