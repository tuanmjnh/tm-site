'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import jsQR from 'jsqr';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  FolderOpen,
  ImageUp,
  Layers,
  Loader2,
  Mail,
  MapPin,
  Newspaper,
  Package,
  Phone,
  QrCode,
  Search,
  Tag,
  X,
} from 'lucide-react';
import type {
  PublicCategoryDTO,
  PublicContentSummaryDTO,
  PublicProductCardDTO,
  SearchArticleCategoryDTO,
  SearchQuickPageDTO,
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
import { HighlightedText } from '@/components/search/search-autocomplete';
import {
  FormatIcon,
  getFormatLabel,
} from '@/components/content/article-format-meta';
import { useCart } from '@/components/commerce/cart-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { getSizedImageUrl } from '@/lib/media/image-sizing';
import { cn } from '@/lib/utils';

const RECENT_SEARCHES_KEY = 'tm-site-recent-searches-v1';
const MAX_QR_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

type SearchScope = 'all' | 'products' | 'categories' | 'articles' | 'pages';

interface UniversalSearchResponse {
  items: PublicProductCardDTO[];
  articles: PublicContentSummaryDTO[];
  categories: PublicCategoryDTO[];
  articleCategories: SearchArticleCategoryDTO[];
  pages: SearchQuickPageDTO[];
}

const EMPTY_RESULTS: UniversalSearchResponse = {
  items: [],
  articles: [],
  categories: [],
  articleCategories: [],
  pages: [],
};

type QrResolution =
  | {
      kind: 'product';
      raw: string;
      product: PublicProductCardDTO;
    }
  | {
      kind: 'route';
      raw: string;
      path: string;
      label: string;
    }
  | {
      kind: 'promo';
      raw: string;
      code: string;
    }
  | {
      kind: 'search';
      raw: string;
      query: string;
    };

function extractSafeInternalPath(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:')) {
    return null;
  }

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const path = `${parsed.pathname}${parsed.search}`;
    if (
      /^\/(products|categories|articles|content|orders|contact|about|search)(\/|$|\?)/i.test(
        path
      )
    ) {
      return path;
    }
  } catch {
    // not a URL
  }
  return null;
}

function decodeQrFromImageFile(file: File): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();

    img.onload = () => {
      try {
        const maxSide = 1600;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height, 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        const decoded = jsQR(imageData.data, width, height, {
          inversionAttempts: 'attemptBoth',
        });
        resolve(decoded?.data?.trim() || null);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('IMAGE_LOAD_FAILED'));
    };

    img.src = objectUrl;
  });
}

function PageKindIcon({ kind }: { kind: SearchQuickPageDTO['kind'] }) {
  switch (kind) {
    case 'contact':
      return <Phone className="size-4 text-primary shrink-0" aria-hidden="true" />;
    case 'about':
      return (
        <Building2 className="size-4 text-primary shrink-0" aria-hidden="true" />
      );
    case 'page':
      return (
        <FileText className="size-4 text-primary shrink-0" aria-hidden="true" />
      );
    default:
      return (
        <Compass className="size-4 text-primary shrink-0" aria-hidden="true" />
      );
  }
}

export function SearchOverlay() {
  const router = useRouter();
  const { locale, dict } = useLocale();
  const { applyPromo } = useCart();
  const isEn = locale === 'en';

  const [open, setOpen] = React.useState(false);
  const [mode, setMode] = React.useState<'search' | 'qr'>('search');
  const [query, setQuery] = React.useState('');
  const [scope, setScope] = React.useState<SearchScope>('all');
  const [results, setResults] =
    React.useState<UniversalSearchResponse>(EMPTY_RESULTS);
  const [quickData, setQuickData] =
    React.useState<UniversalSearchResponse>(EMPTY_RESULTS);
  const [quickLoadedLocale, setQuickLoadedLocale] = React.useState<
    string | null
  >(null);
  const [recent, setRecent] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // QR image upload modal state
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [qrDragging, setQrDragging] = React.useState(false);
  const [qrDecoding, setQrDecoding] = React.useState(false);
  const [qrError, setQrError] = React.useState<string | null>(null);
  const [qrFileName, setQrFileName] = React.useState<string | null>(null);
  const [qrResult, setQrResult] = React.useState<QrResolution | null>(null);

  function resetQrState() {
    setQrDragging(false);
    setQrDecoding(false);
    setQrError(null);
    setQrFileName(null);
    setQrResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setMode('search');
      setScope('all');
      resetQrState();
      try {
        const saved = localStorage.getItem(RECENT_SEARCHES_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) setRecent(parsed.slice(0, 5));
        }
      } catch {
        // ignore
      }
    } else {
      resetQrState();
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

  const quickLoading =
    open && mode === 'search' && quickLoadedLocale !== locale;

  // Load initial quick discovery data (Contact, About, Categories, News types) once per locale when dialog opens
  React.useEffect(() => {
    if (!open || mode !== 'search' || quickLoadedLocale === locale) return;

    const controller = new AbortController();
    fetch(`/api/v1/public/search?q=&limit=6&locale=${locale}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!json) return;
        setQuickData({
          items: Array.isArray(json.items) ? json.items : [],
          articles: Array.isArray(json.articles) ? json.articles : [],
          categories: Array.isArray(json.categories) ? json.categories : [],
          articleCategories: Array.isArray(json.articleCategories)
            ? json.articleCategories
            : [],
          pages: Array.isArray(json.pages) ? json.pages : [],
        });
        setQuickLoadedLocale(locale);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setQuickLoadedLocale(locale);
        }
      });

    return () => controller.abort();
  }, [open, mode, locale, quickLoadedLocale]);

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
    setScope('all');
    if (!nextValue.trim()) {
      setResults(EMPTY_RESULTS);
      setError(null);
      setLoading(false);
    }
  }

  React.useEffect(() => {
    if (!open || mode !== 'search' || !trimmedQuery) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/v1/public/search?q=${encodeURIComponent(
            trimmedQuery
          )}&limit=6&locale=${locale}`,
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
          articleCategories: Array.isArray(json.articleCategories)
            ? json.articleCategories
            : [],
          pages: Array.isArray(json.pages) ? json.pages : [],
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError(
            isEn
              ? 'Unable to search right now. Please try again.'
              : 'Không thể tìm kiếm lúc này. Vui lòng thử lại.'
          );
        }
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery, open, mode, locale, isEn]);

  async function resolveDecodedQr(raw: string) {
    const cleaned = raw.trim();
    if (!cleaned) return;

    const promoMatch = cleaned.match(
      /^(?:VOUCHER|PROMO|COUPON)[:\s-]+([A-Z0-9_-]{3,32})$/i
    );
    if (promoMatch) {
      setQrResult({
        kind: 'promo',
        raw: cleaned,
        code: promoMatch[1].toUpperCase(),
      });
      return;
    }

    const internalPath = extractSafeInternalPath(cleaned);
    if (internalPath) {
      setQrResult({
        kind: 'route',
        raw: cleaned,
        path: internalPath,
        label: internalPath,
      });
      return;
    }

    try {
      const res = await fetch(
        `/api/v1/public/search?q=${encodeURIComponent(cleaned)}&limit=3&locale=${locale}`
      );
      if (res.ok) {
        const json = (await res.json()) as { items?: PublicProductCardDTO[] };
        const matched = Array.isArray(json.items) ? json.items[0] : undefined;
        if (matched) {
          setQrResult({
            kind: 'product',
            raw: cleaned,
            product: matched,
          });
          return;
        }
      }
    } catch {
      // fall through to generic search link
    }

    setQrResult({
      kind: 'search',
      raw: cleaned,
      query: cleaned,
    });
  }

  async function handleQrFile(file: File | undefined | null) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setQrError(
        isEn
          ? 'Please select a valid image file (PNG, JPG, WebP).'
          : 'Vui lòng chọn tệp hình ảnh hợp lệ (PNG, JPG, WebP).'
      );
      return;
    }
    if (file.size > MAX_QR_FILE_BYTES) {
      setQrError(
        isEn
          ? 'Image is too large (max 10 MB).'
          : 'Ảnh tải lên quá lớn (tối đa 10 MB).'
      );
      return;
    }

    setQrFileName(file.name);
    setQrDecoding(true);
    setQrError(null);
    setQrResult(null);

    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        setQrError(
          isEn
            ? 'No QR code detected in this image. Try a clearer or closer crop.'
            : 'Không nhận diện được mã QR trong ảnh này. Hãy thử ảnh rõ nét hơn.'
        );
        return;
      }
      await resolveDecodedQr(decoded);
    } catch {
      setQrError(
        isEn
          ? 'Unable to read this image. Please try another file.'
          : 'Không thể đọc tệp ảnh này. Vui lòng thử ảnh khác.'
      );
    } finally {
      setQrDecoding(false);
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed) saveRecent(trimmed);
    setOpen(false);
    router.push(
      trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search'
    );
  }

  const categoryGroupCount =
    results.categories.length + results.articleCategories.length;
  const totalHits =
    results.pages.length +
    results.items.length +
    categoryGroupCount +
    results.articles.length;

  const activeGroupsCount = [
    results.pages.length > 0,
    results.items.length > 0,
    categoryGroupCount > 0,
    results.articles.length > 0,
  ].filter(Boolean).length;

  const allScopeTabs: Array<{ id: SearchScope; label: string; count: number }> =
    [
      { id: 'all', label: dict.search.allTab, count: totalHits },
      { id: 'pages', label: dict.search.pagesTab, count: results.pages.length },
      {
        id: 'products',
        label: dict.search.productsTab,
        count: results.items.length,
      },
      {
        id: 'categories',
        label: isEn ? 'Categories & Types' : 'Danh mục & Loại tin',
        count: categoryGroupCount,
      },
      {
        id: 'articles',
        label: dict.search.articlesTab,
        count: results.articles.length,
      },
    ];
  const scopeTabs = allScopeTabs.filter(
    (tab) => tab.id === 'all' || tab.count > 0
  );

  const showPages =
    results.pages.length > 0 && (scope === 'all' || scope === 'pages');
  const showProducts =
    results.items.length > 0 && (scope === 'all' || scope === 'products');
  const showCategories =
    categoryGroupCount > 0 && (scope === 'all' || scope === 'categories');
  const showArticles =
    results.articles.length > 0 && (scope === 'all' || scope === 'articles');

  const fallbackQuickPages: SearchQuickPageDTO[] = [
    {
      id: 'fallback:contact',
      kind: 'contact',
      title: isEn ? 'Contact & Showroom' : 'Liên hệ & Showroom',
      subtitle: isEn ? 'Hotline, address & consultation' : 'Hotline, địa chỉ & tư vấn',
      href: '/contact',
      badge: isEn ? 'Contact' : 'Liên hệ',
    },
    {
      id: 'fallback:about',
      kind: 'about',
      title: isEn ? 'About Us' : 'Giới thiệu',
      subtitle: isEn ? 'Brand profile & showroom' : 'Hồ sơ thương hiệu & showroom',
      href: '/about',
      badge: isEn ? 'About' : 'Giới thiệu',
    },
    {
      id: 'fallback:products',
      kind: 'utility',
      title: isEn ? 'All Products' : 'Danh mục sản phẩm',
      subtitle: isEn ? 'Browse full catalog' : 'Khám phá toàn bộ sản phẩm',
      href: '/products',
      badge: isEn ? 'Catalog' : 'Sản phẩm',
    },
    {
      id: 'fallback:articles',
      kind: 'utility',
      title: isEn ? 'Journal & News' : 'Tin tức & Bài viết',
      subtitle: isEn ? 'All topics & formats' : 'Các chuyên mục & loại tin',
      href: '/articles',
      badge: isEn ? 'Journal' : 'Tin tức',
    },
  ];

  const displayedQuickPages =
    quickData.pages.length > 0 ? quickData.pages : fallbackQuickPages;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={dict.header.searchShortcut}
          title={dict.header.searchShortcut}
          className="size-8 text-text-secondary hover:text-foreground"
        >
          <Search className="size-4" aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl p-0 overflow-hidden gap-0">
        <DialogHeader className="sr-only">
          <DialogTitle>
            {mode === 'qr'
              ? isEn
                ? 'Upload QR code image'
                : 'Tải ảnh mã QR'
              : dict.common.search}
          </DialogTitle>
          <DialogDescription>{dict.search.placeholder}</DialogDescription>
        </DialogHeader>

        {mode === 'search' ? (
          <>
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-b border-border px-4 py-3 pr-12"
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
              <button
                type="button"
                onClick={() => {
                  resetQrState();
                  setMode('qr');
                }}
                title={
                  isEn ? 'Search by QR code image' : 'Tìm kiếm bằng ảnh mã QR'
                }
                aria-label={
                  isEn ? 'Search by QR code image' : 'Tìm kiếm bằng ảnh mã QR'
                }
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-subtle px-2.5 text-xs font-medium text-text-secondary transition-colors hover:border-primary hover:text-primary cursor-pointer shrink-0"
              >
                <QrCode className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">QR</span>
              </button>
            </form>

            {/* Compact Scope Filter Bar when searching and multiple groups match */}
            {trimmedQuery && activeGroupsCount > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border bg-subtle/40 px-4 py-2">
                {scopeTabs.map((tab) => {
                  const active = scope === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setScope(tab.id)}
                      className={cn(
                        'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                        active
                          ? 'border-primary/50 bg-elevated text-foreground'
                          : 'border-transparent bg-transparent text-text-secondary hover:bg-subtle hover:text-foreground'
                      )}
                    >
                      <span>{tab.label}</span>
                      <span className="font-mono text-[11px] text-text-muted tm-tabular">
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="max-h-[460px] overflow-y-auto p-3 space-y-4">
              {error ? (
                <p className="px-3 py-6 text-center text-sm text-status-danger">
                  {error}
                </p>
              ) : !trimmedQuery ? (
                <div className="px-1.5 py-1 space-y-5">
                  {/* Recent searches */}
                  {recent.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-1">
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
                      <div className="flex flex-wrap gap-1.5 px-1">
                        {recent.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => handleQueryChange(term)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/45 cursor-pointer"
                          >
                            <Clock
                              className="size-3 text-text-muted"
                              aria-hidden="true"
                            />
                            <span>{term}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick Access: Contact, About, Catalog, News, Order lookup */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <p className="text-xs font-medium text-text-muted">
                        {dict.search.quickAccess}
                      </p>
                      {quickLoading && (
                        <Loader2
                          className="size-3 animate-spin text-text-muted"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {displayedQuickPages.slice(0, 4).map((page) => (
                        <Link
                          key={page.id}
                          href={page.href}
                          onClick={() => setOpen(false)}
                          className="flex items-start gap-2.5 rounded-lg border border-border bg-elevated/60 px-3 py-2.5 transition-colors hover:border-primary/45 hover:bg-subtle/60"
                        >
                          <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-subtle">
                            <PageKindIcon kind={page.kind} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-foreground">
                              {page.title}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-text-muted">
                              {page.kind === 'contact' && page.meta?.phone
                                ? `${page.meta.phone} · ${page.subtitle}`
                                : page.subtitle}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>

                  {/* Product categories */}
                  {quickData.categories.length > 0 && (
                    <div className="space-y-2">
                      <p className="px-1 text-xs font-medium text-text-muted">
                        {dict.search.categoriesTab}
                      </p>
                      <div className="flex flex-wrap gap-1.5 px-1">
                        {quickData.categories.map((cat) => (
                          <Link
                            key={cat.id}
                            href={`/categories/${cat.slug}`}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle/70 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/45"
                          >
                            <FolderOpen
                              className="size-3.5 text-text-muted"
                              aria-hidden="true"
                            />
                            <span>{cat.name}</span>
                            {typeof cat.productCount === 'number' &&
                              cat.productCount > 0 && (
                                <span className="font-mono text-[11px] text-text-muted tm-tabular">
                                  {cat.productCount}
                                </span>
                              )}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Article categories & formats */}
                  {quickData.articleCategories.length > 0 && (
                    <div className="space-y-2">
                      <p className="px-1 text-xs font-medium text-text-muted">
                        {dict.search.articleCategoriesTab}
                      </p>
                      <div className="flex flex-wrap gap-1.5 px-1">
                        {quickData.articleCategories.map((topic) => (
                          <Link
                            key={topic.id}
                            href={topic.href}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle/70 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/45"
                          >
                            {topic.format ? (
                              <span className="text-primary">
                                <FormatIcon format={topic.format} />
                              </span>
                            ) : (
                              <Newspaper
                                className="size-3.5 text-text-muted"
                                aria-hidden="true"
                              />
                            )}
                            <span>{topic.label}</span>
                            {topic.count > 0 && (
                              <span className="font-mono text-[11px] text-text-muted tm-tabular">
                                {topic.count}
                              </span>
                            )}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* QR Upload trigger */}
                  <button
                    type="button"
                    onClick={() => {
                      resetQrState();
                      setMode('qr');
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-dashed border-border bg-subtle/50 px-3.5 py-3 text-left transition-colors hover:border-primary hover:bg-subtle cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-elevated text-primary border border-border">
                        <QrCode className="size-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground">
                          {isEn
                            ? 'Upload a QR code image'
                            : 'Tải ảnh mã QR để tra cứu nhanh'}
                        </p>
                        <p className="truncate text-[11px] text-text-muted">
                          {isEn
                            ? 'Look up products, SKUs, or promo codes from a photo'
                            : 'Nhận diện sản phẩm, mã SKU hoặc mã ưu đãi trực tiếp từ ảnh'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight
                      className="size-4 shrink-0 text-text-muted"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              ) : totalHits === 0 && !loading ? (
                <div className="px-3 py-8 text-center space-y-2">
                  <p className="text-sm text-text-secondary">
                    {dict.search.noResults} &ldquo;{trimmedQuery}&rdquo;.
                  </p>
                  <p className="text-xs text-text-muted">
                    {isEn
                      ? 'Try searching for a product, SKU, category, news format, "about", or "contact".'
                      : 'Thử tìm theo tên sản phẩm, SKU, danh mục, loại tin, "giới thiệu" hoặc "liên hệ".'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* 1. Pages & Contact / About */}
                  {showPages && (
                    <div className="space-y-1.5">
                      <p className="px-2.5 text-xs font-medium text-text-muted">
                        {dict.search.pagesTab} ({results.pages.length})
                      </p>
                      <div className="space-y-1.5">
                        {results.pages.map((page) => (
                          <Link
                            key={page.id}
                            href={page.href}
                            onClick={() => {
                              saveRecent(trimmedQuery);
                              setOpen(false);
                            }}
                            className="block rounded-lg border border-border bg-elevated/60 px-3 py-2.5 transition-colors hover:border-primary/45 hover:bg-subtle/60"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-2.5 min-w-0">
                                <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-subtle">
                                  <PageKindIcon kind={page.kind} />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-foreground">
                                    {page.title}
                                  </p>
                                  <p className="mt-0.5 line-clamp-1 text-xs text-text-secondary">
                                    {page.subtitle}
                                  </p>
                                </div>
                              </div>
                              <ArrowRight
                                className="mt-1 size-3.5 shrink-0 text-text-muted"
                                aria-hidden="true"
                              />
                            </div>

                            {page.kind === 'contact' && page.meta && (
                              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/70 pt-2 pl-9 text-[11px] text-text-muted">
                                {page.meta.phone && (
                                  <span className="inline-flex items-center gap-1 font-mono text-foreground">
                                    <Phone
                                      className="size-3 text-primary"
                                      aria-hidden="true"
                                    />
                                    {page.meta.phone}
                                  </span>
                                )}
                                {page.meta.email && (
                                  <span className="inline-flex items-center gap-1">
                                    <Mail
                                      className="size-3 text-primary"
                                      aria-hidden="true"
                                    />
                                    {page.meta.email}
                                  </span>
                                )}
                                {page.meta.address && (
                                  <span className="inline-flex items-center gap-1 truncate max-w-full">
                                    <MapPin
                                      className="size-3 shrink-0 text-primary"
                                      aria-hidden="true"
                                    />
                                    <span className="truncate">
                                      {page.meta.address}
                                    </span>
                                  </span>
                                )}
                              </div>
                            )}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 2. Products with lightweight thumb image */}
                  {showProducts && (
                    <div className="space-y-1">
                      <p className="px-2.5 text-xs font-medium text-text-muted">
                        {dict.search.productsTab} ({results.items.length})
                      </p>
                      <ul className="divide-y divide-border">
                        {results.items.map((item) => {
                          const thumbUrl = getSizedImageUrl(
                            item.thumbnail?.url,
                            'thumb'
                          );
                          return (
                            <li key={item.id}>
                              <Link
                                href={item.canonicalPath}
                                onClick={() => {
                                  saveRecent(trimmedQuery);
                                  setOpen(false);
                                }}
                                className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 transition-colors hover:bg-subtle"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="relative size-10 shrink-0 overflow-hidden rounded-md border border-border bg-subtle">
                                    {thumbUrl ? (
                                      <Image
                                        src={thumbUrl}
                                        alt={item.thumbnail.alt || item.name}
                                        fill
                                        sizes="40px"
                                        quality={65}
                                        loading="lazy"
                                        decoding="async"
                                        referrerPolicy="no-referrer"
                                        className="object-cover"
                                      />
                                    ) : (
                                      <div className="flex h-full w-full items-center justify-center text-text-muted">
                                        <Package
                                          className="size-4"
                                          aria-hidden="true"
                                        />
                                      </div>
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-foreground">
                                      <HighlightedText
                                        text={item.name}
                                        query={trimmedQuery}
                                      />
                                    </p>
                                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-text-muted">
                                      <span className="truncate">
                                        {item.category.name}
                                      </span>
                                      {item.sku && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <HighlightedText
                                            text={item.sku}
                                            query={trimmedQuery}
                                            className="font-mono shrink-0"
                                          />
                                        </>
                                      )}
                                    </p>
                                    {item.matchedHint && (
                                      <p className="mt-0.5 truncate text-[11px] font-medium text-primary">
                                        {item.matchedHint}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <div className="shrink-0 text-right">
                                  <PriceDisplay price={item.price} size="sm" />
                                </div>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {/* 3. Product Categories + Article Categories & News Formats */}
                  {showCategories && (
                    <div className="space-y-3">
                      {results.categories.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="px-2.5 text-xs font-medium text-text-muted">
                            {dict.search.categoriesTab} (
                            {results.categories.length})
                          </p>
                          <div className="flex flex-wrap gap-1.5 px-2.5">
                            {results.categories.map((cat) => (
                              <Link
                                key={cat.id}
                                href={`/categories/${cat.slug}`}
                                onClick={() => {
                                  saveRecent(trimmedQuery);
                                  setOpen(false);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50"
                              >
                                <FolderOpen
                                  className="size-3.5 text-primary"
                                  aria-hidden="true"
                                />
                                <span>{cat.name}</span>
                                {typeof cat.productCount === 'number' &&
                                  cat.productCount > 0 && (
                                    <span className="font-mono text-[11px] text-text-muted tm-tabular">
                                      {cat.productCount}
                                    </span>
                                  )}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}

                      {results.articleCategories.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="px-2.5 text-xs font-medium text-text-muted">
                            {dict.search.articleCategoriesTab} (
                            {results.articleCategories.length})
                          </p>
                          <div className="flex flex-wrap gap-1.5 px-2.5">
                            {results.articleCategories.map((topic) => (
                              <Link
                                key={topic.id}
                                href={topic.href}
                                onClick={() => {
                                  saveRecent(trimmedQuery);
                                  setOpen(false);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-subtle px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50"
                              >
                                {topic.format ? (
                                  <span className="text-primary">
                                    <FormatIcon format={topic.format} />
                                  </span>
                                ) : (
                                  <Layers
                                    className="size-3.5 text-primary"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>{topic.label}</span>
                                {topic.count > 0 && (
                                  <span className="font-mono text-[11px] text-text-muted tm-tabular">
                                    {topic.count}
                                  </span>
                                )}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 4. Articles */}
                  {showArticles && (
                    <div className="space-y-1">
                      <p className="px-2.5 text-xs font-medium text-text-muted">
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
                              className="flex items-center gap-3 rounded-lg px-2.5 py-2.5 transition-colors hover:bg-subtle"
                            >
                              <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-subtle text-primary">
                                <FormatIcon format={article.format} />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-foreground">
                                  <HighlightedText
                                    text={article.title}
                                    query={trimmedQuery}
                                  />
                                </p>
                                <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-text-muted">
                                  <span>
                                    {getFormatLabel(article.format, dict)}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate">
                                    {article.category}
                                  </span>
                                  {article.readingTimeMinutes && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="shrink-0">
                                        {article.readingTimeMinutes}{' '}
                                        {dict.common.minuteRead}
                                      </span>
                                    </>
                                  )}
                                </p>
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-subtle/60 px-4 py-2.5 text-xs text-text-muted">
              <button
                type="button"
                onClick={() => {
                  resetQrState();
                  setMode('qr');
                }}
                className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline cursor-pointer"
              >
                <QrCode className="size-3.5" aria-hidden="true" />
                <span>{isEn ? 'Upload QR image' : 'Tải ảnh mã QR'}</span>
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary cursor-pointer"
              >
                <span>{dict.search.enterHint}</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </>
        ) : (
          /* Embedded QR Image Upload Modal Form */
          <>
            <div className="flex items-center gap-2.5 border-b border-border px-4 py-3 pr-12">
              <button
                type="button"
                onClick={() => {
                  resetQrState();
                  setMode('search');
                }}
                aria-label={isEn ? 'Back to search' : 'Quay lại tìm kiếm'}
                className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary hover:bg-subtle hover:text-foreground cursor-pointer"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">
                  {isEn ? 'Upload QR Code Image' : 'Tải ảnh mã QR'}
                </p>
                <p className="truncate text-xs text-text-muted">
                  {isEn
                    ? 'Drop or choose a QR image to open a product or apply a voucher'
                    : 'Kéo thả hoặc chọn ảnh chứa mã QR để tra cứu sản phẩm hoặc mã ưu đãi'}
                </p>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleQrFile(e.target.files?.[0])}
                className="sr-only"
                id="search-modal-qr-upload"
              />

              <label
                htmlFor="search-modal-qr-upload"
                onDragOver={(e) => {
                  e.preventDefault();
                  setQrDragging(true);
                }}
                onDragLeave={() => setQrDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setQrDragging(false);
                  void handleQrFile(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  'flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors cursor-pointer',
                  qrDragging
                    ? 'border-primary bg-[var(--accent-selected)]'
                    : 'border-border bg-subtle/50 hover:border-primary/60 hover:bg-subtle'
                )}
              >
                {qrDecoding ? (
                  <>
                    <Loader2
                      className="size-8 animate-spin text-primary"
                      aria-hidden="true"
                    />
                    <p className="text-sm font-medium text-foreground">
                      {isEn ? 'Decoding QR image...' : 'Đang giải mã ảnh QR...'}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex size-12 items-center justify-center rounded-xl border border-border bg-elevated text-primary">
                      <ImageUp className="size-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-foreground">
                        {isEn
                          ? 'Click to select or drag QR image here'
                          : 'Nhấn để chọn ảnh hoặc kéo thả ảnh QR vào đây'}
                      </p>
                      <p className="text-xs text-text-muted">
                        {qrFileName
                          ? qrFileName
                          : isEn
                            ? 'PNG, JPG, WebP — processed locally in your browser'
                            : 'Hỗ trợ PNG, JPG, WebP — xử lý trực tiếp trên trình duyệt'}
                      </p>
                    </div>
                  </>
                )}
              </label>

              {qrError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3.5 py-3 text-xs text-status-danger"
                >
                  <AlertCircle
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{qrError}</span>
                </div>
              )}

              {qrResult && (
                <div className="rounded-xl border border-border bg-elevated p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-status-success">
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    <span>
                      {isEn ? 'QR code recognized' : 'Đã nhận diện mã QR'}
                    </span>
                  </div>

                  {qrResult.kind === 'product' && (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {qrResult.product.name}
                        </p>
                        <p className="text-xs text-text-muted">
                          {qrResult.product.category.name}
                          {qrResult.product.sku
                            ? ` · ${qrResult.product.sku}`
                            : ''}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          setOpen(false);
                          router.push(qrResult.product.canonicalPath);
                        }}
                      >
                        {isEn ? 'Open product' : 'Xem sản phẩm'}
                      </Button>
                    </div>
                  )}

                  {qrResult.kind === 'route' && (
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate font-mono text-xs text-text-secondary">
                        {qrResult.label}
                      </p>
                      <Button
                        size="sm"
                        onClick={() => {
                          setOpen(false);
                          router.push(qrResult.path);
                        }}
                      >
                        {isEn ? 'Open link' : 'Mở trang'}
                      </Button>
                    </div>
                  )}

                  {qrResult.kind === 'promo' && (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <Tag
                          className="size-4 text-primary shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate font-mono text-sm font-semibold text-foreground">
                          {qrResult.code}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          void applyPromo(qrResult.code);
                          setOpen(false);
                        }}
                      >
                        {isEn ? 'Apply voucher' : 'Áp dụng mã'}
                      </Button>
                    </div>
                  )}

                  {qrResult.kind === 'search' && (
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate font-mono text-xs text-text-secondary">
                        {qrResult.query}
                      </p>
                      <Button
                        size="sm"
                        onClick={() => {
                          setQuery(qrResult.query);
                          setMode('search');
                        }}
                      >
                        {isEn ? 'Search catalog' : 'Tìm trong danh mục'}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border bg-subtle/60 px-4 py-2.5 text-xs text-text-muted">
              <button
                type="button"
                onClick={() => {
                  resetQrState();
                  setMode('search');
                }}
                className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary cursor-pointer"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                <span>
                  {isEn ? 'Back to keyword search' : 'Quay lại tìm kiếm từ khóa'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="font-medium text-primary hover:underline cursor-pointer"
              >
                {isEn ? 'Choose image' : 'Chọn ảnh khác'}
              </button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
