import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { getDictionary } from '@/lib/i18n/dictionaries';
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildPageMetadata,
} from '@/lib/seo/metadata';
import { buildDynamicOgImageUrl } from '@/lib/seo/og-url';
import {
  loadArticles,
  loadBootstrap,
  loadContentBySlug,
  loadStaticPages,
} from '@/server/loaders/storefront';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { JsonLd } from '@/components/site/json-ld';
import { MultiFormatArticleView } from '@/components/content/multi-format-article-view';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();
  try {
    const [bootRes, contentRes] = await Promise.all([
      loadBootstrap(locale),
      loadContentBySlug(slug, locale),
    ]);
    if (!contentRes.data) {
      return { title: 'Not Found', robots: { index: false } };
    }
    const page = contentRes.data;
    const isCmsPage = page.contentKind === 'page';

    return buildPageMetadata({
      baseUrl: appUrl,
      brandName: bootRes.data.brand.name,
      titleTemplate: bootRes.data.seo?.titleTemplate,
      title: page.seo?.title ?? page.title,
      description:
        page.seo?.description ||
        page.excerpt ||
        bootRes.data.seo?.defaultDescription ||
        page.title,
      canonicalPath: page.canonicalPath,
      type: isCmsPage ? 'website' : 'article',
      ogImage: buildDynamicOgImageUrl(appUrl, {
        type: 'article',
        slug: page.slug,
        locale,
      }),
      ogImageWidth: 1200,
      ogImageHeight: 630,
      secondaryOgImage: page.cover?.url,
    });
  } catch {
    return { title: 'Journal' };
  }
}

export default async function ContentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();
  const dict = getDictionary(locale);

  const [bootRes, contentRes, allArticlesRes, staticPagesRes] =
    await Promise.all([
      loadBootstrap(locale),
      loadContentBySlug(slug, locale),
      loadArticles({}, locale),
      loadStaticPages(locale),
    ]);

  const article = contentRes.data;
  if (!article) {
    notFound();
  }

  const isCmsPage = article.contentKind === 'page';
  const related = allArticlesRes.data.filter((a) => a.slug !== article.slug);
  const siblingPages = staticPagesRes.data.filter(
    (pg) => pg.slug !== article.slug
  );

  const breadcrumbs = isCmsPage
    ? [
        { label: dict.common.home, href: '/' },
        { label: article.title, href: article.canonicalPath },
      ]
    : [
        { label: dict.common.home, href: '/' },
        { label: dict.common.articles, href: '/articles' },
        { label: article.title, href: article.canonicalPath },
      ];

  return (
    <SiteContainer className="py-8 sm:py-12">
      {!isCmsPage && (
        <JsonLd
          data={buildArticleJsonLd(appUrl, article, bootRes.data.brand.name)}
        />
      )}
      <JsonLd data={buildBreadcrumbJsonLd(appUrl, breadcrumbs)} />

      <div
        className={isCmsPage ? 'mx-auto max-w-5xl' : 'mx-auto max-w-4xl'}
      >
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <MultiFormatArticleView
        article={article}
        relatedArticles={related}
        siblingPages={siblingPages}
        contact={bootRes.data.contact}
        brandName={bootRes.data.brand.name}
      />
    </SiteContainer>
  );
}
