'use client';

import Link from 'next/link';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Box,
  Eye,
  Heart,
  Layers,
  ShoppingBag,
} from 'lucide-react';
import type { PublicProductCardDTO } from '@/lib/api/schemas';
import type { CatalogViewMode } from '@/components/storefront/catalog-view-context';
import { ResponsiveImage } from '@/components/site/responsive-image';
import { PriceDisplay } from '@/components/site/price-display';
import { AvailabilityBadge } from '@/components/site/availability-badge';
import { ShareMenu } from '@/components/site/share-menu';
import { useCart } from '@/components/commerce/cart-provider';
import { useCompare } from '@/components/storefront/compare-provider';
import { useQuickView } from '@/components/storefront/quick-view-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { formatCurrency } from '@/lib/i18n/formatters';
import { formatProductTagLabel } from '@/lib/storefront/display-labels';
import { cn } from '@/lib/utils';

export function ProductCard({
  product,
  compact = false,
  layout = 'grid',
  className,
}: {
  product: PublicProductCardDTO;
  compact?: boolean;
  layout?: CatalogViewMode;
  className?: string;
}) {
  const { addItem, toggleWishlist, isWishlisted } = useCart();
  const { toggleCompare, isCompared } = useCompare();
  const { openQuickView } = useQuickView();
  const { dict, locale } = useLocale();
  const isEn = locale === 'en';

  const isCompact = compact || layout === 'compact';
  const isList = layout === 'list';
  const saved = isWishlisted(product.id);
  const compared = isCompared(product.id);
  const canQuickAdd =
    typeof product.price?.amount === 'number' &&
    product.price.amount > 0 &&
    product.availability !== 'out_of_stock';

  const variantCount = product.variantCount ?? 0;
  const localizedTag = product.highlightLabel
    ? formatProductTagLabel(product.highlightLabel, locale)
    : '';
  const priceRangeText =
    product.priceRange && product.priceRange.max > product.priceRange.min
      ? `${formatCurrency(product.priceRange.min, product.priceRange.currency, locale)} – ${formatCurrency(product.priceRange.max, product.priceRange.currency, locale)}`
      : null;

  function handleQuickAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!canQuickAdd || !product.price?.amount) return;
    void addItem(
      {
        productId: product.id,
        slug: product.slug,
        sku: product.sku ?? product.slug,
        name: product.name,
        variantLabel:
          product.variantPreviewLabels?.[0] || product.category.name,
        unitPrice: product.price.amount,
        thumbnailUrl: product.thumbnail.url ?? '',
        categoryName: product.category.name,
        ...(typeof product.stock === 'number' ? { maxStock: product.stock } : {}),
      },
      1,
      { openDrawer: true }
    );
  }

  function handleToggleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    void toggleWishlist({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price?.amount ?? 0,
      thumbnailUrl: product.thumbnail.url ?? '',
      categoryName: product.category.name,
    });
  }

  function handleToggleCompare(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    toggleCompare({
      id: product.id,
      slug: product.slug,
      name: product.name,
      sku: product.sku,
      thumbnailUrl: product.thumbnail.url,
      priceAmount: product.price?.amount,
      currency: product.price?.currency,
      categoryName: product.category.name,
      canonicalPath: product.canonicalPath,
    });
  }

  function handleQuickView(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    openQuickView(product);
  }

  if (isList) {
    return (
      <article
        className={cn(
          'group tm-bento-surface overflow-hidden transition-colors duration-200 hover:border-primary/45',
          className
        )}
      >
        <div className="flex flex-col sm:flex-row sm:items-stretch">
          <Link
            href={product.canonicalPath}
            className="block p-3 sm:p-4 sm:w-56 md:w-64 shrink-0 focus-visible:outline-none"
          >
            <ResponsiveImage
              media={product.thumbnail}
              preset="card"
              aspectClass="aspect-[4/3]"
              caption={product.sku}
              className=""
            />
          </Link>

          <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:py-4 sm:pl-1 sm:pr-5">
            <div className="space-y-2">
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-text-muted">
                <span>{product.category.name}</span>
                {product.sku && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-text-secondary">
                      {product.sku}
                    </span>
                  </>
                )}
                {localizedTag && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-text-secondary">
                      {localizedTag}
                    </span>
                  </>
                )}
                {variantCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-text-secondary tm-tabular">
                      <Layers className="size-3 text-primary" aria-hidden="true" />
                      <span>
                        {variantCount}{' '}
                        {isEn
                          ? variantCount === 1
                            ? 'variant'
                            : 'variants'
                          : 'phiên bản'}
                      </span>
                    </span>
                  </>
                )}
                {product.hasModel3d && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 font-mono font-medium text-primary">
                      <Box className="size-3" aria-hidden="true" />
                      <span>3D</span>
                    </span>
                  </>
                )}
              </p>

              <Link
                href={product.canonicalPath}
                className="block focus-visible:outline-none"
              >
                <h3 className="text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-primary sm:text-lg">
                  {product.name}
                </h3>
              </Link>

              {product.matchedHint && (
                <p className="text-xs font-medium text-primary">
                  {product.matchedHint}
                </p>
              )}

              {product.shortDescription && (
                <p className="text-sm leading-relaxed text-text-secondary line-clamp-2">
                  {product.shortDescription}
                </p>
              )}

              {product.variantPreviewLabels &&
                product.variantPreviewLabels.length > 0 && (
                  <p className="text-xs text-text-muted">
                    <span className="font-medium text-text-secondary">
                      {isEn ? 'Options:' : 'Phiên bản:'}
                    </span>{' '}
                    {product.variantPreviewLabels.join(' · ')}
                    {variantCount > product.variantPreviewLabels.length
                      ? ` (+${variantCount - product.variantPreviewLabels.length})`
                      : ''}
                  </p>
                )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <PriceDisplay price={product.price} size="md" />
                {priceRangeText && (
                  <span className="font-mono text-[11px] text-text-muted tm-tabular">
                    ({priceRangeText})
                  </span>
                )}
                <AvailabilityBadge status={product.availability} />
                {typeof product.stock === 'number' &&
                  product.stock > 0 &&
                  product.availability !== 'out_of_stock' && (
                    <span className="font-mono text-[11px] text-text-muted tm-tabular">
                      · {product.stock} {product.uom || (isEn ? 'pcs' : 'sp')}
                    </span>
                  )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleQuickView}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-elevated px-2.5 text-xs font-medium text-text-secondary transition-colors hover:border-primary/45 hover:text-foreground cursor-pointer whitespace-nowrap"
                >
                  <Eye className="size-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Quick view' : 'Xem nhanh'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleCompare}
                  aria-pressed={compared}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                    compared
                      ? 'border-primary bg-[var(--accent-selected)] text-primary'
                      : 'border-border bg-elevated text-text-secondary hover:border-primary/45 hover:text-foreground'
                  )}
                >
                  <ArrowLeftRight className="size-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">
                    {compared
                      ? isEn
                        ? 'Comparing'
                        : 'Đang so sánh'
                      : isEn
                        ? 'Compare'
                        : 'So sánh'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleWishlist}
                  aria-label={
                    saved ? dict.product.savedWishlist : dict.product.saveWishlist
                  }
                  aria-pressed={saved}
                  className={cn(
                    'inline-flex size-8 items-center justify-center rounded-lg border transition-colors cursor-pointer',
                    saved
                      ? 'border-primary/40 bg-primary text-primary-foreground'
                      : 'border-border bg-elevated text-text-secondary hover:text-foreground'
                  )}
                >
                  <Heart
                    className={cn('size-3.5', saved && 'fill-current')}
                    aria-hidden="true"
                  />
                </button>

                <ShareMenu
                  variant="icon"
                  title={product.name}
                  description={product.shortDescription || product.category.name}
                  path={product.canonicalPath}
                  imageUrl={product.thumbnail.url}
                  triggerClassName="shadow-none bg-elevated"
                />

                {canQuickAdd ? (
                  <button
                    type="button"
                    onClick={handleQuickAdd}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
                  >
                    <ShoppingBag className="size-3.5" aria-hidden="true" />
                    <span>{dict.product.quickAdd}</span>
                  </button>
                ) : (
                  <Link
                    href={product.canonicalPath}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-subtle px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/45 whitespace-nowrap"
                  >
                    <span>{isEn ? 'Details' : 'Chi tiết'}</span>
                    <ArrowUpRight
                      className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className={cn(
        'group relative tm-bento-surface flex h-full flex-col overflow-hidden transition-colors duration-200 hover:border-primary/45',
        className
      )}
    >
      {/* Floating wishlist, compare & quick view buttons */}
      <div
        className={cn(
          'absolute z-20 flex flex-col gap-1.5 pointer-events-auto',
          isCompact ? 'right-4 top-4' : 'right-6 top-6'
        )}
      >
        <button
          type="button"
          onClick={handleToggleWishlist}
          title={
            saved ? dict.product.savedWishlist : dict.product.saveWishlist
          }
          aria-label={
            saved ? dict.product.savedWishlist : dict.product.saveWishlist
          }
          aria-pressed={saved}
          className={cn(
            'inline-flex size-8 items-center justify-center rounded-lg border backdrop-blur-md shadow-xs transition-all duration-150 active:scale-90 cursor-pointer',
            saved
              ? 'border-primary/60 bg-primary text-primary-foreground ring-2 ring-primary/25'
              : 'border-border bg-elevated/90 text-text-secondary hover:border-primary/45 hover:text-foreground'
          )}
        >
          <Heart
            className={cn('size-4', saved && 'fill-current')}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={handleToggleCompare}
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
                ? `Remove ${product.name} from comparison`
                : `Bỏ ${product.name} khỏi so sánh`
              : isEn
                ? `Compare ${product.name}`
                : `Thêm ${product.name} vào so sánh`
          }
          aria-pressed={compared}
          className={cn(
            'inline-flex size-8 items-center justify-center rounded-lg border backdrop-blur-md shadow-xs transition-all duration-150 active:scale-90 cursor-pointer',
            compared
              ? 'border-primary/60 bg-primary text-primary-foreground ring-2 ring-primary/25'
              : 'border-border bg-elevated/90 text-text-secondary hover:border-primary/45 hover:text-foreground'
          )}
        >
          <ArrowLeftRight className="size-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={handleQuickView}
          title={isEn ? 'Quick view' : 'Xem nhanh'}
          aria-label={
            isEn ? `Quick view ${product.name}` : `Xem nhanh ${product.name}`
          }
          className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-elevated/90 text-text-secondary backdrop-blur-md shadow-xs transition-all duration-150 hover:border-primary/45 hover:text-foreground active:scale-90 cursor-pointer"
        >
          <Eye className="size-3.5" aria-hidden="true" />
        </button>

        <ShareMenu
          variant="icon"
          title={product.name}
          description={product.shortDescription || product.category.name}
          path={product.canonicalPath}
          imageUrl={product.thumbnail.url}
          triggerClassName="shadow-xs active:scale-90"
        />
      </div>

      <Link
        href={product.canonicalPath}
        className="flex h-full flex-col focus-visible:outline-none"
      >
        <div className={cn(isCompact ? 'p-3 pb-0' : 'p-4 pb-0')}>
          <ResponsiveImage
            media={product.thumbnail}
            preset="card"
            aspectClass="aspect-[4/3]"
            caption={product.sku}
            className=""
          />
        </div>

        <div
          className={cn(
            'flex flex-1 flex-col',
            isCompact ? 'p-3' : 'p-4'
          )}
        >
          <div className="space-y-1.5">
            {/* Zero-pill unboxed metadata line */}
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-text-muted">
              <span className="truncate">{product.category.name}</span>
              {localizedTag && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate text-text-secondary">
                    {localizedTag}
                  </span>
                </>
              )}
              {variantCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5 text-text-secondary tm-tabular">
                    <Layers className="size-3 text-primary" aria-hidden="true" />
                    <span>
                      {variantCount} {isEn ? 'opts' : 'phiên bản'}
                    </span>
                  </span>
                </>
              )}
              {product.hasModel3d && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className="inline-flex items-center gap-0.5 font-mono font-medium text-primary"
                    title={
                      isEn ? '360° 3D model supported' : 'Hỗ trợ xem mô hình 3D 360°'
                    }
                  >
                    <Box className="size-3" aria-hidden="true" />
                    <span>3D</span>
                  </span>
                </>
              )}
            </p>

            <h3
              className={cn(
                'font-semibold leading-snug text-foreground transition-colors group-hover:text-primary line-clamp-2',
                isCompact ? 'text-sm' : 'text-base'
              )}
            >
              {product.name}
            </h3>

            {product.matchedHint && (
              <p className="truncate text-xs font-medium text-primary">
                {product.matchedHint}
              </p>
            )}

            {!isCompact && product.shortDescription && (
              <p className="text-sm leading-relaxed text-text-secondary line-clamp-2">
                {product.shortDescription}
              </p>
            )}
          </div>
        </div>
      </Link>

      <div
        className={cn(
          'mt-auto space-y-2.5 border-t border-border pt-3',
          isCompact ? 'px-3 pb-3' : 'px-4 pb-4'
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href={product.canonicalPath} className="space-y-0.5 focus-visible:outline-none">
            <PriceDisplay price={product.price} size="sm" />
            {!isCompact && priceRangeText && (
              <p className="font-mono text-[11px] text-text-muted tm-tabular">
                {isEn ? 'Range:' : 'Khoảng:'} {priceRangeText}
              </p>
            )}
          </Link>
          <AvailabilityBadge status={product.availability} />
        </div>

        {canQuickAdd && (
          <button
            type="button"
            onClick={handleQuickAdd}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-subtle/80 px-3 py-2 text-xs font-medium text-foreground transition-all duration-150 hover:border-primary hover:bg-primary hover:text-primary-foreground active:scale-[0.98] cursor-pointer"
          >
            <ShoppingBag className="size-3.5" aria-hidden="true" />
            <span>{dict.product.quickAdd}</span>
          </button>
        )}
      </div>
    </article>
  );
}
