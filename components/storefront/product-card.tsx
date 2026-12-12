'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowLeftRight, Box, Eye, Heart, ShoppingBag } from 'lucide-react';
import type { PublicProductCardDTO } from '@/lib/api/schemas';
import { ResponsiveImage } from '@/components/site/responsive-image';
import { PriceDisplay } from '@/components/site/price-display';
import { AvailabilityBadge } from '@/components/site/availability-badge';
import { useCart } from '@/components/commerce/cart-provider';
import { useCompare } from '@/components/storefront/compare-provider';
import { useQuickView } from '@/components/storefront/quick-view-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { SPRING_SNAPPY } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

export function ProductCard({
  product,
  compact = false,
  className,
}: {
  product: PublicProductCardDTO;
  compact?: boolean;
  className?: string;
}) {
  const { addItem, toggleWishlist, isWishlisted } = useCart();
  const { toggleCompare, isCompared } = useCompare();
  const { openQuickView } = useQuickView();
  const { dict, locale } = useLocale();
  const isEn = locale === 'en';

  const saved = isWishlisted(product.id);
  const compared = isCompared(product.id);
  const canQuickAdd =
    typeof product.price?.amount === 'number' &&
    product.price.amount > 0 &&
    product.availability !== 'out_of_stock';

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
        variantLabel: product.category.name,
        unitPrice: product.price.amount,
        thumbnailUrl: product.thumbnail.url ?? '',
        categoryName: product.category.name,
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

  return (
    <article
      className={cn(
        'group relative tm-bento-surface flex h-full flex-col overflow-hidden transition-colors duration-200 hover:border-primary/45',
        className
      )}
    >
      {/* Floating wishlist & compare buttons */}
      <div className="absolute right-6 top-6 z-10 flex flex-col gap-1.5">
        <motion.button
          type="button"
          whileTap={{ scale: 0.85 }}
          animate={saved ? { scale: [1, 1.24, 1] } : { scale: 1 }}
          transition={SPRING_SNAPPY}
          onClick={handleToggleWishlist}
          aria-label={
            saved ? dict.product.savedWishlist : dict.product.saveWishlist
          }
          aria-pressed={saved}
          className={cn(
            'inline-flex size-8 items-center justify-center rounded-lg border backdrop-blur-md transition-colors cursor-pointer',
            saved
              ? 'border-primary/40 bg-primary text-primary-foreground'
              : 'border-border bg-elevated/85 text-text-secondary hover:text-foreground'
          )}
        >
          <Heart
            className={cn('size-4', saved && 'fill-current')}
            aria-hidden="true"
          />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.85 }}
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
            'inline-flex size-8 items-center justify-center rounded-lg border backdrop-blur-md transition-colors cursor-pointer',
            compared
              ? 'border-primary/40 bg-primary text-primary-foreground'
              : 'border-border bg-elevated/85 text-text-secondary hover:text-foreground'
          )}
        >
          <ArrowLeftRight className="size-3.5" aria-hidden="true" />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.85 }}
          onClick={handleQuickView}
          title={isEn ? 'Quick view' : 'Xem nhanh'}
          aria-label={
            isEn ? `Quick view ${product.name}` : `Xem nhanh ${product.name}`
          }
          className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-elevated/85 text-text-secondary backdrop-blur-md transition-colors hover:text-foreground cursor-pointer"
        >
          <Eye className="size-3.5" aria-hidden="true" />
        </motion.button>
      </div>

      <Link
        href={product.canonicalPath}
        className="flex h-full flex-col focus-visible:outline-none"
      >
        <div className={cn(compact ? 'p-3 pb-0' : 'p-4 pb-0')}>
          <ResponsiveImage
            media={product.thumbnail}
            preset="card"
            aspectClass="aspect-[4/3]"
            caption={product.sku}
            className="group-hover:[&_img]:scale-[1.03]"
          />
        </div>

        <div
          className={cn(
            'flex flex-1 flex-col justify-between gap-4',
            compact ? 'p-3 pt-3' : 'p-4 pt-4'
          )}
        >
          <div className="space-y-1.5">
            {/* Zero-pill unboxed metadata line */}
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-text-muted">
              <span className="truncate">{product.category.name}</span>
              {product.highlightLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-text-secondary">
                    {product.highlightLabel}
                  </span>
                </>
              )}
              {product.hasModel3d && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className="inline-flex items-center gap-0.5 font-mono font-medium text-primary"
                    title="Hỗ trợ xem mô hình 3D 360°"
                  >
                    <Box className="size-3" aria-hidden="true" />
                    <span>3D</span>
                  </span>
                </>
              )}
            </p>

            <h3 className="text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-primary line-clamp-2">
              {product.name}
            </h3>

            {product.matchedHint && (
              <p className="truncate text-xs font-medium text-primary">
                {product.matchedHint}
              </p>
            )}

            {!compact && product.shortDescription && (
              <p className="text-sm leading-relaxed text-text-secondary line-clamp-2">
                {product.shortDescription}
              </p>
            )}
          </div>

          <div className="space-y-3 border-t border-border pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <PriceDisplay price={product.price} size="sm" />
              <AvailabilityBadge status={product.availability} />
            </div>

            {canQuickAdd && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handleQuickAdd}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-subtle/80 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground cursor-pointer"
              >
                <ShoppingBag className="size-3.5" aria-hidden="true" />
                <span>{dict.product.quickAdd}</span>
              </motion.button>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
}
