'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { PublicContentSummaryDTO } from '@/lib/api/schemas';
import { formatDate } from '@/lib/i18n/formatters';
import { ResponsiveImage } from '@/components/site/responsive-image';
import {
  FormatIcon,
  getFormatLabel,
} from '@/components/content/article-format-meta';
import { useLocale } from '@/components/i18n/locale-provider';

export function ContentCard({
  article,
  layout = 'grid',
}: {
  article: PublicContentSummaryDTO;
  layout?: 'grid' | 'list';
}) {
  const { locale, dict } = useLocale();
  const isEn = locale === 'en';
  const published = formatDate(article.publishedAt, locale);

  const metaLine = (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-text-muted">
      <span className="inline-flex items-center gap-1 font-medium text-primary">
        <FormatIcon format={article.format} />
        <span>{getFormatLabel(article.format, dict)}</span>
      </span>
      <span aria-hidden="true">·</span>
      <span>{article.category}</span>
      {article.author && (
        <>
          <span aria-hidden="true">·</span>
          <span>{article.author}</span>
        </>
      )}
      {published && (
        <>
          <span aria-hidden="true">·</span>
          <span>{published}</span>
        </>
      )}
      {article.readingTimeMinutes && (
        <>
          <span aria-hidden="true">·</span>
          <span className="tm-tabular">
            {article.readingTimeMinutes} {dict.common.minuteRead}
          </span>
        </>
      )}
      {typeof article.wordCount === 'number' && article.wordCount > 0 && (
        <>
          <span aria-hidden="true">·</span>
          <span className="tm-tabular">
            ~{article.wordCount.toLocaleString(isEn ? 'en-US' : 'vi-VN')}{' '}
            {isEn ? 'words' : 'từ'}
          </span>
        </>
      )}
    </p>
  );

  if (layout === 'list') {
    return (
      <article className="group tm-bento-surface overflow-hidden transition-colors duration-200 hover:border-primary/45">
        <Link
          href={article.canonicalPath}
          className="flex flex-col sm:flex-row sm:items-stretch"
        >
          <div className="p-4 pb-0 sm:w-64 sm:shrink-0 sm:pb-4 sm:pr-0 md:w-72">
            <ResponsiveImage
              media={
                article.cover ?? {
                  alt: article.title,
                  placeholderKind: 'editorial',
                  accentTone: 'slate',
                }
              }
              preset="card"
              aspectClass="aspect-[16/10]"
              sizes="(max-width: 640px) 100vw, 288px"
              className=""
            />
          </div>

          <div className="flex flex-1 flex-col justify-between gap-3 p-4 sm:p-5">
            <div className="space-y-2">
              {metaLine}

              <h3 className="text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-primary sm:text-lg">
                {article.title}
              </h3>

              <p className="text-sm leading-relaxed text-text-secondary line-clamp-2">
                {article.excerpt}
              </p>

              {article.tags.length > 0 && (
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-text-muted">
                  {article.tags.slice(0, 4).map((tag, idx) => (
                    <span key={tag} className="font-mono text-text-secondary">
                      {idx > 0 ? `/ ${tag}` : tag}
                    </span>
                  ))}
                </p>
              )}
            </div>

            <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground transition-colors duration-200 group-hover:text-primary">
              <span>{dict.common.learnMore}</span>
              <ArrowUpRight
                className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </span>
          </div>
        </Link>
      </article>
    );
  }

  return (
    <article className="group tm-bento-surface flex h-full flex-col overflow-hidden transition-colors duration-200 hover:border-primary/45">
      <Link href={article.canonicalPath} className="flex h-full flex-col">
        <div className="p-4 pb-0">
          <ResponsiveImage
            media={
              article.cover ?? {
                alt: article.title,
                placeholderKind: 'editorial',
                accentTone: 'slate',
              }
            }
            preset="card"
            aspectClass="aspect-[16/10]"
            className=""
          />
        </div>

        <div className="flex flex-1 flex-col justify-between gap-4 p-4 pt-4">
          <div className="space-y-2">
            {metaLine}

            <h3 className="text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
              {article.title}
            </h3>

            <p className="text-sm leading-relaxed text-text-secondary line-clamp-3">
              {article.excerpt}
            </p>
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground transition-colors duration-200 group-hover:text-primary">
            <span>{dict.common.learnMore}</span>
            <ArrowUpRight
              className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </Link>
    </article>
  );
}
