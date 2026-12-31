'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownWideNarrow,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  FolderOpen,
  LayoutGrid,
  LayoutList,
  Loader2,
  RefreshCw,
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
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ContentCard } from '@/components/content/content-card';
import {
  FormatIcon,
  getFormatLabel,
} from '@/components/content/article-format-meta';
import { useLocale } from '@/components/i18n/locale-provider';
import {
  ARCHITECTURAL_EASE,
  SPRING_SNAPPY,
} from '@/components/motion/motion-primitives';
import {
  matchesVietnameseSearch,
  scoreVietnameseSearchMatch,
} from '@/lib/search/vietnamese';
import {
  HighlightedText,
  useDebouncedValue,
} from '@/components/search/search-autocomplete';
import { formatArticleCategoryLabel } from '@/lib/storefront/display-labels';
import { cn } from '@/lib/utils';

export type ArticleSortOption = 'newest' | 'oldest' | 'title';
type ArticleViewMode = 'grid' | 'list';

export interface ArticleFacetsProp {
  total: number;
  formats: Record<string, number>;
  categories: Array<{ name: string; count: number }>;
}

interface ArticlePageApiPayload {
  items: PublicContentSummaryDTO[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const VIEW_STORAGE_KEY = 'tm_articles_view_mode';
const VIEW_CHANGE_EVENT = 'tm:articles-view-change';

let memoryArticleViewMode: ArticleViewMode | null = null;

function readStoredArticleViewMode(): ArticleViewMode {
  if (memoryArticleViewMode) return memoryArticleViewMode;
  if (typeof window === 'undefined') return 'grid';
  try {
    const saved = window.localStorage.getItem(VIEW_STORAGE_KEY);
    if (saved === 'grid' || saved === 'list') {
      memoryArticleViewMode = saved;
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'grid';
}

function subscribeArticleViewMode(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === VIEW_STORAGE_KEY) {
      memoryArticleViewMode = null;
      callback();
    }
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(VIEW_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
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

function mergeUniqueArticles(
  existing: PublicContentSummaryDTO[],
  incoming: PublicContentSummaryDTO[]
): PublicContentSummaryDTO[] {
  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

function buildArticlesApiUrl(params: {
  format: ArticleFormat | 'all';
  category: string;
  sort: ArticleSortOption;
  q: string;
  page: number;
  limit: number;
  locale: string;
}): string {
  const qs = new URLSearchParams();
  if (params.format !== 'all') qs.set('format', params.format);
  if (params.category !== 'all') qs.set('category', params.category);
  if (params.sort !== 'newest') qs.set('sort', params.sort);
  if (params.q.trim()) qs.set('q', params.q.trim());
  qs.set('page', String(params.page));
  qs.set('limit', String(params.limit));
  qs.set('locale', params.locale);
  return `/api/v1/public/content?${qs.toString()}`;
}

export function ArticlesDirectoryClient({
  initialItems,
  initialPage,
  totalPages,
  total,
  limit = 12,
  facets,
  initialFormat = 'all',
  initialCategory = 'all',
  initialSort = 'newest',
  initialQuery = '',
}: {
  initialItems: PublicContentSummaryDTO[];
  initialPage: number;
  totalPages: number;
  total: number;
  limit?: number;
  facets: ArticleFacetsProp;
  initialFormat?: ArticleFormat | 'all';
  initialCategory?: string;
  initialSort?: ArticleSortOption;
  initialQuery?: string;
}) {
  const { locale, dict } = useLocale();
  const isEn = locale === 'en';
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isNavigating, startTransition] = React.useTransition();

  // Loaded pages state (server-paginated infinite scroll)
  const [items, setItems] = React.useState<PublicContentSummaryDTO[]>(initialItems);
  const [loadedPage, setLoadedPage] = React.useState(initialPage);
  const [knownTotalPages, setKnownTotalPages] = React.useState(totalPages);
  const [knownTotal, setKnownTotal] = React.useState(total);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const sentinelRef = React.useRef<HTMLDivElement | null>(null);
  const loadingRef = React.useRef(false);
  const abortRef = React.useRef<AbortController | null>(null);

  // Filter popover state
  const [popoverOpen, setPopoverOpen] = React.useState(false);
  const popoverRef = React.useRef<HTMLDivElement | null>(null);

  // Search autocomplete state (typing ONLY queries autocomplete API after 300ms debounce)
  const [searchQuery, setSearchQuery] = React.useState(initialQuery);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchActiveIndex, setSearchActiveIndex] = React.useState(-1);
  const [autocompleteCache, setAutocompleteCache] = React.useState<
    Record<string, PublicContentSummaryDTO[]>
  >({});
  const [lastAutocomplete, setLastAutocomplete] = React.useState<
    PublicContentSummaryDTO[]
  >([]);
  const [failedAutocompleteKey, setFailedAutocompleteKey] = React.useState('');
  const searchBoxRef = React.useRef<HTMLDivElement | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const searchListboxId = React.useId();

  const trimmedInput = searchQuery.trim();
  const debouncedQuery = useDebouncedValue(trimmedInput, 300);

  const viewMode = React.useSyncExternalStore(
    subscribeArticleViewMode,
    readStoredArticleViewMode,
    () => 'grid' as ArticleViewMode
  );

  const setViewMode = React.useCallback((mode: ArticleViewMode) => {
    memoryArticleViewMode = mode;
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, mode);
    } catch {
      // Ignore storage write errors in restricted iframes
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(VIEW_CHANGE_EVENT));
    }
  }, []);

  // Cleanup any in-flight pagination fetch on unmount
  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Close filter popover on outside click / Escape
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

  // Close autocomplete on outside click
  React.useEffect(() => {
    if (!searchOpen) return;
    function handleOutside(event: MouseEvent) {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
        setSearchActiveIndex(-1);
      }
    }
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [searchOpen]);

  // Fetch debounced autocomplete suggestions directly from MongoDB (searches ALL articles, not just loaded page)
  const debouncedCacheKey = debouncedQuery
    ? `${locale}:${debouncedQuery.toLowerCase()}`
    : '';
  const hasCachedAutocomplete = Boolean(
    debouncedCacheKey && autocompleteCache[debouncedCacheKey]
  );

  React.useEffect(() => {
    if (
      !searchOpen ||
      !debouncedQuery ||
      !debouncedCacheKey ||
      hasCachedAutocomplete
    ) {
      return;
    }

    const controller = new AbortController();
    const url = buildArticlesApiUrl({
      format: 'all',
      category: 'all',
      sort: 'newest',
      q: debouncedQuery,
      page: 1,
      limit: 6,
      locale,
    });

    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: ArticlePageApiPayload | null) => {
        if (controller.signal.aborted) return;
        if (!json) {
          setFailedAutocompleteKey(debouncedCacheKey);
          return;
        }
        const incoming = Array.isArray(json.items) ? json.items.slice(0, 6) : [];
        const ranked = [...incoming].sort((a, b) => {
          const score = (item: PublicContentSummaryDTO) =>
            scoreVietnameseSearchMatch(
              `${item.title} ${item.excerpt} ${item.category} ${item.author ?? ''} ${item.tags.join(' ')}`,
              debouncedQuery
            );
          return score(b) - score(a);
        });
        setAutocompleteCache((prev) => {
          const next: Record<string, PublicContentSummaryDTO[]> = {
            ...prev,
            [debouncedCacheKey]: ranked,
          };
          const keys = Object.keys(next);
          if (keys.length > 40) {
            delete next[keys[0]];
          }
          return next;
        });
        setLastAutocomplete(ranked);
        setFailedAutocompleteKey('');
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFailedAutocompleteKey(debouncedCacheKey);
        }
      });

    return () => controller.abort();
  }, [
    searchOpen,
    debouncedQuery,
    debouncedCacheKey,
    hasCachedAutocomplete,
    locale,
  ]);

  const currentCacheKey = trimmedInput
    ? `${locale}:${trimmedInput.toLowerCase()}`
    : '';
  const autocompleteArticles = currentCacheKey
    ? autocompleteCache[currentCacheKey] ?? lastAutocomplete
    : [];
  const isAutocompleteStale =
    Boolean(currentCacheKey) && !autocompleteCache[currentCacheKey];
  const isAutocompleteLoading =
    searchOpen &&
    Boolean(debouncedCacheKey) &&
    !hasCachedAutocomplete &&
    failedAutocompleteKey !== debouncedCacheKey;

  const matchedCategories = React.useMemo(
    () =>
      trimmedInput
        ? facets.categories
            .filter((cat) =>
              matchesVietnameseSearch(
                `${cat.name} ${formatArticleCategoryLabel(cat.name, locale)}`,
                trimmedInput
              )
            )
            .slice(0, 3)
        : [],
    [trimmedInput, facets.categories, locale]
  );

  const matchedFormats = React.useMemo(
    () =>
      trimmedInput
        ? ALL_FORMATS.filter((fmt) => {
            if ((facets.formats[fmt] ?? 0) === 0) return false;
            const label = getFormatLabel(fmt, dict);
            return matchesVietnameseSearch(`${label} ${fmt}`, trimmedInput);
          }).slice(0, 3)
        : [],
    [trimmedInput, facets.formats, dict]
  );

  // URL navigation helpers (explicit submit / filter changes trigger server query)
  function navigateWithParams(updates: {
    format?: ArticleFormat | 'all';
    category?: string;
    sort?: ArticleSortOption;
    q?: string;
  }) {
    const next = new URLSearchParams(searchParams.toString());
    next.delete('page');

    const nextFormat = updates.format ?? initialFormat;
    const nextCategory = updates.category ?? initialCategory;
    const nextSort = updates.sort ?? initialSort;
    const nextQ = updates.q !== undefined ? updates.q.trim() : initialQuery;

    if (nextFormat === 'all') next.delete('format');
    else next.set('format', nextFormat);

    if (nextCategory === 'all') next.delete('category');
    else next.set('category', nextCategory);

    if (nextSort === 'newest') next.delete('sort');
    else next.set('sort', nextSort);

    if (!nextQ) next.delete('q');
    else next.set('q', nextQ);

    const qs = next.toString();
    startTransition(() => {
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  function handleSubmitSearch(raw: string) {
    const clean = raw.trim();
    setSearchOpen(false);
    setSearchActiveIndex(-1);
    if (clean === initialQuery.trim()) return;
    navigateWithParams({ q: clean });
  }

  function handleClearSearch() {
    setSearchQuery('');
    setLastAutocomplete([]);
    setFailedAutocompleteKey('');
    setSearchActiveIndex(-1);
    setSearchOpen(false);
    if (initialQuery) {
      navigateWithParams({ q: '' });
    }
    searchInputRef.current?.focus();
  }

  function resetAllFilters() {
    setSearchQuery('');
    setSearchOpen(false);
    setPopoverOpen(false);
    startTransition(() => {
      router.push(pathname, { scroll: false });
    });
  }

  function resetPopoverFilters() {
    navigateWithParams({ format: 'all', category: 'all', sort: 'newest' });
  }

  // Server-paginated infinite scroll (fetches strictly `limit` items per page, max 24)
  const hasMore = loadedPage < knownTotalPages;
  const remaining = Math.max(0, knownTotal - items.length);
  const progressPct =
    knownTotal > 0
      ? Math.min(100, Math.round((items.length / knownTotal) * 100))
      : 100;

  const loadNextPage = React.useCallback(async () => {
    if (loadingRef.current || loadedPage >= knownTotalPages) return;
    loadingRef.current = true;
    setLoadingMore(true);
    setLoadError(null);

    const nextPage = loadedPage + 1;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const url = buildArticlesApiUrl({
        format: initialFormat,
        category: initialCategory,
        sort: initialSort,
        q: initialQuery,
        page: nextPage,
        limit,
        locale,
      });
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as ArticlePageApiPayload;
      if (controller.signal.aborted) return;

      const incoming = Array.isArray(data.items) ? data.items : [];
      setItems((prev) => mergeUniqueArticles(prev, incoming));
      setLoadedPage(nextPage);
      if (typeof data.totalPages === 'number') {
        setKnownTotalPages(data.totalPages);
      }
      if (typeof data.total === 'number') {
        setKnownTotal(data.total);
      }
    } catch {
      if (controller.signal.aborted) return;
      setLoadError(
        isEn
          ? 'Could not load more articles. Please try again.'
          : 'Không thể tải thêm bài viết. Vui lòng thử lại.'
      );
    } finally {
      if (!controller.signal.aborted) {
        loadingRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [
    loadedPage,
    knownTotalPages,
    initialFormat,
    initialCategory,
    initialSort,
    initialQuery,
    limit,
    locale,
    isEn,
  ]);

  React.useEffect(() => {
    if (!hasMore || loadError) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadNextPage();
        }
      },
      { rootMargin: '280px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadError, loadNextPage]);

  function buildPageHref(targetPage: number) {
    const next = new URLSearchParams(searchParams.toString());
    if (targetPage <= 1) next.delete('page');
    else next.set('page', String(targetPage));
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }

  const activePopoverFilterCount =
    (initialFormat !== 'all' ? 1 : 0) +
    (initialCategory !== 'all' ? 1 : 0) +
    (initialSort !== 'newest' ? 1 : 0);

  const hasAnyFilter =
    activePopoverFilterCount > 0 || initialQuery.trim().length > 0;

  const activeFormatLabel =
    initialFormat === 'all'
      ? dict.articles.allFormats
      : getFormatLabel(initialFormat, dict);

  const sortOptions: { id: ArticleSortOption; label: string }[] = [
    { id: 'newest', label: isEn ? 'Newest' : 'Mới nhất' },
    { id: 'oldest', label: isEn ? 'Oldest' : 'Cũ nhất' },
    { id: 'title', label: 'A–Z' },
  ];

  // Deterministic option index offsets for keyboard navigation (no render mutation)
  const catOffset = 0;
  const fmtOffset = catOffset + matchedCategories.length;
  const artOffset = fmtOffset + matchedFormats.length;
  const submitIndex = artOffset + autocompleteArticles.length;
  const totalOptionCount = trimmedInput ? submitIndex + 1 : 0;

  const hasAutocompleteMatches =
    matchedCategories.length > 0 ||
    matchedFormats.length > 0 ||
    autocompleteArticles.length > 0;

  return (
    <div className="space-y-6">
      {/* Single-row Search + Filter Popover + View Mode bar */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Debounced autocomplete search (Enter submits ?q= to server) */}
          <div ref={searchBoxRef} className="relative flex-1 min-w-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchOpen && searchActiveIndex >= 0) {
                  const el = document.getElementById(
                    `${searchListboxId}-opt-${searchActiveIndex}`
                  );
                  if (el) {
                    el.click();
                    return;
                  }
                }
                handleSubmitSearch(searchQuery);
              }}
              className="relative"
            >
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
                aria-hidden="true"
              />
              <Input
                ref={searchInputRef}
                type="search"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={searchOpen && trimmedInput.length > 0}
                aria-controls={searchListboxId}
                aria-activedescendant={
                  searchOpen && searchActiveIndex >= 0
                    ? `${searchListboxId}-opt-${searchActiveIndex}`
                    : undefined
                }
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchActiveIndex(-1);
                  setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearchOpen(false);
                    setSearchActiveIndex(-1);
                    return;
                  }
                  if (e.key === 'ArrowDown' && trimmedInput) {
                    e.preventDefault();
                    setSearchOpen(true);
                    setSearchActiveIndex((prev) =>
                      totalOptionCount === 0
                        ? -1
                        : (prev + 1) % totalOptionCount
                    );
                  } else if (e.key === 'ArrowUp' && trimmedInput) {
                    e.preventDefault();
                    setSearchActiveIndex((prev) =>
                      totalOptionCount === 0
                        ? -1
                        : prev <= 0
                          ? totalOptionCount - 1
                          : prev - 1
                    );
                  }
                }}
                placeholder={
                  isEn
                    ? 'Search articles, authors, topics, tags...'
                    : 'Tìm bài viết, tác giả, chủ đề, thẻ...'
                }
                aria-label={dict.common.search}
                className={cn(
                  'h-10 rounded-xl border-border bg-elevated pl-10 text-sm transition-colors duration-200 hover:border-primary/40 focus-visible:border-primary/60 [&::-webkit-search-cancel-button]:hidden',
                  searchQuery.length > 0 ? 'pr-16' : 'pr-10'
                )}
              />

              <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
                {searchQuery.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label={isEn ? 'Clear search' : 'Xóa từ khóa'}
                    className="inline-flex size-6 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-subtle hover:text-foreground cursor-pointer"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="submit"
                  aria-label={isEn ? 'Search' : 'Tìm kiếm'}
                  title={isEn ? 'Search' : 'Tìm kiếm'}
                  className="inline-flex size-6 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-subtle hover:text-primary cursor-pointer"
                >
                  {isAutocompleteLoading || isNavigating ? (
                    <Loader2
                      className="size-3.5 animate-spin text-primary"
                      aria-hidden="true"
                    />
                  ) : (
                    <Search className="size-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </form>

            <AnimatePresence>
              {searchOpen && trimmedInput.length > 0 && (
                <motion.div
                  key="articles-autocomplete-popover"
                  id={searchListboxId}
                  role="listbox"
                  initial={{ opacity: 0, y: -6, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.985 }}
                  transition={{ duration: 0.16, ease: ARCHITECTURAL_EASE }}
                  className="absolute left-0 right-0 top-full z-50 mt-2 origin-top overflow-hidden rounded-xl border border-border bg-[var(--surface-popover)] text-foreground shadow-xl"
                >
                <div className="max-h-[380px] overflow-y-auto p-1.5 space-y-1.5">
                  {isAutocompleteLoading &&
                  isAutocompleteStale &&
                  !hasAutocompleteMatches ? (
                    <div className="flex items-center justify-center gap-2 py-6 text-xs text-text-muted">
                      <Loader2
                        className="size-3.5 animate-spin text-primary"
                        aria-hidden="true"
                      />
                      <span>
                        {isEn ? 'Searching articles...' : 'Đang gợi ý bài viết...'}
                      </span>
                    </div>
                  ) : (
                    <>
                      {matchedCategories.length > 0 && (
                        <div className="space-y-0.5">
                          <p className="px-2.5 pt-1 pb-0.5 text-[11px] font-medium text-text-muted">
                            {isEn ? 'Topics' : 'Chuyên mục'}
                          </p>
                          {matchedCategories.map((cat, i) => {
                            const idx = catOffset + i;
                            const active = idx === searchActiveIndex;
                            return (
                              <button
                                key={cat.name}
                                id={`${searchListboxId}-opt-${idx}`}
                                role="option"
                                aria-selected={active}
                                type="button"
                                onMouseEnter={() => setSearchActiveIndex(idx)}
                                onMouseDown={(ev) => ev.preventDefault()}
                                onClick={() => {
                                  setSearchOpen(false);
                                  setSearchActiveIndex(-1);
                                  setSearchQuery('');
                                  navigateWithParams({
                                    category: cat.name,
                                    q: '',
                                  });
                                }}
                                className={cn(
                                  'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors cursor-pointer',
                                  active
                                    ? 'bg-subtle text-foreground'
                                    : 'text-text-secondary hover:bg-subtle hover:text-foreground'
                                )}
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <FolderOpen
                                    className="size-3.5 shrink-0 text-primary"
                                    aria-hidden="true"
                                  />
                                  <HighlightedText
                                    text={formatArticleCategoryLabel(cat.name, locale)}
                                    query={trimmedInput}
                                    className="truncate font-medium"
                                  />
                                </span>
                                <span className="font-mono text-[11px] text-text-muted tm-tabular">
                                  {cat.count}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {matchedFormats.length > 0 && (
                        <div className="space-y-0.5">
                          <p className="px-2.5 pt-1 pb-0.5 text-[11px] font-medium text-text-muted">
                            {isEn ? 'Formats' : 'Định dạng'}
                          </p>
                          {matchedFormats.map((fmt, i) => {
                            const idx = fmtOffset + i;
                            const active = idx === searchActiveIndex;
                            return (
                              <button
                                key={fmt}
                                id={`${searchListboxId}-opt-${idx}`}
                                role="option"
                                aria-selected={active}
                                type="button"
                                onMouseEnter={() => setSearchActiveIndex(idx)}
                                onMouseDown={(ev) => ev.preventDefault()}
                                onClick={() => {
                                  setSearchOpen(false);
                                  setSearchActiveIndex(-1);
                                  setSearchQuery('');
                                  navigateWithParams({ format: fmt, q: '' });
                                }}
                                className={cn(
                                  'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors cursor-pointer',
                                  active
                                    ? 'bg-subtle text-foreground'
                                    : 'text-text-secondary hover:bg-subtle hover:text-foreground'
                                )}
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <span className="text-primary">
                                    <FormatIcon format={fmt} />
                                  </span>
                                  <HighlightedText
                                    text={getFormatLabel(fmt, dict)}
                                    query={trimmedInput}
                                    className="truncate font-medium"
                                  />
                                </span>
                                <span className="font-mono text-[11px] text-text-muted tm-tabular">
                                  {facets.formats[fmt] ?? 0}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {autocompleteArticles.length > 0 && (
                        <div className="space-y-0.5">
                          <p className="px-2.5 pt-1 pb-0.5 text-[11px] font-medium text-text-muted">
                            {isEn ? 'Articles' : 'Bài viết gợi ý'}
                          </p>
                          {autocompleteArticles.map((article, i) => {
                            const idx = artOffset + i;
                            const active = idx === searchActiveIndex;
                            return (
                              <Link
                                key={article.id}
                                id={`${searchListboxId}-opt-${idx}`}
                                role="option"
                                aria-selected={active}
                                href={article.canonicalPath}
                                onMouseEnter={() => setSearchActiveIndex(idx)}
                                onClick={() => {
                                  setSearchOpen(false);
                                  setSearchActiveIndex(-1);
                                }}
                                className={cn(
                                  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
                                  active
                                    ? 'bg-subtle text-foreground'
                                    : 'hover:bg-subtle'
                                )}
                              >
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-subtle text-primary">
                                  <FormatIcon format={article.format} />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium text-foreground">
                                    <HighlightedText
                                      text={article.title}
                                      query={trimmedInput}
                                    />
                                  </p>
                                  <p className="truncate text-[11px] text-text-muted">
                                    {formatArticleCategoryLabel(article.category, locale)}
                                    {article.readingTimeMinutes
                                      ? ` · ${article.readingTimeMinutes} ${dict.common.minuteRead}`
                                      : ''}
                                  </p>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      )}

                      {!isAutocompleteLoading &&
                        !isAutocompleteStale &&
                        !hasAutocompleteMatches && (
                          <p className="px-3 py-4 text-center text-xs text-text-muted">
                            {isEn
                              ? `No instant matches for "${trimmedInput}"`
                              : `Chưa có bài viết gợi ý cho "${trimmedInput}"`}
                          </p>
                        )}

                      <button
                        id={`${searchListboxId}-opt-${submitIndex}`}
                        role="option"
                        aria-selected={submitIndex === searchActiveIndex}
                        type="button"
                        onMouseEnter={() => setSearchActiveIndex(submitIndex)}
                        onMouseDown={(ev) => ev.preventDefault()}
                        onClick={() => handleSubmitSearch(trimmedInput)}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-lg border-t border-border px-2.5 py-2 text-left text-xs font-medium text-primary transition-colors cursor-pointer mt-1',
                          submitIndex === searchActiveIndex
                            ? 'bg-subtle'
                            : 'hover:bg-subtle'
                        )}
                      >
                        <span className="truncate">
                          {isEn
                            ? `Show all articles for "${trimmedInput}"`
                            : `Xem tất cả bài viết cho "${trimmedInput}"`}
                        </span>
                        <ArrowRight
                          className="size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    </>
                  )}
                </div>
                <div className="hidden sm:flex items-center justify-between border-t border-border bg-subtle/40 px-3 py-1.5 text-[11px] text-text-muted">
                  <span>
                    {isEn
                      ? '↑↓ navigate · Enter search · Esc close'
                      : '↑↓ di chuyển · Enter tìm kiếm · Esc đóng'}
                  </span>
                  {isAutocompleteLoading && (
                    <span className="inline-flex items-center gap-1">
                      <Loader2
                        className="size-3 animate-spin text-primary"
                        aria-hidden="true"
                      />
                      {isEn ? 'Updating' : 'Đang gợi ý'}
                    </span>
                  )}
                </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Filter Popover (Format + Category + Sort across full DB) */}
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
              {initialFormat !== 'all' ? (
                <span className="text-primary">
                  <FormatIcon format={initialFormat} />
                </span>
              ) : (
                <SlidersHorizontal
                  className="size-4 text-text-muted"
                  aria-hidden="true"
                />
              )}

              <span className="hidden sm:inline max-w-[160px] truncate">
                {initialFormat !== 'all'
                  ? activeFormatLabel
                  : isEn
                    ? 'Filter'
                    : 'Bộ lọc'}
              </span>
              <span className="sm:hidden">{isEn ? 'Filter' : 'Lọc'}</span>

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
                  initial={false}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute right-0 top-full z-50 mt-2 w-[min(360px,calc(100vw-2rem))] origin-top-right overflow-hidden rounded-xl border border-border bg-[var(--surface-popover)] text-foreground shadow-lg animate-in fade-in-0 zoom-in-95 duration-150"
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
                          onClick={() => {
                            setPopoverOpen(false);
                            navigateWithParams({ format: 'all' });
                          }}
                          className={cn(
                            'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer',
                            initialFormat === 'all'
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
                              {facets.total}
                            </span>
                            {initialFormat === 'all' && (
                              <Check
                                className="size-3.5 text-primary"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                        </button>

                        {ALL_FORMATS.map((fmt) => {
                          const active = initialFormat === fmt;
                          const count = facets.formats[fmt] ?? 0;
                          return (
                            <button
                              key={fmt}
                              type="button"
                              onClick={() => {
                                setPopoverOpen(false);
                                navigateWithParams({ format: fmt });
                              }}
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
                    {facets.categories.length > 1 && (
                      <>
                        <Separator />
                        <div className="space-y-2">
                          <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                            {isEn ? 'Category' : 'Chuyên mục'}
                          </p>
                          <div className="flex flex-wrap gap-1.5 px-1">
                            <button
                              type="button"
                              onClick={() => {
                                setPopoverOpen(false);
                                navigateWithParams({ category: 'all' });
                              }}
                              className={cn(
                                'inline-flex h-7 items-center rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer',
                                initialCategory === 'all'
                                  ? 'border-primary/50 bg-subtle text-foreground'
                                  : 'border-border bg-transparent text-text-secondary hover:border-primary/40 hover:text-foreground'
                              )}
                            >
                              {isEn ? 'All' : 'Tất cả'}
                            </button>
                            {facets.categories.map((cat) => {
                              const active = initialCategory === cat.name;
                              return (
                                <button
                                  key={cat.name}
                                  type="button"
                                  onClick={() => {
                                    setPopoverOpen(false);
                                    navigateWithParams({ category: cat.name });
                                  }}
                                  className={cn(
                                    'inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer',
                                    active
                                      ? 'border-primary/50 bg-subtle text-foreground'
                                      : 'border-border bg-transparent text-text-secondary hover:border-primary/40 hover:text-foreground'
                                  )}
                                >
                                  <span className="truncate max-w-[140px]">
                                    {formatArticleCategoryLabel(cat.name, locale)}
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
                          const active = initialSort === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setPopoverOpen(false);
                                navigateWithParams({ sort: opt.id });
                              }}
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
                        ? `${knownTotal} of ${facets.total} articles`
                        : `${knownTotal} / ${facets.total} bài viết`}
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
            aria-label={
              isEn ? 'Article layout view' : 'Chế độ hiển thị bài viết'
            }
            className="inline-flex h-10 shrink-0 items-center gap-0.5 rounded-xl border border-border bg-elevated p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title={isEn ? 'Grid view' : 'Chế độ lưới'}
              aria-label={isEn ? 'Grid view' : 'Chế độ lưới'}
              aria-pressed={viewMode === 'grid'}
              className={cn(
                'relative inline-flex size-8 items-center justify-center rounded-lg transition-colors cursor-pointer',
                viewMode === 'grid'
                  ? 'text-primary'
                  : 'text-text-muted hover:text-foreground'
              )}
            >
              {viewMode === 'grid' && (
                <motion.span
                  layoutId="article-view-pill"
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg border border-border bg-surface shadow-xs"
                />
              )}
              <LayoutGrid className="relative z-10 size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title={isEn ? 'Editorial list view' : 'Chế độ danh sách'}
              aria-label={isEn ? 'Editorial list view' : 'Chế độ danh sách'}
              aria-pressed={viewMode === 'list'}
              className={cn(
                'relative inline-flex size-8 items-center justify-center rounded-lg transition-colors cursor-pointer',
                viewMode === 'list'
                  ? 'text-primary'
                  : 'text-text-muted hover:text-foreground'
              )}
            >
              {viewMode === 'list' && (
                <motion.span
                  layoutId="article-view-pill"
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg border border-border bg-surface shadow-xs"
                />
              )}
              <LayoutList className="relative z-10 size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Active filter summary chips */}
        {(activePopoverFilterCount > 0 || initialQuery) && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {initialQuery && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle/70 px-2.5 py-1 text-foreground">
                <Search className="size-3 text-primary" aria-hidden="true" />
                <span className="max-w-[200px] truncate">
                  &ldquo;{initialQuery}&rdquo;
                </span>
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label={isEn ? 'Remove search query' : 'Bỏ từ khóa tìm kiếm'}
                  className="ml-0.5 rounded text-text-muted hover:text-foreground cursor-pointer"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            )}

            {initialFormat !== 'all' && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle/70 px-2.5 py-1 text-foreground">
                <span className="text-primary">
                  <FormatIcon format={initialFormat} />
                </span>
                <span>{activeFormatLabel}</span>
                <button
                  type="button"
                  onClick={() => navigateWithParams({ format: 'all' })}
                  aria-label={isEn ? 'Remove format filter' : 'Bỏ lọc định dạng'}
                  className="ml-0.5 rounded text-text-muted hover:text-foreground cursor-pointer"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            )}

            {initialCategory !== 'all' && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle/70 px-2.5 py-1 text-foreground">
                <span>{formatArticleCategoryLabel(initialCategory, locale)}</span>
                <button
                  type="button"
                  onClick={() => navigateWithParams({ category: 'all' })}
                  aria-label={
                    isEn ? 'Remove category filter' : 'Bỏ lọc chuyên mục'
                  }
                  className="ml-0.5 rounded text-text-muted hover:text-foreground cursor-pointer"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            )}

            {initialSort !== 'newest' && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle/70 px-2.5 py-1 text-foreground">
                <span>
                  {sortOptions.find((o) => o.id === initialSort)?.label}
                </span>
                <button
                  type="button"
                  onClick={() => navigateWithParams({ sort: 'newest' })}
                  aria-label={isEn ? 'Reset sort' : 'Bỏ sắp xếp'}
                  className="ml-0.5 rounded text-text-muted hover:text-foreground cursor-pointer"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={resetAllFilters}
              className="text-xs font-medium text-text-muted transition-colors hover:text-foreground cursor-pointer px-1"
            >
              {isEn ? 'Clear all' : 'Xóa tất cả'}
            </button>
          </div>
        )}
      </div>

      {/* Article grid or editorial list */}
      {items.length === 0 ? (
        <div className="tm-bento-surface p-10 text-center space-y-3">
          <p className="text-sm text-text-secondary">
            {dict.search.noResults} &ldquo;{initialQuery || activeFormatLabel}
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
        <div className="space-y-8">
          <div
            className={cn(
              viewMode === 'list'
                ? 'flex flex-col gap-4'
                : 'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3'
            )}
          >
            {items.map((article) => (
              <motion.div
                key={article.id}
                layout="position"
                initial={{ y: 14, scale: 0.985 }}
                animate={{ y: 0, scale: 1 }}
                transition={{
                  duration: 0.28,
                  ease: ARCHITECTURAL_EASE,
                }}
                className="h-full"
              >
                <ContentCard article={article} layout={viewMode} />
              </motion.div>
            ))}
          </div>

          {/* Progress & Server-Paginated Infinite Scroll Footer */}
          {(knownTotalPages > 1 || initialPage > 1) && (
            <div className="flex flex-col items-center gap-4 border-t border-border pt-6">
              <div className="flex w-full max-w-xs flex-col items-center gap-2">
                <p className="text-xs text-text-muted tm-tabular">
                  {isEn
                    ? `Showing ${items.length} of ${knownTotal} articles`
                    : `Đang hiển thị ${items.length} / ${knownTotal} bài viết`}
                  {initialPage > 1
                    ? isEn
                      ? ` · from page ${initialPage}`
                      : ` · từ trang ${initialPage}`
                    : ''}
                </p>
                <div className="h-1 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {initialPage > 1 && (
                <Button asChild variant="ghost" size="sm" className="text-xs">
                  <Link href={buildPageHref(1)}>
                    {isEn ? 'Back to page 1' : 'Quay về trang 1'}
                  </Link>
                </Button>
              )}

              {loadError && (
                <div className="flex flex-wrap items-center justify-center gap-3 rounded-lg border border-status-danger/35 bg-[var(--status-danger-surface)] px-4 py-2.5 text-xs text-foreground">
                  <span>{loadError}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void loadNextPage()}
                    className="h-7 gap-1.5 px-2.5 text-xs"
                  >
                    <RefreshCw className="size-3" aria-hidden="true" />
                    <span>{isEn ? 'Retry' : 'Thử lại'}</span>
                  </Button>
                </div>
              )}

              {hasMore ? (
                <div
                  ref={sentinelRef}
                  className="flex flex-col items-center gap-2 py-2"
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void loadNextPage()}
                    disabled={loadingMore}
                    className="h-9 gap-2 px-5"
                  >
                    {loadingMore ? (
                      <>
                        <Loader2
                          className="size-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>
                          {isEn
                            ? 'Loading more articles...'
                            : 'Đang tải thêm bài viết...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="size-4" aria-hidden="true" />
                        <span>
                          {remaining > 0
                            ? isEn
                              ? `Load more articles (${remaining} left)`
                              : `Tải thêm bài viết (còn ${remaining})`
                            : isEn
                              ? 'Load more articles'
                              : 'Tải thêm bài viết'}
                        </span>
                      </>
                    )}
                  </Button>
                  <p className="text-[11px] text-text-muted">
                    {isEn
                      ? 'Scroll down to load automatically'
                      : 'Cuộn xuống để tự động tải thêm trang tiếp theo'}
                  </p>
                </div>
              ) : (
                <p className="inline-flex items-center gap-1.5 text-xs text-text-muted">
                  <CheckCircle2
                    className="size-3.5 text-status-success"
                    aria-hidden="true"
                  />
                  <span>
                    {isEn
                      ? `You've viewed all ${knownTotal} articles`
                      : `Đã hiển thị toàn bộ ${knownTotal} bài viết`}
                  </span>
                </p>
              )}

              {/* Crawlable SEO pagination links */}
              <nav
                aria-label={
                  isEn
                    ? 'Article pagination links'
                    : 'Liên kết phân trang bài viết'
                }
                className="sr-only"
              >
                {initialPage > 1 && (
                  <Link href={buildPageHref(initialPage - 1)}>
                    {isEn ? 'Previous page' : 'Trang trước'}
                  </Link>
                )}
                {hasMore && (
                  <Link href={buildPageHref(loadedPage + 1)}>
                    {isEn ? 'Next page' : 'Trang sau'}
                  </Link>
                )}
              </nav>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
