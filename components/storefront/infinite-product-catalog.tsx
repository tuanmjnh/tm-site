'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { CheckCircle2, ChevronDown, Loader2, RefreshCw } from 'lucide-react';
import type {
  PublicProductCardDTO,
  PublicProductListResponseDTO,
} from '@/lib/api/schemas';
import {
  encodeAttrFilter,
  type AttributeFilterPair,
} from '@/lib/storefront/catalog-filters';
import { ProductGrid } from '@/components/storefront/product-grid';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/components/i18n/locale-provider';

export interface ProductCatalogQueryParams {
  q?: string;
  category?: string;
  availability?: string;
  minPrice?: number;
  maxPrice?: number;
  attrs?: AttributeFilterPair[];
  sort?: string;
}

function buildProductsApiUrl(
  base: ProductCatalogQueryParams,
  page: number,
  limit: number,
  locale: string
): string {
  const qs = new URLSearchParams();
  if (base.q) qs.set('q', base.q);
  if (base.category) qs.set('category', base.category);
  if (base.availability) qs.set('availability', base.availability);
  if (typeof base.minPrice === 'number' && base.minPrice > 0) {
    qs.set('minPrice', String(base.minPrice));
  }
  if (typeof base.maxPrice === 'number' && base.maxPrice > 0) {
    qs.set('maxPrice', String(base.maxPrice));
  }
  if (base.attrs && base.attrs.length > 0) {
    for (const pair of base.attrs) {
      qs.append('attr', encodeAttrFilter(pair.key, pair.value));
    }
  }
  if (base.sort) qs.set('sort', base.sort);
  qs.set('page', String(page));
  qs.set('limit', String(limit));
  qs.set('locale', locale);
  return `/api/v1/public/products?${qs.toString()}`;
}

function mergeUniqueProducts(
  existing: PublicProductCardDTO[],
  incoming: PublicProductCardDTO[]
): PublicProductCardDTO[] {
  const seen = new Set(existing.map((p) => p.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export function InfiniteProductCatalog({
  initialItems,
  initialPage,
  totalPages,
  total,
  limit = 9,
  queryParams,
  columns = 3,
}: {
  initialItems: PublicProductCardDTO[];
  initialPage: number;
  totalPages: number;
  total: number;
  limit?: number;
  queryParams: ProductCatalogQueryParams;
  columns?: 2 | 3;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [items, setItems] = React.useState<PublicProductCardDTO[]>(initialItems);
  const [loadedPage, setLoadedPage] = React.useState(initialPage);
  const [knownTotalPages, setKnownTotalPages] = React.useState(totalPages);
  const [knownTotal, setKnownTotal] = React.useState(total);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const sentinelRef = React.useRef<HTMLDivElement | null>(null);
  const loadingRef = React.useRef(false);
  const abortRef = React.useRef<AbortController | null>(null);

  const hasMore = loadedPage < knownTotalPages;
  const remaining = Math.max(0, knownTotal - items.length);
  const progressPct =
    knownTotal > 0 ? Math.min(100, Math.round((items.length / knownTotal) * 100)) : 100;

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const loadNextPage = React.useCallback(async () => {
    if (loadingRef.current || loadedPage >= knownTotalPages) return;
    loadingRef.current = true;
    setLoadingMore(true);
    setErrorMessage(null);

    const nextPage = loadedPage + 1;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const url = buildProductsApiUrl(queryParams, nextPage, limit, locale);
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as PublicProductListResponseDTO;
      if (controller.signal.aborted) return;

      const incoming = Array.isArray(data.items) ? data.items : [];
      setItems((prev) => mergeUniqueProducts(prev, incoming));
      setLoadedPage(nextPage);
      if (typeof data.totalPages === 'number') {
        setKnownTotalPages(data.totalPages);
      }
      if (typeof data.total === 'number') {
        setKnownTotal(data.total);
      }
    } catch {
      if (controller.signal.aborted) return;
      setErrorMessage(
        isEn
          ? 'Could not load more products. Please try again.'
          : 'Không thể tải thêm sản phẩm. Vui lòng thử lại.'
      );
    } finally {
      if (!controller.signal.aborted) {
        loadingRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [loadedPage, knownTotalPages, queryParams, limit, locale, isEn]);

  React.useEffect(() => {
    if (!hasMore || errorMessage) return;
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
  }, [hasMore, errorMessage, loadNextPage]);

  function buildPageHref(targetPage: number) {
    const next = new URLSearchParams(searchParams.toString());
    if (targetPage <= 1) {
      next.delete('page');
    } else {
      next.set('page', String(targetPage));
    }
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }

  return (
    <div className="space-y-8">
      <ProductGrid products={items} columns={columns} />

      {/* Progress & Infinite Scroll Footer */}
      {knownTotalPages > 1 || initialPage > 1 ? (
        <div className="flex flex-col items-center gap-4 border-t border-border pt-6">
          <div className="flex w-full max-w-xs flex-col items-center gap-2">
            <p className="text-xs text-text-muted tm-tabular">
              {isEn
                ? `Showing ${items.length} of ${knownTotal} products`
                : `Đang hiển thị ${items.length} / ${knownTotal} sản phẩm`}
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

          {errorMessage && (
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-lg border border-status-danger/35 bg-[var(--status-danger-surface)] px-4 py-2.5 text-xs text-foreground">
              <span>{errorMessage}</span>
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
              className="flex flex-col items-center justify-center gap-2 py-2"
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
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    <span>
                      {isEn ? 'Loading more products...' : 'Đang tải thêm sản phẩm...'}
                    </span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="size-4" aria-hidden="true" />
                    <span>
                      {remaining > 0
                        ? isEn
                          ? `Load more (${remaining} left)`
                          : `Tải thêm sản phẩm (còn ${remaining})`
                        : isEn
                          ? 'Load more products'
                          : 'Tải thêm sản phẩm'}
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
              <CheckCircle2 className="size-3.5 text-status-success" aria-hidden="true" />
              <span>
                {isEn
                  ? `You've viewed all ${knownTotal} products`
                  : `Đã hiển thị toàn bộ ${knownTotal} sản phẩm`}
              </span>
            </p>
          )}

          {/* Crawlable SEO pagination links */}
          <nav
            aria-label={isEn ? 'Product pagination links' : 'Liên kết phân trang sản phẩm'}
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
      ) : null}
    </div>
  );
}
