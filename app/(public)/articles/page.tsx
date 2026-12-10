import type { Metadata } from 'next';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { ArticleFormatSchema, type ArticleFormat } from '@/lib/api/schemas';
import { loadArticles, loadBootstrap } from '@/server/loaders/storefront';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { PageHeading } from '@/components/site/page-heading';
import { ArticlesDirectoryClient } from '@/components/content/articles-directory-client';

export const dynamic = 'force-dynamic';

type ArticlesSearchParams = Promise<{
  format?: string;
  category?: string;
  q?: string;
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
      title: dict.articles.title,
      description: dict.articles.subtitle,
      canonicalPath: '/articles',
      ogImage: '/tenants/default/pwa-512.png',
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
  const { data: articles } = await loadArticles({}, locale);

  const parsedFormat = sp.format
    ? ArticleFormatSchema.safeParse(sp.format)
    : null;
  const initialFormat: ArticleFormat | 'all' = parsedFormat?.success
    ? parsedFormat.data
    : 'all';
  const initialCategory = sp.category?.trim() || 'all';
  const initialQuery = sp.q?.trim() || '';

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
        articles={articles}
        initialFormat={initialFormat}
        initialCategory={initialCategory}
        initialQuery={initialQuery}
      />
    </SiteContainer>
  );
}
