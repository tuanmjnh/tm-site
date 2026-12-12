'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeftRight, Clock, Trash2 } from 'lucide-react';
import {
  clearRecentlyViewed,
  recordRecentlyViewed,
  useRecentlyViewed,
  type RecentlyViewedItem,
} from '@/components/storefront/recently-viewed-store';
import { useCompare } from '@/components/storefront/compare-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { cn } from '@/lib/utils';

export function RecentlyViewedTracker({
  item,
}: {
  item: Omit<RecentlyViewedItem, 'viewedAt'>;
}) {
  const {
    id,
    slug,
    sku,
    name,
    categoryName,
    thumbnailUrl,
    priceAmount,
    currency,
    canonicalPath,
  } = item;

  React.useEffect(() => {
    recordRecentlyViewed({
      id,
      slug,
      sku,
      name,
      categoryName,
      thumbnailUrl,
      priceAmount,
      currency,
      canonicalPath,
    });
  }, [
    id,
    slug,
    sku,
    name,
    categoryName,
    thumbnailUrl,
    priceAmount,
    currency,
    canonicalPath,
  ]);

  return null;
}

function formatRecentPrice(
  amount: number | undefined,
  currency: string | undefined,
  isEn: boolean
): string {
  if (typeof amount !== 'number' || amount <= 0) {
    return isEn ? 'Request quote' : 'Liên hệ báo giá';
  }
  const cur = (currency || 'VND').toUpperCase();
  if (cur === 'VND') {
    return `${amount.toLocaleString(isEn ? 'en-US' : 'vi-VN')} ₫`;
  }
  return `${amount.toLocaleString(isEn ? 'en-US' : 'vi-VN')} ${cur}`;
}

export function RecentlyViewedStrip({
  excludeProductId,
  maxVisible = 4,
  className,
}: {
  excludeProductId?: string;
  maxVisible?: number;
  className?: string;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const items = useRecentlyViewed();
  const { isCompared, toggleCompare } = useCompare();

  const visibleItems = React.useMemo(
    () =>
      items
        .filter((entry) => entry.id !== excludeProductId)
        .slice(0, maxVisible),
    [items, excludeProductId, maxVisible]
  );

  if (visibleItems.length === 0) return null;

  return (
    <section
      aria-label={isEn ? 'Recently viewed products' : 'Sản phẩm đã xem gần đây'}
      className={cn('border-t border-border pt-10 space-y-5', className)}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-xs font-medium text-text-muted">
            <Clock className="size-3.5" aria-hidden="true" />
            <span>{isEn ? 'Browsing history' : 'Lịch sử xem gần đây'}</span>
          </p>
          <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {isEn ? 'Recently viewed' : 'Sản phẩm bạn vừa xem'}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => clearRecentlyViewed()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-text-muted transition-colors hover:border-border-strong hover:text-foreground cursor-pointer whitespace-nowrap"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
          <span>{isEn ? 'Clear history' : 'Xóa lịch sử'}</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {visibleItems.map((entry) => {
          const compared = isCompared(entry.id);
          return (
            <article
              key={entry.id}
              className="group relative tm-bento-surface flex flex-col overflow-hidden transition-colors duration-200 hover:border-primary/45"
            >
              <button
                type="button"
                onClick={() =>
                  toggleCompare({
                    id: entry.id,
                    slug: entry.slug,
                    name: entry.name,
                    sku: entry.sku,
                    thumbnailUrl: entry.thumbnailUrl,
                    priceAmount: entry.priceAmount,
                    currency: entry.currency,
                    categoryName: entry.categoryName,
                    canonicalPath: entry.canonicalPath,
                  })
                }
                title={
                  compared
                    ? isEn
                      ? 'Remove from comparison'
                      : 'Bỏ khỏi so sánh'
                    : isEn
                      ? 'Compare specs'
                      : 'So sánh thông số'
                }
                aria-label={
                  compared
                    ? isEn
                      ? `Remove ${entry.name} from comparison`
                      : `Bỏ ${entry.name} khỏi so sánh`
                    : isEn
                      ? `Compare ${entry.name}`
                      : `Thêm ${entry.name} vào so sánh`
                }
                aria-pressed={compared}
                className={cn(
                  'absolute right-3 top-3 z-10 inline-flex size-7 items-center justify-center rounded-md border backdrop-blur-md transition-colors cursor-pointer',
                  compared
                    ? 'border-primary/40 bg-primary text-primary-foreground'
                    : 'border-border bg-elevated/85 text-text-secondary hover:text-foreground'
                )}
              >
                <ArrowLeftRight className="size-3.5" aria-hidden="true" />
              </button>

              <Link
                href={entry.canonicalPath}
                className="flex flex-1 flex-col focus-visible:outline-none"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-subtle border-b border-border">
                  {entry.thumbnailUrl ? (
                    <Image
                      src={entry.thumbnailUrl}
                      alt={entry.name}
                      fill
                      sizes="(max-width: 768px) 50vw, 25vw"
                      referrerPolicy="no-referrer"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center px-3 text-center text-xs text-text-muted">
                      {entry.categoryName}
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                  <div className="space-y-1">
                    <p className="truncate text-[11px] text-text-muted">
                      {entry.categoryName}
                      {entry.sku ? ` · ${entry.sku}` : ''}
                    </p>
                    <h3 className="text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary line-clamp-2">
                      {entry.name}
                    </h3>
                  </div>

                  <p className="font-mono text-xs font-semibold text-foreground tm-tabular">
                    {formatRecentPrice(entry.priceAmount, entry.currency, isEn)}
                  </p>
                </div>
              </Link>
            </article>
          );
        })}
      </div>
    </section>
  );
}
