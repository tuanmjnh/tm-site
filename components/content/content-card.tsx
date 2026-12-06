'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import type { PublicContentSummaryDTO } from '@/lib/api/schemas';
import { formatDate } from '@/lib/i18n/formatters';
import { ResponsiveImage } from '@/components/site/responsive-image';
import {
  FormatIcon,
  getFormatLabel,
} from '@/components/content/multi-format-article-view';
import { useLocale } from '@/components/i18n/locale-provider';
import { SPRING_SNAPPY } from '@/components/motion/motion-primitives';

export function ContentCard({ article }: { article: PublicContentSummaryDTO }) {
  const { locale, dict } = useLocale();
  const published = formatDate(article.publishedAt, locale);

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={SPRING_SNAPPY}
      className="group tm-bento-surface flex h-full flex-col overflow-hidden transition-colors duration-150 hover:border-[var(--border-strong)]"
    >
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
            aspectClass="aspect-[16/10]"
            className="group-hover:[&_img]:scale-[1.03]"
          />
        </div>

        <div className="flex flex-1 flex-col justify-between gap-4 p-4 pt-4">
          <div className="space-y-2">
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-text-muted">
              <span className="inline-flex items-center gap-1 font-medium text-primary">
                <FormatIcon format={article.format} />
                <span>{getFormatLabel(article.format, dict)}</span>
              </span>
              <span aria-hidden="true">·</span>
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
                  <span>
                    {article.readingTimeMinutes} {dict.common.minuteRead}
                  </span>
                </>
              )}
            </p>

            <h3 className="text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
              {article.title}
            </h3>

            <p className="text-sm leading-relaxed text-text-secondary line-clamp-3">
              {article.excerpt}
            </p>
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground group-hover:text-primary">
            <span>{dict.common.learnMore}</span>
            <ArrowUpRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
          </span>
        </div>
      </Link>
    </motion.article>
  );
}
