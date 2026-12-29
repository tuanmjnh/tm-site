import type { Metadata } from 'next';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { buildDynamicOgImageUrl } from '@/lib/seo/og-url';
import { ArticleFormatSchema, type ArticleFormat } from '@/lib/api/schemas';
import { loadArticlesPage, loadBootstrap } from '@/server/loaders/storefront';
import type { ArticleMongoSort } from '@/server/db/repositories/content-repository';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { PageHeading } from '@/components/site/page-heading';
import { ArticlesDirectoryClient } from '@/components/content/articles-directory-client';

export const dynamic = 'force-dynamic';

const ARTICLES_PAGE_LIMIT = 12;

type ArticlesSearchParams = Promise<{
  format?: string;
  category?: string;
  sort?: string;
  q?: string;
  page?: string;
}>;

export async function generateMetadata(): Promise<Metadata> {
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();
  const dict = getDictionary(locale);
  try {
    const { data: bootstrap } = await loadBootstrap(locale);
    return buildPageMetadata({
      baseUrl: appUrl,
      brandName: bootstrap.brand.name,
      titleTemplate: bootstrap.seo?.titleTemplate,
      title: dict.articles.title,
      description: dict.articles.subtitle || bootstrap.seo?.defaultDescription || dict.articles.title,
      canonicalPath: '/articles',
      ogImage:
        bootstrap.seo?.ogImage ||
        bootstrap.brand.ogImageUrl ||
        buildDynamicOgImageUrl(appUrl, { type: 'brand', locale }),
      ogImageWidth: 1200,
      ogImageHeight: 630,
    });
  } catch {
    return { title: dict.articles.title };
  }
}

export default async function ArticlesPage({
  searchParams,
}: {
  searchParams: ArticlesSearchParams;
}) {
  const [sp, locale] = await Promise.all([searchParams, getServerLocale()]);
  const dict = getDictionary(locale);

  const parsedFormat = sp.format
    ? ArticleFormatSchema.safeParse(sp.format)
    : null;
  const initialFormat: ArticleFormat | 'all' = parsedFormat?.success
    ? parsedFormat.data
    : 'all';
  const initialCategory = sp.category?.trim() || 'all';
  const initialSort: ArticleMongoSort =
    sp.sort === 'oldest' || sp.sort === 'title' ? sp.sort : 'newest';
  const initialQuery = sp.q?.trim().slice(0, 500) || '';
  const parsedPage = Number.parseInt(sp.page ?? '1', 10);
  const initialPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const { data: pageData } = await loadArticlesPage(
    {
      format: initialFormat,
      category: initialCategory,
      sort: initialSort,
      q: initialQuery || undefined,
      page: initialPage,
      limit: ARTICLES_PAGE_LIMIT,
      includeFacets: true,
    },
    locale
  );

  const directoryKey = [
    locale,
    initialFormat,
    initialCategory,
    initialSort,
    initialQuery,
    pageData.page,
  ].join('|');

  return (
    <SiteContainer className="py-8 sm:py-12 space-y-8">
      <div>
        <Breadcrumbs
          items={[
            { label: dict.common.home, href: '/' },
            { label: dict.common.articles, href: '/articles' },
          ]}
        />
        <PageHeading
          eyebrow={dict.common.articles}
          title={dict.articles.title}
          description={dict.articles.subtitle}
        />
      </div>

      <ArticlesDirectoryClient
        key={directoryKey}
        initialItems={pageData.items}
        initialPage={pageData.page}
        totalPages={pageData.totalPages}
        total={pageData.total}
        limit={pageData.limit}
        facets={pageData.facets}
        initialFormat={initialFormat}
        initialCategory={initialCategory}
        initialSort={initialSort}
        initialQuery={initialQuery}
      />
    </SiteContainer>
  );
}
