'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownWideNarrow,
  Check,
  ChevronDown,
  LayoutGrid,
  LayoutList,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  ArticleFormat,
  PublicContentSummaryDTO,
} from '@/lib/api/schemas';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { ContentCard } from '@/components/content/content-card';
import {
  FormatIcon,
  getFormatLabel,
} from '@/components/content/multi-format-article-view';
import { useLocale } from '@/components/i18n/locale-provider';
import { ARCHITECTURAL_EASE } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

type ArticleSortOption = 'newest' | 'quickest' | 'title';
type ArticleViewMode = 'grid' | 'list';

const VIEW_STORAGE_KEY = 'tm_articles_view_mode';
const VIEW_CHANGE_EVENT = 'tm:articles-view-change';

function readStoredArticleViewMode(): ArticleViewMode {
  if (typeof window === 'undefined') return 'grid';
  try {
    const saved = window.localStorage.getItem(VIEW_STORAGE_KEY);
    if (saved === 'grid' || saved === 'list') return saved;
  } catch {
    // Ignore storage read errors
  }
  return 'grid';
}

function subscribeArticleViewMode(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener(VIEW_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(VIEW_CHANGE_EVENT, callback);
  };
}

const ALL_FORMATS: ArticleFormat[] = [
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
  initialFormat = 'all',
  initialCategory = 'all',
  initialQuery = '',
}: {
  articles: PublicContentSummaryDTO[];
  initialFormat?: ArticleFormat | 'all';
  initialCategory?: string;
  initialQuery?: string;
}) {
  const { locale, dict } = useLocale();
  const isEn = locale === 'en';

  const [popoverOpen, setPopoverOpen] = React.useState(false);
  const popoverRef = React.useRef<HTMLDivElement | null>(null);
  const [activeFormat, setActiveFormat] = React.useState<
    ArticleFormat | 'all'
  >(initialFormat);
  const [activeCategory, setActiveCategory] =
    React.useState<string>(initialCategory);
  const [sortBy, setSortBy] = React.useState<ArticleSortOption>('newest');
  const [searchQuery, setSearchQuery] = React.useState(initialQuery);
  const viewMode = React.useSyncExternalStore(
    subscribeArticleViewMode,
    readStoredArticleViewMode,
    () => 'grid' as ArticleViewMode
  );

  const setViewMode = React.useCallback((mode: ArticleViewMode) => {
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, mode);
      window.dispatchEvent(new Event(VIEW_CHANGE_EVENT));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  React.useEffect(() => {
    if (!popoverOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setPopoverOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setPopoverOpen(false);
      }
    }

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [popoverOpen]);

  // Live article counts per format
  const formatCounts = React.useMemo(() => {
    const counts: Record<ArticleFormat | 'all', number> = {
      all: articles.length,
      standard: 0,
      gallery: 0,
      video: 0,
      audio: 0,
      guide: 0,
      quote: 0,
      link: 0,
    };
    for (const item of articles) {
      counts[item.format] = (counts[item.format] ?? 0) + 1;
    }
    return counts;
  }, [articles]);

  // Distinct categories present in the loaded articles
  const categories = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const item of articles) {
      const cat = item.category?.trim();
      if (!cat) continue;
      map.set(cat, (map.get(cat) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [articles]);

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = articles.filter((item) => {
      if (activeFormat !== 'all' && item.format !== activeFormat) return false;
      if (activeCategory !== 'all' && item.category !== activeCategory) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.excerpt} ${item.category} ${item.author ?? ''} ${item.tags.join(
          ' '
        )}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'quickest') {
      return [...list].sort(
        (a, b) =>
          (a.readingTimeMinutes ?? 999) - (b.readingTimeMinutes ?? 999)
      );
    }
    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return [...list].sort((a, b) => {
      const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
      const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
      return tb - ta;
    });
  }, [articles, activeFormat, activeCategory, sortBy, searchQuery]);

  const activePopoverFilterCount =
    (activeFormat !== 'all' ? 1 : 0) +
    (activeCategory !== 'all' ? 1 : 0) +
    (sortBy !== 'newest' ? 1 : 0);

  const hasAnyFilter =
    activePopoverFilterCount > 0 || searchQuery.trim().length > 0;

  const activeFormatLabel =
    activeFormat === 'all'
      ? dict.articles.allFormats
      : getFormatLabel(activeFormat, dict);

  const sortOptions: { id: ArticleSortOption; label: string }[] = [
    { id: 'newest', label: isEn ? 'Newest' : 'Mới nhất' },
    { id: 'quickest', label: isEn ? 'Quick read' : 'Đọc nhanh' },
    { id: 'title', label: 'A–Z' },
  ];

  function resetAllFilters() {
    setActiveFormat('all');
    setActiveCategory('all');
    setSortBy('newest');
    setSearchQuery('');
  }

  function resetPopoverFilters() {
    setActiveFormat('all');
    setActiveCategory('all');
    setSortBy('newest');
  }

  return (
    <div className="space-y-6">
      {/* Single-row Search + Filter Popover + View Mode bar */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Flexible Search Input */}
          <div className="relative flex-1 min-w-0">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isEn
                  ? 'Search articles, authors, topics, tags...'
                  : 'Tìm bài viết, tác giả, chủ đề, thẻ...'
              }
              aria-label={dict.common.search}
              className="h-10 rounded-xl border-border bg-elevated pl-10 pr-20 text-sm transition-colors duration-200 hover:border-primary/40 focus-visible:border-primary/60"
            />

            {/* Right inline clear button + live result count */}
            <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={isEn ? 'Clear search' : 'Xóa từ khóa'}
                  className="inline-flex size-6 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-subtle hover:text-foreground cursor-pointer"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
              <span className="hidden sm:inline-flex items-center rounded-md bg-subtle px-2 py-0.5 text-[11px] font-medium text-text-muted tm-tabular">
                {filtered.length}/{articles.length}
              </span>
            </div>
          </div>

          {/* Filter Popover (Format + Category + Sort) */}
          <div ref={popoverRef} className="relative shrink-0">
            <button
              type="button"
              aria-label={isEn ? 'Filter articles' : 'Bộ lọc bài viết'}
              aria-expanded={popoverOpen}
              aria-haspopup="dialog"
              onClick={() => setPopoverOpen((prev) => !prev)}
              className={cn(
                'inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3 sm:px-3.5 text-sm font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                activePopoverFilterCount > 0 || popoverOpen
                  ? 'border-primary/50 bg-subtle/80 text-foreground'
                  : 'border-border bg-elevated text-text-secondary hover:border-primary/45 hover:text-foreground'
              )}
            >
              {activeFormat !== 'all' ? (
                <span className="text-primary">
                  <FormatIcon format={activeFormat} />
                </span>
              ) : (
                <SlidersHorizontal
                  className="size-4 text-text-muted"
                  aria-hidden="true"
                />
              )}

              <span className="hidden sm:inline max-w-[160px] truncate">
                {activeFormat !== 'all'
                  ? activeFormatLabel
                  : isEn
                    ? 'Filter'
                    : 'Bộ lọc'}
              </span>
              <span className="sm:hidden">
                {isEn ? 'Filter' : 'Lọc'}
              </span>

              {activePopoverFilterCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 font-mono text-[11px] font-semibold text-primary-foreground tm-tabular">
                  {activePopoverFilterCount}
                </span>
              )}

              <ChevronDown
                className={cn(
                  'size-3.5 text-text-muted transition-transform duration-150',
                  popoverOpen && 'rotate-180'
                )}
                aria-hidden="true"
              />
            </button>

            <AnimatePresence>
              {popoverOpen && (
                <motion.div
                  role="dialog"
                  aria-label={
                    isEn ? 'Filter & sort articles' : 'Lọc & sắp xếp bài viết'
                  }
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute right-0 top-full z-50 mt-2 w-[min(360px,calc(100vw-2rem))] origin-top-right overflow-hidden rounded-xl border border-border bg-[var(--surface-popover)] text-foreground shadow-lg"
                >
                  <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <span className="text-xs font-semibold text-foreground">
                      {isEn ? 'Filter & sort articles' : 'Lọc & sắp xếp bài viết'}
                    </span>
                    {activePopoverFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={resetPopoverFilters}
                        className="inline-flex items-center gap-1 text-xs font-medium text-text-muted transition-colors hover:text-foreground cursor-pointer"
                      >
                        <RotateCcw className="size-3" aria-hidden="true" />
                        <span>{isEn ? 'Reset' : 'Đặt lại'}</span>
                      </button>
                    )}
                  </div>

                  <div className="max-h-[min(68vh,460px)] overflow-y-auto p-3 space-y-4">
                    {/* Section 1: Article format list */}
                    <div className="space-y-1.5">
                      <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                        {isEn ? 'Format' : 'Định dạng'}
                      </p>
                      <div className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => setActiveFormat('all')}
                          className={cn(
                            'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer',
                            activeFormat === 'all'
                              ? 'bg-subtle font-medium text-foreground'
                              : 'text-text-secondary hover:bg-subtle/70 hover:text-foreground'
                          )}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <LayoutGrid
                              className="size-3.5 shrink-0 text-text-muted"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {dict.articles.allFormats}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] text-text-muted tm-tabular">
                              {formatCounts.all}
                            </span>
                            {activeFormat === 'all' && (
                              <Check
                                className="size-3.5 text-primary"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                        </button>

                        {ALL_FORMATS.map((fmt) => {
                          const active = activeFormat === fmt;
                          const count = formatCounts[fmt];
                          return (
                            <button
                              key={fmt}
                              type="button"
                              onClick={() => setActiveFormat(fmt)}
                              className={cn(
                                'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer',
                                active
                                  ? 'bg-subtle font-medium text-foreground'
                                  : 'text-text-secondary hover:bg-subtle/70 hover:text-foreground',
                                count === 0 && !active && 'opacity-50'
                              )}
                            >
                              <span className="inline-flex items-center gap-2 min-w-0">
                                <span
                                  className={cn(
                                    'shrink-0',
                                    active ? 'text-primary' : 'text-text-muted'
                                  )}
                                >
                                  <FormatIcon format={fmt} />
                                </span>
                                <span className="truncate">
                                  {getFormatLabel(fmt, dict)}
                                </span>
                              </span>
                              <span className="inline-flex items-center gap-1.5 shrink-0">
                                <span className="text-[11px] text-text-muted tm-tabular">
                                  {count}
                                </span>
                                {active && (
                                  <Check
                                    className="size-3.5 text-primary"
                                    aria-hidden="true"
                                  />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Section 2: Categories */}
                    {categories.length > 1 && (
                      <>
                        <Separator />
                        <div className="space-y-2">
                          <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                            {isEn ? 'Category' : 'Chuyên mục'}
                          </p>
                          <div className="flex flex-wrap gap-1.5 px-1">
                            <button
                              type="button"
                              onClick={() => setActiveCategory('all')}
                              className={cn(
                                'inline-flex h-7 items-center rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer',
                                activeCategory === 'all'
                                  ? 'border-primary/50 bg-subtle text-foreground'
                                  : 'border-border bg-transparent text-text-secondary hover:border-primary/40 hover:text-foreground'
                              )}
                            >
                              {isEn ? 'All' : 'Tất cả'}
                            </button>
                            {categories.map((cat) => {
                              const active = activeCategory === cat.name;
                              return (
                                <button
                                  key={cat.name}
                                  type="button"
                                  onClick={() => setActiveCategory(cat.name)}
                                  className={cn(
                                    'inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer',
                                    active
                                      ? 'border-primary/50 bg-subtle text-foreground'
                                      : 'border-border bg-transparent text-text-secondary hover:border-primary/40 hover:text-foreground'
                                  )}
                                >
                                  <span className="truncate max-w-[140px]">
                                    {cat.name}
                                  </span>
                                  <span className="text-[11px] text-text-muted tm-tabular">
                                    {cat.count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}

                    {/* Section 3: Sort */}
                    <Separator />
                    <div className="space-y-2">
                      <p className="inline-flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                        <ArrowDownWideNarrow
                          className="size-3"
                          aria-hidden="true"
                        />
                        <span>{isEn ? 'Sort by' : 'Sắp xếp'}</span>
                      </p>
                      <div className="grid grid-cols-3 gap-1 rounded-lg bg-subtle/70 p-1">
                        {sortOptions.map((opt) => {
                          const active = sortBy === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setSortBy(opt.id)}
                              className={cn(
                                'h-7 rounded-md px-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                                active
                                  ? 'bg-elevated text-foreground shadow-xs'
                                  : 'text-text-secondary hover:text-foreground'
                              )}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-border bg-subtle/40 px-4 py-2.5">
                    <span className="text-xs text-text-muted tm-tabular">
                      {isEn
                        ? `${filtered.length} of ${articles.length} articles`
                        : `${filtered.length} / ${articles.length} bài viết`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPopoverOpen(false)}
                      className="inline-flex h-7 items-center rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 cursor-pointer"
                    >
                      {isEn ? 'Done' : 'Xong'}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Grid / Editorial List View Switcher */}
          <div
            role="group"
            aria-label={isEn ? 'Article layout view' : 'Chế độ hiển thị bài viết'}
            className="inline-flex h-10 shrink-0 items-center gap-0.5 rounded-xl border border-border bg-elevated p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title={isEn ? 'Grid view' : 'Chế độ lưới'}
              aria-label={isEn ? 'Grid view' : 'Chế độ lưới'}
              aria-pressed={viewMode === 'grid'}
              className={cn(
                'inline-flex size-8 items-center justify-center rounded-lg transition-colors cursor-pointer',
                viewMode === 'grid'
                  ? 'bg-surface text-primary shadow-xs border border-border'
                  : 'text-text-muted hover:text-foreground'
              )}
            >
              <LayoutGrid className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title={isEn ? 'Editorial list view' : 'Chế độ danh sách'}
              aria-label={isEn ? 'Editorial list view' : 'Chế độ danh sách'}
              aria-pressed={viewMode === 'list'}
              className={cn(
                'inline-flex size-8 items-center justify-center rounded-lg transition-colors cursor-pointer',
                viewMode === 'list'
                  ? 'bg-surface text-primary shadow-xs border border-border'
                  : 'text-text-muted hover:text-foreground'
              )}
            >
              <LayoutList className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Active filter summary chips */}
        {activePopoverFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {activeFormat !== 'all' && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle/70 px-2.5 py-1 text-foreground">
                <span className="text-primary">
                  <FormatIcon format={activeFormat} />
                </span>
                <span>{activeFormatLabel}</span>
                <button
                  type="button"
                  onClick={() => setActiveFormat('all')}
                  aria-label={isEn ? 'Remove format filter' : 'Bỏ lọc định dạng'}
                  className="ml-0.5 rounded text-text-muted hover:text-foreground cursor-pointer"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            )}

            {activeCategory !== 'all' && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle/70 px-2.5 py-1 text-foreground">
                <span>{activeCategory}</span>
                <button
                  type="button"
                  onClick={() => setActiveCategory('all')}
                  aria-label={
                    isEn ? 'Remove category filter' : 'Bỏ lọc chuyên mục'
                  }
                  className="ml-0.5 rounded text-text-muted hover:text-foreground cursor-pointer"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            )}

            {sortBy !== 'newest' && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle/70 px-2.5 py-1 text-foreground">
                <span>
                  {sortOptions.find((o) => o.id === sortBy)?.label}
                </span>
                <button
                  type="button"
                  onClick={() => setSortBy('newest')}
                  aria-label={isEn ? 'Reset sort' : 'Bỏ sắp xếp'}
                  className="ml-0.5 rounded text-text-muted hover:text-foreground cursor-pointer"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={resetPopoverFilters}
              className="text-xs font-medium text-text-muted transition-colors hover:text-foreground cursor-pointer px-1"
            >
              {isEn ? 'Clear all' : 'Xóa tất cả'}
            </button>
          </div>
        )}
      </div>

      {/* Article grid or editorial list */}
      {filtered.length === 0 ? (
        <div className="tm-bento-surface p-10 text-center space-y-3">
          <p className="text-sm text-text-secondary">
            {dict.search.noResults} &ldquo;{searchQuery.trim() || activeFormatLabel}
            &rdquo;.
          </p>
          {hasAnyFilter && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-subtle/60 px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/45 cursor-pointer"
            >
              <span>{isEn ? 'Reset filters' : 'Đặt lại bộ lọc'}</span>
            </button>
          )}
        </div>
      ) : (
        <div
          className={cn(
            viewMode === 'list'
              ? 'flex flex-col gap-4'
              : 'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3'
          )}
        >
          {filtered.map((article, idx) => (
            <motion.div
              key={article.id}
              layout
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.34,
                delay: idx * 0.03,
                ease: ARCHITECTURAL_EASE,
              }}
              className="h-full"
            >
              <ContentCard article={article} layout={viewMode} />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
