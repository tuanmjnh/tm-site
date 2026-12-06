'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Clock,
  FileText,
  FolderOpen,
  Loader2,
  QrCode,
  Search,
  X,
} from 'lucide-react';
import type {
  PublicCategoryDTO,
  PublicContentSummaryDTO,
  PublicProductCardDTO,
} from '@/lib/api/schemas';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { PriceDisplay } from '@/components/site/price-display';
import { useLocale } from '@/components/i18n/locale-provider';

const RECENT_SEARCHES_KEY = 'tm-site-recent-searches-v1';

interface UniversalSearchResponse {
  items: PublicProductCardDTO[];
  articles: PublicContentSummaryDTO[];
  categories: PublicCategoryDTO[];
}

export function SearchOverlay() {
  const router = useRouter();
  const { locale, dict } = useLocale();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [results, setResults] = React.useState<UniversalSearchResponse>({
    items: [],
    articles: [],
    categories: [],
  });
  const [recent, setRecent] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      try {
        const saved = localStorage.getItem(RECENT_SEARCHES_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) setRecent(parsed.slice(0, 5));
        }
      } catch {
        // ignore
      }
    }
  }

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function saveRecent(term: string) {
    const trimmed = term.trim();
    if (!trimmed) return;
    setRecent((prev) => {
      const next = [trimmed, ...prev.filter((t) => t !== trimmed)].slice(0, 5);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function clearRecent() {
    setRecent([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // ignore
    }
  }

  const trimmedQuery = query.trim();

  function handleQueryChange(nextValue: string) {
    setQuery(nextValue);
    if (!nextValue.trim()) {
      setResults({ items: [], articles: [], categories: [] });
      setError(null);
      setLoading(false);
    }
  }

  React.useEffect(() => {
    if (!open || !trimmedQuery) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/v1/public/search?q=${encodeURIComponent(
            trimmedQuery
          )}&limit=5&locale=${locale}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error('Search request failed');
        }
        const json = await res.json();
        setResults({
          items: Array.isArray(json.items) ? json.items : [],
          articles: Array.isArray(json.articles) ? json.articles : [],
          categories: Array.isArray(json.categories) ? json.categories : [],
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError(
            locale === 'en'
              ? 'Unable to search right now. Please try again.'
              : 'Không thể tìm kiếm lúc này. Vui lòng thử lại.'
          );
        }
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery, open, locale]);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed) saveRecent(trimmed);
    setOpen(false);
    router.push(
      trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search'
    );
  }

  const totalHits =
    results.items.length + results.articles.length + results.categories.length;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={dict.header.searchShortcut}
          className="text-text-secondary hover:text-foreground"
        >
          <Search className="size-4" aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl p-0 overflow-hidden gap-0">
        <DialogHeader className="sr-only">
          <DialogTitle>{dict.common.search}</DialogTitle>
          <DialogDescription>{dict.search.placeholder}</DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2.5 border-b border-border px-4 py-3 pr-12"
        >
          <Search
            className="size-4 shrink-0 text-text-muted"
            aria-hidden="true"
          />
          <Input
            autoFocus
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder={dict.search.placeholder}
            aria-label={dict.common.search}
            className="h-9 border-0 bg-transparent px-0 shadow-none focus-visible:outline-none focus-visible:ring-0"
          />
          {query && !loading && (
            <button
              type="button"
              onClick={() => handleQueryChange('')}
              aria-label={dict.common.close}
              className="text-text-muted hover:text-foreground cursor-pointer"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
          {loading && (
            <Loader2
              className="size-4 shrink-0 animate-spin text-text-muted"
              aria-hidden="true"
            />
          )}
        </form>

        <div className="max-h-[420px] overflow-y-auto p-3 space-y-4">
          {error ? (
            <p className="px-3 py-6 text-center text-sm text-status-danger">
              {error}
            </p>
          ) : !trimmedQuery ? (
            <div className="px-2 py-3 space-y-5">
              {recent.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-text-muted">
                      {dict.search.recentSearches}
                    </p>
                    <button
                      type="button"
                      onClick={clearRecent}
                      className="text-xs text-text-muted hover:text-foreground cursor-pointer"
                    >
                      {dict.search.clearHistory}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recent.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => handleQueryChange(term)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-subtle px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-[var(--border-strong)] cursor-pointer"
                      >
                        <Clock className="size-3 text-text-muted" aria-hidden="true" />
                        <span>{term}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-medium text-text-muted">
                  {dict.search.quickSuggestions}
                </p>
                <div className="flex flex-wrap gap-2">
                  {['Lumen Bar', 'Monolith', 'TM-LM-01', 'CRI 97', 'VESA'].map(
                    (term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => handleQueryChange(term)}
                        className="rounded-md border border-border bg-subtle px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-[var(--border-strong)] cursor-pointer"
                      >
                        {term}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>
          ) : totalHits === 0 && !loading ? (
            <p className="px-3 py-8 text-center text-sm text-text-secondary">
              {dict.search.noResults} &ldquo;{trimmedQuery}&rdquo;.
            </p>
          ) : (
            <div className="space-y-4">
              {results.items.length > 0 && (
                <div className="space-y-1">
                  <p className="px-3 text-xs font-medium text-text-muted">
                    {dict.search.productsTab} ({results.items.length})
                  </p>
                  <ul className="divide-y divide-border">
                    {results.items.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.canonicalPath}
                          onClick={() => {
                            saveRecent(trimmedQuery);
                            setOpen(false);
                          }}
                          className="flex items-center justify-between gap-4 rounded-lg px-3 py-2.5 transition-colors hover:bg-subtle"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {item.name}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-text-muted">
                              <span>{item.category.name}</span>
                              {item.sku && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">{item.sku}</span>
                                </>
                              )}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <PriceDisplay price={item.price} size="sm" />
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.articles.length > 0 && (
                <div className="space-y-1">
                  <p className="px-3 text-xs font-medium text-text-muted">
                    {dict.search.articlesTab} ({results.articles.length})
                  </p>
                  <ul className="divide-y divide-border">
                    {results.articles.map((article) => (
                      <li key={article.id}>
                        <Link
                          href={article.canonicalPath}
                          onClick={() => {
                            saveRecent(trimmedQuery);
                            setOpen(false);
                          }}
                          className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-subtle"
                        >
                          <FileText
                            className="size-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {article.title}
                            </p>
                            <p className="truncate text-xs text-text-muted">
                              {article.category}
                            </p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.categories.length > 0 && (
                <div className="space-y-1">
                  <p className="px-3 text-xs font-medium text-text-muted">
                    {dict.search.categoriesTab} ({results.categories.length})
                  </p>
                  <div className="flex flex-wrap gap-2 px-3 pt-1">
                    {results.categories.map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/categories/${cat.slug}`}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary"
                      >
                        <FolderOpen
                          className="size-3.5 text-text-muted"
                          aria-hidden="true"
                        />
                        <span>{cat.name}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-subtle/60 px-4 py-2.5 text-xs text-text-muted">
          <Link
            href="/scan"
            onClick={() => setOpen(false)}
            className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
          >
            <QrCode className="size-3.5" aria-hidden="true" />
            <span>{dict.search.scanShortcut}</span>
          </Link>
          <button
            type="button"
            onClick={handleSubmit}
            className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary cursor-pointer"
          >
            <span>{dict.search.enterHint}</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
