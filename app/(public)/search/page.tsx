import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Clock,
  Compass,
  FileText,
  FolderOpen,
  Layers,
  Mail,
  MapPin,
  Newspaper,
  Phone,
  Search,
} from 'lucide-react';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { buildPageMetadata } from '@/lib/seo/metadata';
import type { SearchQuickPageDTO } from '@/lib/api/schemas';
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
          ? 'Search products, SKUs, categories, news formats, about, and contact information.'
          : 'Tìm kiếm sản phẩm, mã SKU, danh mục, loại tin tức, giới thiệu và thông tin liên hệ.',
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

function PageResultIcon({ kind }: { kind: SearchQuickPageDTO['kind'] }) {
  switch (kind) {
    case 'contact':
      return <Phone className="size-4 text-primary shrink-0" aria-hidden="true" />;
    case 'about':
      return (
        <Building2 className="size-4 text-primary shrink-0" aria-hidden="true" />
      );
    case 'page':
      return (
        <FileText className="size-4 text-primary shrink-0" aria-hidden="true" />
      );
    default:
      return (
        <Compass className="size-4 text-primary shrink-0" aria-hidden="true" />
      );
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

  const [{ data: listing }, { data: universal }] = await Promise.all([
    loadProducts({
      q: query || undefined,
      category: sp.category,
      availability: sp.availability,
      sort: sp.sort,
      page: Number.isFinite(page) && page > 0 ? page : 1,
      limit: 9,
      locale,
    }),
    loadUniversalSearch(query, locale),
  ]);

  const hasOtherMatches =
    universal.pages.length > 0 ||
    universal.categories.length > 0 ||
    universal.articleCategories.length > 0 ||
    universal.articles.length > 0;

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
                ? 'Search everything across the site'
                : 'Tìm kiếm toàn bộ thông tin'
          }
          description={
            isEn
              ? 'Find products, SKUs, categories, news types, company profile, and contact details in one place.'
              : 'Tìm sản phẩm, mã SKU, danh mục, loại tin tức, trang giới thiệu và thông tin liên hệ ngay tại một nơi.'
          }
          className="mb-6"
        />

        {/* Inline search bar */}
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
                  ? 'Search product, SKU, category, news type, about, contact...'
                  : 'Nhập sản phẩm, mã SKU, danh mục, loại tin, giới thiệu, liên hệ...'
              }
              className="pl-9 h-10"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit" className="h-10">
              {isEn ? 'Search' : 'Tìm kiếm'}
            </Button>
          </div>
        </form>
      </div>

      {/* Matched Pages, Contact & About */}
      {universal.pages.length > 0 && (
        <section className="space-y-4">
          <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
            {query
              ? isEn
                ? `Pages & Contact (${universal.pages.length})`
                : `Trang thông tin & Liên hệ (${universal.pages.length})`
              : isEn
                ? 'Quick access & Info'
                : 'Thông tin & Truy cập nhanh'}
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {universal.pages.map((item) => (
              <div
                key={item.id}
                className="tm-bento-surface flex flex-col justify-between gap-3 p-4 transition-colors duration-200 hover:border-primary/45"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-subtle">
                      <PageResultIcon kind={item.kind} />
                    </div>
                    <div className="min-w-0">
                      {item.badge && (
                        <p className="text-[11px] font-medium uppercase tracking-wider text-primary">
                          {item.badge}
                        </p>
                      )}
                      <Link
                        href={item.href}
                        className="mt-0.5 block text-sm font-semibold text-foreground transition-colors hover:text-primary"
                      >
                        {item.title}
                      </Link>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-text-secondary">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={item.href}
                    aria-label={item.title}
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-subtle text-text-muted transition-colors hover:border-primary/45 hover:text-primary"
                  >
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>

                {item.kind === 'contact' && item.meta && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border pt-3 text-xs text-text-secondary">
                    {item.meta.phone && (
                      <a
                        href={`tel:${item.meta.phone.replace(/[^\d+]/g, '')}`}
                        className="inline-flex items-center gap-1.5 font-mono font-medium text-foreground hover:text-primary"
                      >
                        <Phone className="size-3.5 text-primary" aria-hidden="true" />
                        <span>{item.meta.phone}</span>
                      </a>
                    )}
                    {item.meta.email && (
                      <a
                        href={`mailto:${item.meta.email}`}
                        className="inline-flex items-center gap-1.5 hover:text-primary"
                      >
                        <Mail className="size-3.5 text-primary" aria-hidden="true" />
                        <span>{item.meta.email}</span>
                      </a>
                    )}
                    {item.meta.hours && (
                      <span className="inline-flex items-center gap-1.5 text-text-muted">
                        <Clock className="size-3.5 text-primary" aria-hidden="true" />
                        <span>{item.meta.hours}</span>
                      </span>
                    )}
                    {item.meta.address && (
                      <span className="inline-flex items-center gap-1.5 text-text-muted">
                        <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        <span>{item.meta.address}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Matched Product Categories & Article Categories/Formats */}
      {(universal.categories.length > 0 ||
        universal.articleCategories.length > 0) && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {universal.categories.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                {isEn
                  ? `Product categories (${universal.categories.length})`
                  : `Danh mục sản phẩm (${universal.categories.length})`}
              </p>
              <div className="flex flex-wrap gap-2">
                {universal.categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/categories/${cat.slug}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-elevated px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/50"
                  >
                    <FolderOpen
                      className="size-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>{cat.name}</span>
                    {typeof cat.productCount === 'number' &&
                      cat.productCount > 0 && (
                        <span className="font-mono text-xs text-text-muted tm-tabular">
                          {cat.productCount}
                        </span>
                      )}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {universal.articleCategories.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                {isEn
                  ? `News types & topics (${universal.articleCategories.length})`
                  : `Loại tin & Chuyên mục (${universal.articleCategories.length})`}
              </p>
              <div className="flex flex-wrap gap-2">
                {universal.articleCategories.map((topic) => (
                  <Link
                    key={topic.id}
                    href={topic.href}
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-elevated px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/50"
                  >
                    {topic.kind === 'format' ? (
                      <Layers
                        className="size-4 text-primary"
                        aria-hidden="true"
                      />
                    ) : (
                      <Newspaper
                        className="size-4 text-primary"
                        aria-hidden="true"
                      />
                    )}
                    <span>{topic.label}</span>
                    {topic.count > 0 && (
                      <span className="font-mono text-xs text-text-muted tm-tabular">
                        {topic.count}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Matched products with full filter controls */}
      <section className="space-y-4">
        <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
          {isEn
            ? `Products (${listing.total})`
            : `Sản phẩm (${listing.total})`}
        </p>
        {listing.items.length === 0 && query && hasOtherMatches ? (
          <div className="tm-bento-surface flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
            <p className="text-sm text-text-secondary">
              {isEn
                ? `No direct product matches for "${query}", but relevant pages, categories, or articles were found above/below.`
                : `Không có sản phẩm trực tiếp khớp "${query}", nhưng có các trang thông tin, danh mục hoặc bài viết phù hợp ở trên/dưới.`}
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href="/products">
                {isEn ? 'Browse all products' : 'Xem toàn bộ sản phẩm'}
              </Link>
            </Button>
          </div>
        ) : (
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
                actionLabel={
                  isEn ? 'View all products' : 'Xem toàn bộ sản phẩm'
                }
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
        )}
      </section>

      {/* Matched articles */}
      {query && universal.articles.length > 0 && (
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
