'use client';

import * as React from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Clock,
  FolderOpen,
  Loader2,
  Newspaper,
  Package,
  Search,
  X,
} from 'lucide-react';
import type {
  PublicCategoryDTO,
  PublicContentSummaryDTO,
  PublicProductCardDTO,
} from '@/lib/api/schemas';
import { splitHighlightSegments } from '@/lib/search/highlight';
import { getSizedImageUrl } from '@/lib/media/image-sizing';
import { formatArticleCategoryLabel } from '@/lib/storefront/display-labels';
import { PriceDisplay } from '@/components/site/price-display';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { AnimatePresence, motion } from 'motion/react';
import { useLocale } from '@/components/i18n/locale-provider';
import { ARCHITECTURAL_EASE } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

export const RECENT_SEARCHES_KEY = 'tm-site-recent-searches-v1';

export function readRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .slice(0, 5);
  } catch {
    return [];
  }
}

export function saveRecentSearch(term: string): string[] {
  const trimmed = term.trim().slice(0, 120);
  if (!trimmed) return readRecentSearches();
  const prev = readRecentSearches();
  const next = [trimmed, ...prev.filter((t) => t !== trimmed)].slice(0, 5);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // ignore storage restrictions
    }
  }
  return next;
}

export function clearRecentSearches(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // ignore storage restrictions
  }
}

export function useDebouncedValue<T>(value: T, delayMs = 200): T {
  const [debounced, setDebounced] = React.useState<T>(value);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

export function HighlightedText({
  text,
  query,
  className,
}: {
  text: string;
  query: string;
  className?: string;
}) {
  const segments = React.useMemo(
    () => splitHighlightSegments(text, query),
    [text, query]
  );

  return (
    <span className={className}>
      {segments.map((seg, idx) =>
        seg.match ? (
          <mark
            key={idx}
            className="rounded-[3px] bg-primary/18 px-0.5 text-foreground font-semibold"
          >
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{seg.text}</React.Fragment>
        )
      )}
    </span>
  );
}

interface AutocompletePayload {
  items: PublicProductCardDTO[];
  articles: PublicContentSummaryDTO[];
  categories: PublicCategoryDTO[];
}

const EMPTY_PAYLOAD: AutocompletePayload = {
  items: [],
  articles: [],
  categories: [],
};

interface AutocompleteAction {
  id: string;
  onSelect: () => void;
}

export function CatalogSearchAutocomplete({
  value,
  onValueChange,
  onSubmitQuery,
  onClear,
  placeholder,
  ariaLabel,
  className,
  inputClassName,
  includeArticles = false,
  showSubmitButton = false,
  submitButtonLabel,
  size = 'default',
  autoSubmitDebounceMs,
  popoverAlign = 'left',
}: {
  value: string;
  onValueChange: (next: string) => void;
  onSubmitQuery: (query: string) => void;
  onClear?: () => void;
  placeholder: string;
  ariaLabel: string;
  className?: string;
  inputClassName?: string;
  includeArticles?: boolean;
  showSubmitButton?: boolean;
  submitButtonLabel?: string;
  size?: 'default' | 'lg';
  autoSubmitDebounceMs?: number;
  popoverAlign?: 'left' | 'right';
}) {
  const router = useRouter();
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const listboxId = React.useId();

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = React.useState(false);
  const [resultsByKey, setResultsByKey] = React.useState<Record<string, AutocompletePayload>>({});
  const [lastPayload, setLastPayload] = React.useState<AutocompletePayload>(EMPTY_PAYLOAD);
  const [failedKey, setFailedKey] = React.useState('');
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [recent, setRecent] = React.useState<string[]>([]);

  const trimmed = value.trim();
  const debouncedQuery = useDebouncedValue(trimmed, 300);

  // Optional auto-submit debounce handled cleanly inside the caller or here
  React.useEffect(() => {
    if (!autoSubmitDebounceMs) return;
    const timer = window.setTimeout(() => {
      onSubmitQuery(trimmed);
    }, autoSubmitDebounceMs);
    return () => window.clearTimeout(timer);
    // Intentionally omit onSubmitQuery to avoid re-arming when parent recreates callback
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmed, autoSubmitDebounceMs]);

  // Close on outside click
  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  const debouncedCacheKey = debouncedQuery
    ? `${locale}:${includeArticles ? 'all' : 'cat'}:${debouncedQuery.toLowerCase()}`
    : '';
  const hasCachedDebounced = Boolean(
    debouncedCacheKey && resultsByKey[debouncedCacheKey]
  );

  // Fetch debounced autocomplete suggestions (no synchronous setState inside effect)
  React.useEffect(() => {
    if (!open || !debouncedQuery || !debouncedCacheKey || hasCachedDebounced) {
      return;
    }

    const controller = new AbortController();
    fetch(
      `/api/v1/public/search?q=${encodeURIComponent(debouncedQuery)}&limit=5&locale=${locale}`,
      { signal: controller.signal }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (controller.signal.aborted) return;
        if (!json) {
          setFailedKey(debouncedCacheKey);
          return;
        }
        const payload: AutocompletePayload = {
          items: Array.isArray(json.items) ? json.items.slice(0, 5) : [],
          articles:
            includeArticles && Array.isArray(json.articles)
              ? json.articles.slice(0, 4)
              : [],
          categories: Array.isArray(json.categories)
            ? json.categories.slice(0, 4)
            : [],
        };
        setResultsByKey((prev) => {
          const next: Record<string, AutocompletePayload> = {
            ...prev,
            [debouncedCacheKey]: payload,
          };
          const keys = Object.keys(next);
          if (keys.length > 40) {
            delete next[keys[0]];
          }
          return next;
        });
        setLastPayload(payload);
        setFailedKey('');
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFailedKey(debouncedCacheKey);
        }
      });

    return () => controller.abort();
  }, [open, debouncedQuery, debouncedCacheKey, hasCachedDebounced, locale, includeArticles]);

  const currentCacheKey = trimmed
    ? `${locale}:${includeArticles ? 'all' : 'cat'}:${trimmed.toLowerCase()}`
    : '';
  const currentPayload = currentCacheKey
    ? resultsByKey[currentCacheKey] ?? lastPayload
    : EMPTY_PAYLOAD;
  const isStale = Boolean(currentCacheKey) && !resultsByKey[currentCacheKey];
  const loading =
    open &&
    Boolean(debouncedCacheKey) &&
    !hasCachedDebounced &&
    failedKey !== debouncedCacheKey;

  const visibleCategories = React.useMemo(
    () => (trimmed ? currentPayload.categories : []),
    [trimmed, currentPayload.categories]
  );
  const visibleProducts = React.useMemo(
    () => (trimmed ? currentPayload.items : []),
    [trimmed, currentPayload.items]
  );
  const visibleArticles = React.useMemo(
    () => (trimmed && includeArticles ? currentPayload.articles : []),
    [trimmed, includeArticles, currentPayload.articles]
  );

  // Flatten interactive rows for keyboard navigation
  const actions = React.useMemo<AutocompleteAction[]>(() => {
    const list: AutocompleteAction[] = [];
    if (!trimmed) {
      for (const term of recent) {
        list.push({
          id: `recent:${term}`,
          onSelect: () => {
            onValueChange(term);
            saveRecentSearch(term);
            setOpen(false);
            setActiveIndex(-1);
            onSubmitQuery(term);
          },
        });
      }
      return list;
    }

    for (const cat of visibleCategories) {
      list.push({
        id: `cat:${cat.id}`,
        onSelect: () => {
          saveRecentSearch(trimmed);
          setOpen(false);
          setActiveIndex(-1);
          router.push(`/categories/${cat.slug}`);
        },
      });
    }
    for (const prod of visibleProducts) {
      list.push({
        id: `prod:${prod.id}`,
        onSelect: () => {
          saveRecentSearch(trimmed);
          setOpen(false);
          setActiveIndex(-1);
          router.push(prod.canonicalPath);
        },
      });
    }
    for (const article of visibleArticles) {
      list.push({
        id: `art:${article.id}`,
        onSelect: () => {
          saveRecentSearch(trimmed);
          setOpen(false);
          setActiveIndex(-1);
          router.push(article.canonicalPath);
        },
      });
    }
    list.push({
      id: 'submit-all',
      onSelect: () => {
        saveRecentSearch(trimmed);
        setOpen(false);
        setActiveIndex(-1);
        onSubmitQuery(trimmed);
      },
    });
    return list;
  }, [
    trimmed,
    recent,
    visibleCategories,
    visibleProducts,
    visibleArticles,
    onValueChange,
    onSubmitQuery,
    router,
  ]);

  function handleFocus() {
    setRecent(readRecentSearches());
    setOpen(true);
  }

  function handleFormSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (open && activeIndex >= 0 && actions[activeIndex]) {
      actions[activeIndex].onSelect();
      return;
    }
    if (trimmed) {
      setRecent(saveRecentSearch(trimmed));
    }
    setOpen(false);
    setActiveIndex(-1);
    onSubmitQuery(trimmed);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        setRecent(readRecentSearches());
        setOpen(true);
        setActiveIndex(actions.length > 0 ? 0 : -1);
        return;
      }
      setActiveIndex((prev) =>
        actions.length === 0 ? -1 : (prev + 1) % actions.length
      );
    } else if (event.key === 'ArrowUp') {
      if (!open || actions.length === 0) return;
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? actions.length - 1 : prev - 1));
    }
  }

  function handleClearClick() {
    onValueChange('');
    setLastPayload(EMPTY_PAYLOAD);
    setFailedKey('');
    setActiveIndex(-1);
    onClear?.();
    inputRef.current?.focus();
  }

  const showDropdown =
    open && (trimmed.length > 0 || recent.length > 0);
  const hasMatches =
    visibleCategories.length > 0 ||
    visibleProducts.length > 0 ||
    visibleArticles.length > 0;

  const catOffset = 0;
  const prodOffset = catOffset + visibleCategories.length;
  const artOffset = prodOffset + visibleProducts.length;
  const submitIndex = artOffset + visibleArticles.length;

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      <form
        onSubmit={handleFormSubmit}
        className="flex w-full items-center gap-2"
      >
        <div className="relative flex flex-1 items-center min-w-0">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <Input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showDropdown}
            aria-controls={listboxId}
            aria-activedescendant={
              showDropdown && activeIndex >= 0 && actions[activeIndex]
                ? `${listboxId}-opt-${activeIndex}`
                : undefined
            }
            aria-label={ariaLabel}
            value={value}
            onFocus={handleFocus}
            onKeyDown={handleKeyDown}
            onChange={(e) => {
              onValueChange(e.target.value);
              setActiveIndex(-1);
              if (!open) setOpen(true);
            }}
            placeholder={placeholder}
            className={cn(
              'pl-9 [&::-webkit-search-cancel-button]:hidden',
              size === 'lg' ? 'h-10' : 'h-9',
              value.length > 0 ? 'pr-16' : 'pr-10',
              inputClassName
            )}
          />
          <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
            {value.length > 0 && (
              <button
                type="button"
                onClick={handleClearClick}
                aria-label={isEn ? 'Clear search' : 'Xóa từ khóa tìm kiếm'}
                title={isEn ? 'Clear' : 'Xóa'}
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
              {loading ? (
                <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden="true" />
              ) : (
                <Search className="size-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {showSubmitButton && (
          <Button
            type="submit"
            className={cn('shrink-0', size === 'lg' ? 'h-10' : 'h-9')}
          >
            {submitButtonLabel ?? (isEn ? 'Search' : 'Tìm kiếm')}
          </Button>
        )}
      </form>

      <AnimatePresence>
        {showDropdown && (
          <motion.div
            key="autocomplete-popover"
            id={listboxId}
            role="listbox"
            initial={{ opacity: 0, y: -6, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.985 }}
            transition={{ duration: 0.16, ease: ARCHITECTURAL_EASE }}
            className={cn(
              'absolute top-full z-50 mt-2 w-full min-w-[min(360px,calc(100vw-2rem))] origin-top overflow-hidden rounded-xl border border-border bg-[var(--surface-popover)] text-foreground shadow-xl',
              popoverAlign === 'right' ? 'right-0' : 'left-0'
            )}
          >
          <div className="max-h-[400px] overflow-y-auto p-1.5">
            {!trimmed ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between px-2.5 pt-1.5 pb-1">
                  <span className="text-[11px] font-medium text-text-muted">
                    {isEn ? 'Recent searches' : 'Tìm kiếm gần đây'}
                  </span>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      clearRecentSearches();
                      setRecent([]);
                    }}
                    className="text-[11px] text-text-muted hover:text-foreground cursor-pointer"
                  >
                    {isEn ? 'Clear' : 'Xóa lịch sử'}
                  </button>
                </div>
                {recent.map((term, idx) => {
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={term}
                      id={`${listboxId}-opt-${idx}`}
                      role="option"
                      aria-selected={active}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => actions[idx]?.onSelect()}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors cursor-pointer',
                        active
                          ? 'bg-subtle text-foreground'
                          : 'text-text-secondary hover:bg-subtle hover:text-foreground'
                      )}
                    >
                      <Clock className="size-3.5 shrink-0 text-text-muted" aria-hidden="true" />
                      <span className="truncate">{term}</span>
                    </button>
                  );
                })}
              </div>
            ) : loading && isStale && !hasMatches ? (
              <div className="flex items-center justify-center gap-2 py-6 text-xs text-text-muted">
                <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden="true" />
                <span>{isEn ? 'Searching...' : 'Đang gợi ý kết quả...'}</span>
              </div>
            ) : (
              <div className="space-y-2">
                {visibleCategories.length > 0 && (
                  <div className="space-y-0.5">
                    <p className="px-2.5 pt-1 pb-0.5 text-[11px] font-medium text-text-muted">
                      {isEn ? 'Categories' : 'Danh mục'}
                    </p>
                    {visibleCategories.map((cat, i) => {
                      const idx = catOffset + i;
                      const active = idx === activeIndex;
                      return (
                        <button
                          key={cat.id}
                          id={`${listboxId}-opt-${idx}`}
                          role="option"
                          aria-selected={active}
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => actions[idx]?.onSelect()}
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
                              text={cat.name}
                              query={trimmed}
                              className="truncate font-medium"
                            />
                          </span>
                          <span className="font-mono text-[11px] text-text-muted tm-tabular shrink-0">
                            {cat.productCount}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {visibleProducts.length > 0 && (
                  <div className="space-y-0.5">
                    <p className="px-2.5 pt-1 pb-0.5 text-[11px] font-medium text-text-muted">
                      {isEn ? 'Products' : 'Sản phẩm'}
                    </p>
                    {visibleProducts.map((prod, i) => {
                      const idx = prodOffset + i;
                      const active = idx === activeIndex;
                      const thumbUrl = getSizedImageUrl(prod.thumbnail?.url, 'thumb');
                      return (
                        <button
                          key={prod.id}
                          id={`${listboxId}-opt-${idx}`}
                          role="option"
                          aria-selected={active}
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => actions[idx]?.onSelect()}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer',
                            active
                              ? 'bg-subtle text-foreground'
                              : 'hover:bg-subtle'
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="relative size-9 shrink-0 overflow-hidden rounded-md border border-border bg-subtle">
                              {thumbUrl ? (
                                <Image
                                  src={thumbUrl}
                                  alt={prod.thumbnail.alt || prod.name}
                                  fill
                                  sizes="36px"
                                  quality={65}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-text-muted">
                                  <Package className="size-3.5" aria-hidden="true" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-foreground">
                                <HighlightedText text={prod.name} query={trimmed} />
                              </p>
                              <p className="flex items-center gap-1.5 truncate text-[11px] text-text-muted">
                                <span className="truncate">{prod.category.name}</span>
                                {prod.sku && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <HighlightedText
                                      text={prod.sku}
                                      query={trimmed}
                                      className="font-mono shrink-0"
                                    />
                                  </>
                                )}
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <PriceDisplay price={prod.price} size="sm" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {visibleArticles.length > 0 && (
                  <div className="space-y-0.5">
                    <p className="px-2.5 pt-1 pb-0.5 text-[11px] font-medium text-text-muted">
                      {isEn ? 'Articles' : 'Bài viết'}
                    </p>
                    {visibleArticles.map((article, i) => {
                      const idx = artOffset + i;
                      const active = idx === activeIndex;
                      return (
                        <button
                          key={article.id}
                          id={`${listboxId}-opt-${idx}`}
                          role="option"
                          aria-selected={active}
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => actions[idx]?.onSelect()}
                          className={cn(
                            'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer',
                            active ? 'bg-subtle text-foreground' : 'hover:bg-subtle'
                          )}
                        >
                          <Newspaper
                            className="size-3.5 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-foreground">
                              <HighlightedText text={article.title} query={trimmed} />
                            </p>
                            <p className="truncate text-[11px] text-text-muted">
                              {formatArticleCategoryLabel(article.category, locale)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {!loading && !isStale && !hasMatches && (
                  <p className="px-3 py-4 text-center text-xs text-text-muted">
                    {isEn
                      ? `No instant matches for "${trimmed}"`
                      : `Chưa có gợi ý nhanh cho "${trimmed}"`}
                  </p>
                )}

                {/* Always offer full search submit row */}
                <button
                  id={`${listboxId}-opt-${submitIndex}`}
                  role="option"
                  aria-selected={submitIndex === activeIndex}
                  type="button"
                  onMouseEnter={() => setActiveIndex(submitIndex)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => actions[submitIndex]?.onSelect()}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-lg border-t border-border px-2.5 py-2 text-left text-xs font-medium text-primary transition-colors cursor-pointer mt-1',
                    submitIndex === activeIndex ? 'bg-subtle' : 'hover:bg-subtle'
                  )}
                >
                  <span className="truncate">
                    {isEn
                      ? `Show all results for "${trimmed}"`
                      : `Xem tất cả kết quả cho "${trimmed}"`}
                  </span>
                  <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
          <div className="hidden sm:flex items-center justify-between border-t border-border bg-subtle/40 px-3 py-1.5 text-[11px] text-text-muted">
            <span>
              {isEn
                ? '↑↓ navigate · Enter select · Esc close'
                : '↑↓ di chuyển · Enter chọn · Esc đóng'}
            </span>
            {loading && (
              <span className="inline-flex items-center gap-1">
                <Loader2 className="size-3 animate-spin text-primary" aria-hidden="true" />
                {isEn ? 'Updating' : 'Đang tìm'}
              </span>
            )}
          </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Drop-in debounced autocomplete search bar for the `/search` page.
 */
export function SearchPageAutocomplete({
  initialQuery = '',
}: {
  initialQuery?: string;
}) {
  const router = useRouter();
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const [value, setValue] = React.useState(initialQuery);

  const handleSubmit = React.useCallback(
    (raw: string) => {
      const q = raw.trim();
      router.push(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
    },
    [router]
  );

  return (
    <CatalogSearchAutocomplete
      value={value}
      onValueChange={setValue}
      onSubmitQuery={handleSubmit}
      includeArticles
      showSubmitButton
      size="lg"
      className="max-w-2xl"
      ariaLabel={isEn ? 'Universal search' : 'Tìm kiếm toàn trang'}
      placeholder={
        isEn
          ? 'Search product, SKU, category, news type, about, contact...'
          : 'Nhập sản phẩm, mã SKU, danh mục, loại tin, giới thiệu, liên hệ...'
      }
    />
  );
}
