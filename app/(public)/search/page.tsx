import type { Metadata } from 'next';
import Link from 'next/link';
import { FolderOpen, QrCode, Search } from 'lucide-react';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { buildPageMetadata } from '@/lib/seo/metadata';
import {
  loadBootstrap,
  loadProducts,
  loadUniversalSearch,
} from '@/server/loaders/storefront';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { PageHeading, SectionHeading } from '@/components/site/page-heading';
import { ProductCatalogControls } from '@/components/storefront/product-filters';
import { ProductGrid } from '@/components/storefront/product-grid';
import { ProductPagination } from '@/components/storefront/product-pagination';
import { ContentCard } from '@/components/content/content-card';
import { EmptyState } from '@/components/site/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export const dynamic = 'force-dynamic';

type SearchParams = Promise<{
  q?: string;
  category?: string;
  brand?: string;
  availability?: string;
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
  try {
    const { data: bootstrap } = await loadBootstrap(locale);
    return buildPageMetadata({
      baseUrl: appUrl,
      brandName: bootstrap.brand.name,
      title: sp.q
        ? `${locale === 'en' ? 'Search' : 'Tìm kiếm'}: ${sp.q}`
        : locale === 'en'
          ? 'Universal Search'
          : 'Tìm kiếm toàn trang',
      description:
        locale === 'en'
          ? 'Search products, SKUs, multi-format articles, and categories.'
          : 'Tìm kiếm sản phẩm, mã SKU, bài viết kỹ thuật và danh mục.',
      canonicalPath: '/search',
      noindex: true,
    });
  } catch {
    return {
      title: locale === 'en' ? 'Search' : 'Tìm kiếm',
      robots: { index: false, follow: true },
    };
  }
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const locale = await getServerLocale();
  const isEn = locale === 'en';
  const page = Number.parseInt(sp.page ?? '1', 10);
  const query = sp.q?.trim() ?? '';

  const [{ data: listing }, universalRes] = await Promise.all([
    loadProducts({
      q: query || undefined,
      category: sp.category,
      availability: sp.availability,
      sort: sp.sort,
      page: Number.isFinite(page) && page > 0 ? page : 1,
      limit: 9,
      locale,
    }),
    query ? loadUniversalSearch(query, locale) : Promise.resolve(null),
  ]);
  const universal = universalRes?.data ?? {
    query,
    products: [],
    articles: [],
    categories: [],
  };

  return (
    <SiteContainer className="py-10 sm:py-12 space-y-10">
      <div>
        <Breadcrumbs
          items={[
            { label: isEn ? 'Home' : 'Trang chủ', href: '/' },
            { label: isEn ? 'Search' : 'Tìm kiếm', href: '/search' },
          ]}
        />

        <PageHeading
          eyebrow={isEn ? 'Universal search' : 'Tìm kiếm toàn trang'}
          title={
            query
              ? isEn
                ? `Results for "${query}"`
                : `Kết quả cho "${query}"`
              : isEn
                ? 'Search products & articles'
                : 'Tìm kiếm sản phẩm & bài viết'
          }
          description={
            isEn
              ? 'Search across products, SKUs, categories, and technical articles — or scan a product QR code directly.'
              : 'Tìm theo tên sản phẩm, mã SKU, danh mục và bài viết kỹ thuật — hoặc quét mã QR sản phẩm trực tiếp.'
          }
          className="mb-6"
        />

        {/* Inline search bar + QR scan action */}
        <form
          action="/search"
          method="get"
          className="flex flex-col gap-3 sm:flex-row sm:items-center max-w-2xl"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <Input
              name="q"
              defaultValue={query}
              placeholder={
                isEn
                  ? 'Search product name, SKU, or article topic...'
                  : 'Nhập tên sản phẩm, mã SKU hoặc chủ đề bài viết...'
              }
              className="pl-9 h-10"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit" className="h-10">
              {isEn ? 'Search' : 'Tìm kiếm'}
            </Button>
            <Button asChild variant="outline" className="h-10 gap-1.5">
              <Link href="/scan">
                <QrCode className="size-4" aria-hidden="true" />
                <span>{isEn ? 'Scan QR' : 'Quét QR'}</span>
              </Link>
            </Button>
          </div>
        </form>
      </div>

      {/* Matched categories */}
      {universal.categories.length > 0 && (
        <section className="space-y-3">
          <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
            {isEn ? 'Matched categories' : 'Danh mục khớp từ khóa'}
          </p>
          <div className="flex flex-wrap gap-2">
            {universal.categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/categories/${cat.slug}`}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-elevated px-3.5 py-2 text-sm font-medium text-foreground hover:border-primary"
              >
                <FolderOpen className="size-4 text-primary" aria-hidden="true" />
                <span>{cat.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Matched products with full filter controls */}
      <ProductCatalogControls
        facets={listing.facets}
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
                ? 'Check your spelling, SKU code, or browse the full product catalog.'
                : 'Kiểm tra lại chính tả, mã SKU hoặc duyệt toàn bộ danh mục sản phẩm công khai.'
            }
            actionLabel={isEn ? 'View all products' : 'Xem toàn bộ sản phẩm'}
            actionHref="/products"
          />
        ) : (
          <>
            <ProductGrid products={listing.items} columns={3} />
            <ProductPagination
              page={listing.page}
              totalPages={listing.totalPages}
            />
          </>
        )}
      </ProductCatalogControls>

      {/* Matched articles */}
      {universal.articles.length > 0 && (
        <section className="border-t border-border pt-10">
          <SectionHeading
            eyebrow={isEn ? 'Journal matches' : 'Bài viết liên quan'}
            title={
              isEn
                ? `Matching articles (${universal.articles.length})`
                : `Bài viết khớp từ khóa (${universal.articles.length})`
            }
          />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {universal.articles.map((article) => (
              <ContentCard key={article.id} article={article} />
            ))}
          </div>
        </section>
      )}
    </SiteContainer>
  );
}
