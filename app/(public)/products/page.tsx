import type { Metadata } from 'next';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { buildDynamicOgImageUrl } from '@/lib/seo/og-url';
import {
  normalizePriceRange,
  parseAttrFilters,
  parsePriceParam,
} from '@/lib/storefront/catalog-filters';
import { loadBootstrap, loadProducts } from '@/server/loaders/storefront';
import { SiteContainer } from '@/components/site/site-container';
import { PageHeading } from '@/components/site/page-heading';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { ProductCatalogControls } from '@/components/storefront/product-filters';
import { InfiniteProductCatalog } from '@/components/storefront/infinite-product-catalog';
import { RecentlyViewedStrip } from '@/components/storefront/recently-viewed-strip';
import { EmptyState, ErrorState } from '@/components/site/states';

export const dynamic = 'force-dynamic';

type SearchParams = Promise<{
  q?: string;
  category?: string;
  brand?: string;
  availability?: string;
  minPrice?: string;
  maxPrice?: string;
  attr?: string | string[];
  sort?: string;
  page?: string;
}>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const sp = await searchParams;
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();
  const hasFilters = Boolean(
    sp.q ||
      sp.category ||
      sp.brand ||
      sp.availability ||
      sp.minPrice ||
      sp.maxPrice ||
      sp.attr ||
      sp.sort ||
      sp.page
  );

  try {
    const { data: bootstrap } = await loadBootstrap(locale);
    return buildPageMetadata({
      baseUrl: appUrl,
      brandName: bootstrap.brand.name,
      titleTemplate: bootstrap.seo?.titleTemplate,
      title: locale === 'en' ? 'Product Catalog' : 'Danh mục sản phẩm',
      description:
        locale === 'en'
          ? 'Browse architectural lighting, workspace hardware, and acoustic systems synchronized from TM-Admin.'
          : 'Duyệt toàn bộ sản phẩm công khai theo danh mục, thương hiệu và tình trạng hàng được đồng bộ từ TM-Admin.',
      canonicalPath: '/products',
      noindex: hasFilters,
      ogImage:
        bootstrap.seo?.ogImage ||
        bootstrap.brand.ogImageUrl ||
        buildDynamicOgImageUrl(appUrl, { type: 'brand', locale }),
      ogImageWidth: 1200,
      ogImageHeight: 630,
    });
  } catch {
    return { title: locale === 'en' ? 'Product Catalog' : 'Danh mục sản phẩm' };
  }
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const locale = await getServerLocale();
  const isEn = locale === 'en';
  const page = Number.parseInt(sp.page ?? '1', 10);
  const { minPrice, maxPrice } = normalizePriceRange(
    parsePriceParam(sp.minPrice),
    parsePriceParam(sp.maxPrice)
  );
  const attrs = parseAttrFilters(sp.attr);

  let listing;
  try {
    const res = await loadProducts({
      q: sp.q,
      category: sp.category,
      availability: sp.availability,
      minPrice,
      maxPrice,
      attrs,
      sort: sp.sort,
      page: Number.isFinite(page) && page > 0 ? page : 1,
      limit: 9,
      locale,
    });
    listing = res.data;
  } catch (err) {
    return (
      <SiteContainer className="py-12">
        <ErrorState
          title={
            isEn
              ? 'Unable to load product catalog'
              : 'Không thể tải danh mục sản phẩm'
          }
          description={
            err instanceof Error
              ? err.message
              : isEn
                ? 'Please try again shortly.'
                : 'Vui lòng thử lại sau ít phút.'
          }
        />
      </SiteContainer>
    );
  }

  return (
    <SiteContainer className="py-10 sm:py-12">
      <Breadcrumbs
        items={[
          { label: isEn ? 'Home' : 'Trang chủ', href: '/' },
          { label: isEn ? 'Products' : 'Sản phẩm', href: '/products' },
        ]}
      />

      <PageHeading
        eyebrow={isEn ? 'Public catalog' : 'Danh mục công khai'}
        title={isEn ? 'All products' : 'Toàn bộ sản phẩm'}
        description={
          isEn
            ? 'Filter by category, availability, or keyword. Every item supports quick cart add, wishlist saving, and QR lookup.'
            : 'Lọc theo danh mục, tình trạng sẵn hàng hoặc từ khóa. Hỗ trợ thêm nhanh giỏ hàng, lưu yêu thích và tra cứu QR.'
        }
        className="mb-8"
      />

      <ProductCatalogControls
        facets={listing.facets}
        priceRange={listing.priceRange}
        availableSorts={listing.availableSorts}
        appliedSort={listing.appliedSort}
        totalCount={listing.total}
      >
        {listing.items.length === 0 ? (
          <EmptyState
            title={
              isEn
                ? 'No matching products found'
                : 'Không tìm thấy sản phẩm phù hợp'
            }
            description={
              isEn
                ? 'Try clearing active filters or searching a different keyword.'
                : 'Thử bỏ bớt tiêu chí lọc hoặc tìm với từ khóa khác.'
            }
            actionLabel={isEn ? 'View all products' : 'Xem toàn bộ sản phẩm'}
            actionHref="/products"
          />
        ) : (
          <InfiniteProductCatalog
            key={`products:${sp.q ?? ''}|${sp.category ?? ''}|${sp.availability ?? ''}|${minPrice ?? ''}|${maxPrice ?? ''}|${attrs.map((a) => `${a.key}:${a.value}`).join(',')}|${sp.sort ?? ''}|${listing.page}|${locale}`}
            initialItems={listing.items}
            initialPage={listing.page}
            totalPages={listing.totalPages}
            total={listing.total}
            limit={9}
            columns={3}
            queryParams={{
              q: sp.q,
              category: sp.category,
              availability: sp.availability,
              minPrice,
              maxPrice,
              attrs,
              sort: sp.sort,
            }}
          />
        )}
      </ProductCatalogControls>
      <RecentlyViewedStrip className="mt-14" />
    </SiteContainer>
  );
}
