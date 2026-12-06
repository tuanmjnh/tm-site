import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getServerEnv } from '@/lib/config/env';
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildPageMetadata,
} from '@/lib/seo/metadata';
import { formatDate } from '@/lib/i18n/formatters';
import { loadBootstrap, loadContentBySlug } from '@/server/loaders/storefront';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { JsonLd } from '@/components/site/json-ld';
import { ResponsiveImage } from '@/components/site/responsive-image';
import { RichContentRenderer } from '@/components/content/rich-content-renderer';
import { SectionRegistry } from '@/components/content/section-registry';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { appUrl } = getServerEnv();
  try {
    const [bootRes, contentRes] = await Promise.all([
      loadBootstrap(),
      loadContentBySlug(slug),
    ]);
    if (!contentRes.data) {
      return { title: 'Không tìm thấy nội dung', robots: { index: false } };
    }
    const page = contentRes.data;
    return buildPageMetadata({
      baseUrl: appUrl,
      brandName: bootRes.data.brand.name,
      title: page.seo?.title ?? page.title,
      description: page.seo?.description ?? page.excerpt,
      canonicalPath: page.canonicalPath,
      type: 'article',
      ogImage: page.cover?.url,
    });
  } catch {
    return { title: 'Nội dung' };
  }
}

export default async function ContentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { appUrl } = getServerEnv();

  const [bootRes, contentRes] = await Promise.all([
    loadBootstrap(),
    loadContentBySlug(slug),
  ]);

  const article = contentRes.data;
  if (!article) {
    notFound();
  }

  const published = formatDate(article.publishedAt);
  const breadcrumbs = [
    { label: 'Trang chủ', href: '/' },
    { label: article.category, href: '/products' },
    { label: article.title, href: article.canonicalPath },
  ];

  return (
    <SiteContainer className="py-10 sm:py-12">
      <JsonLd
        data={buildArticleJsonLd(appUrl, article, bootRes.data.brand.name)}
      />
      <JsonLd data={buildBreadcrumbJsonLd(appUrl, breadcrumbs)} />

      <article className="mx-auto max-w-3xl space-y-8">
        <div>
          <Breadcrumbs items={breadcrumbs} />

          <header className="space-y-4 border-b border-border pb-8">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
              <span>{article.category}</span>
              {published && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{published}</span>
                </>
              )}
              {article.readingTimeMinutes && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{article.readingTimeMinutes} phút đọc</span>
                </>
              )}
              {article.author && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{article.author}</span>
                </>
              )}
            </p>

            <h1 className="text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
              {article.title}
            </h1>

            <p className="text-base leading-relaxed text-text-secondary">
              {article.excerpt}
            </p>
          </header>
        </div>

        {article.cover && (
          <div className="tm-bento-surface rounded-xl p-3 sm:p-4">
            <ResponsiveImage
              media={article.cover}
              aspectClass="aspect-[16/9]"
              priority
              sizes="(max-width: 768px) 100vw, 768px"
            />
          </div>
        )}

        <RichContentRenderer html={article.bodyHtml} />

        {article.blocks.length > 0 && (
          <div className="pt-4">
            <SectionRegistry blocks={article.blocks} />
          </div>
        )}
      </article>
    </SiteContainer>
  );
}
