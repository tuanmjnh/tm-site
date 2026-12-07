'use client';

import * as React from 'react';
import { motion } from 'motion/react';
import { Search } from 'lucide-react';
import type {
  ArticleFormat,
  PublicContentSummaryDTO,
} from '@/lib/api/schemas';
import { Input } from '@/components/ui/input';
import { ContentCard } from '@/components/content/content-card';
import {
  FormatIcon,
  getFormatLabel,
} from '@/components/content/multi-format-article-view';
import { useLocale } from '@/components/i18n/locale-provider';
import {
  ARCHITECTURAL_EASE,
  SPRING_SNAPPY,
} from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

const FORMAT_OPTIONS: (ArticleFormat | 'all')[] = [
  'all',
  'standard',
  'gallery',
  'video',
  'audio',
  'guide',
  'quote',
  'link',
];

export function ArticlesDirectoryClient({
  articles,
}: {
  articles: PublicContentSummaryDTO[];
}) {
  const { dict } = useLocale();
  const [activeFormat, setActiveFormat] = React.useState<
    ArticleFormat | 'all'
  >('all');
  const [searchQuery, setSearchQuery] = React.useState('');

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((item) => {
      if (activeFormat !== 'all' && item.format !== activeFormat) return false;
      if (q) {
        const hay = `${item.title} ${item.excerpt} ${item.category} ${item.tags.join(
          ' '
        )}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [articles, activeFormat, searchQuery]);

  return (
    <div className="space-y-8">
      {/* Interactive format filter bar with sliding spring pill + inline search */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-subtle p-1">
          {FORMAT_OPTIONS.map((fmt) => {
            const active = activeFormat === fmt;
            const label =
              fmt === 'all'
                ? dict.articles.allFormats
                : getFormatLabel(fmt, dict);
            return (
              <button
                key={fmt}
                type="button"
                onClick={() => setActiveFormat(fmt)}
                className={cn(
                  'relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                  active
                    ? 'text-foreground'
                    : 'text-text-secondary hover:text-foreground'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="articles-format-active-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-md bg-elevated shadow-xs"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  {fmt !== 'all' && <FormatIcon format={fmt} />}
                  <span>{label}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={dict.search.placeholder}
            aria-label={dict.common.search}
            className="pl-9"
          />
        </div>
      </div>

      {/* Article grid with smooth layout transitions */}
      {filtered.length === 0 ? (
        <div className="tm-bento-surface p-10 text-center text-sm text-text-secondary">
          {dict.search.noResults} &ldquo;{searchQuery.trim() || activeFormat}
          &rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((article, idx) => (
            <motion.div
              key={article.id}
              layout
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.34,
                delay: idx * 0.04,
                ease: ARCHITECTURAL_EASE,
              }}
              className="h-full"
            >
              <ContentCard article={article} />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
