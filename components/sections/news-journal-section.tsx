'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { PublicContentSummaryDTO } from '@/lib/api/schemas';
import type { AppLocale } from '@/lib/i18n/dictionaries';
import { formatDate } from '@/lib/i18n/formatters';
import { formatArticleCategoryLabel } from '@/lib/storefront/display-labels';
import { SectionContainer } from '@/components/site/site-container';
import { SectionHeading } from '@/components/site/page-heading';
import { ResponsiveImage } from '@/components/site/responsive-image';
import { ShareMenu } from '@/components/site/share-menu';
import { ContentCard } from '@/components/content/content-card';
import {
  FormatIcon,
  getFormatLabel,
} from '@/components/content/article-format-meta';
import { useLocale } from '@/components/i18n/locale-provider';
import { Reveal } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

const ALL_CATEGORY = '__all__';

export function NewsJournalSection({
  articles,
  locale = 'vi',
}: {
  articles: PublicContentSummaryDTO[];
  locale?: AppLocale;
}) {
  const { dict } = useLocale();
  const isEn = locale === 'en';
  const [activeCategory, setActiveCategory] = React.useState<string>(ALL_CATEGORY);

  const categories = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of articles) {
      const cat = item.category?.trim();
      if (!cat) continue;
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 4)
      .map(([name]) => name);
  }, [articles]);

  if (!articles.length) return null;

  const effectiveCategory =
    activeCategory !== ALL_CATEGORY && categories.includes(activeCategory)
      ? activeCategory
      : ALL_CATEGORY;

  const filtered =
    effectiveCategory === ALL_CATEGORY
      ? articles
      : articles.filter((item) => item.category?.trim() === effectiveCategory);

  const showMagazineLayout =
    effectiveCategory === ALL_CATEGORY && filtered.length >= 2;
  const leadArticle = filtered[0];
  const sideArticles = filtered.slice(1, 5);
  const gridArticles = filtered.slice(0, 3);

  return (
    <SectionContainer
      id="news-journal"
      className="overflow-x-clip border-t border-border"
    >
      <Reveal>
        <SectionHeading
          eyebrow={isEn ? 'News & guides' : 'Tin tức & Cẩm nang'}
          title={
            isEn
              ? 'Latest articles & insights'
              : 'Bài viết mới & góc nhìn chuyên môn'
          }
          description={
            isEn
              ? 'Product guides, comparisons, industry updates, and practical case studies.'
              : 'Tổng hợp tin tức mới, hướng dẫn sử dụng, đánh giá sản phẩm và kinh nghiệm vận hành thực tế.'
          }
          actions={
            <Link
              href="/articles"
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-foreground transition-colors hover:text-primary"
            >
              <span>{isEn ? 'All articles' : 'Xem tất cả bài viết'}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          }
        />
      </Reveal>

      {categories.length >= 2 && (
        <div
          role="tablist"
          aria-label={
            isEn ? 'Filter articles by topic' : 'Lọc bài viết theo chuyên mục'
          }
          className="mb-8 flex flex-wrap items-center gap-2 overflow-x-auto pb-1"
        >
          <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-subtle p-1">
            <button
              type="button"
              role="tab"
              aria-selected={effectiveCategory === ALL_CATEGORY}
              onClick={() => setActiveCategory(ALL_CATEGORY)}
              className={cn(
                'cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                effectiveCategory === ALL_CATEGORY
                  ? 'bg-elevated text-foreground shadow-xs'
                  : 'text-text-secondary hover:text-foreground'
              )}
            >
              {isEn ? 'All' : 'Tất cả'}
            </button>
            {categories.map((cat) => {
              const active = effectiveCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    'cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'bg-elevated text-foreground shadow-xs'
                      : 'text-text-secondary hover:text-foreground'
                  )}
                >
                  {formatArticleCategoryLabel(cat, locale)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showMagazineLayout && leadArticle ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Featured lead story */}
          <article className="group tm-bento-surface flex flex-col overflow-hidden transition-colors duration-200 hover:border-primary/45 lg:col-span-7">
            <Link href={leadArticle.canonicalPath} className="block p-4 pb-0 sm:p-5 sm:pb-0">
              <ResponsiveImage
                media={
                  leadArticle.cover ?? {
                    alt: leadArticle.title,
                    placeholderKind: 'editorial',
                    accentTone: 'slate',
                  }
                }
                preset="detail"
                aspectClass="aspect-[16/10]"
                sizes="(max-width: 1024px) 100vw, 58vw"
              />
            </Link>

            <div className="flex flex-col gap-3 p-5 sm:p-6">
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-text-muted">
                <span className="inline-flex items-center gap-1 font-medium text-primary">
                  <FormatIcon format={leadArticle.format} />
                  <span>{getFormatLabel(leadArticle.format, dict)}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatArticleCategoryLabel(leadArticle.category, locale)}</span>
                {formatDate(leadArticle.publishedAt, locale) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{formatDate(leadArticle.publishedAt, locale)}</span>
                  </>
                )}
                {leadArticle.readingTimeMinutes && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tm-tabular">
                      {leadArticle.readingTimeMinutes} {dict.common.minuteRead}
                    </span>
                  </>
                )}
              </p>

              <Link href={leadArticle.canonicalPath} className="block space-y-2">
                <h3 className="text-balance text-xl font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-2xl">
                  {leadArticle.title}
                </h3>
                <p className="text-sm leading-relaxed text-text-secondary line-clamp-3 sm:text-[15px]">
                  {leadArticle.excerpt}
                </p>
              </Link>

              <div className="flex items-center justify-between gap-3 pt-2">
                <Link
                  href={leadArticle.canonicalPath}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground transition-colors hover:text-primary"
                >
                  <span>{isEn ? 'Read full article' : 'Đọc bài viết'}</span>
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
                <ShareMenu
                  variant="icon"
                  title={leadArticle.title}
                  description={leadArticle.excerpt}
                  path={leadArticle.canonicalPath}
                  imageUrl={leadArticle.cover?.url}
                  triggerClassName="shadow-none bg-elevated"
                />
              </div>
            </div>
          </article>

          {/* Compact vertical editorial list with hairline dividers */}
          <div className="divide-y divide-border border-y border-border lg:col-span-5">
            {sideArticles.map((article) => {
              const published = formatDate(article.publishedAt, locale);
              return (
                <article
                  key={article.id}
                  className="group flex items-start gap-4 py-4 first:pt-4 last:pb-4"
                >
                  <Link
                    href={article.canonicalPath}
                    className="block w-28 shrink-0 sm:w-32"
                  >
                    <ResponsiveImage
                      media={
                        article.cover ?? {
                          alt: article.title,
                          placeholderKind: 'editorial',
                          accentTone: 'slate',
                        }
                      }
                      preset="card"
                      aspectClass="aspect-[4/3]"
                      sizes="128px"
                    />
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-text-muted">
                      <span className="font-medium text-primary">
                        {formatArticleCategoryLabel(article.category, locale)}
                      </span>
                      {published && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{published}</span>
                        </>
                      )}
                    </p>

                    <Link
                      href={article.canonicalPath}
                      className="text-sm font-semibold leading-snug text-foreground line-clamp-2 transition-colors group-hover:text-primary"
                    >
                      {article.title}
                    </Link>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <Link
                        href={article.canonicalPath}
                        className="inline-flex items-center gap-1 text-xs font-medium text-text-secondary transition-colors hover:text-primary"
                      >
                        <span>{dict.common.learnMore}</span>
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      </Link>
                      <ShareMenu
                        variant="icon"
                        title={article.title}
                        description={article.excerpt}
                        path={article.canonicalPath}
                        imageUrl={article.cover?.url}
                        triggerClassName="size-7 shadow-none bg-transparent border-transparent hover:bg-subtle hover:border-border"
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          key={effectiveCategory}
          className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {gridArticles.map((article) => (
            <ContentCard key={article.id} article={article} />
          ))}
        </div>
      )}
    </SectionContainer>
  );
}
