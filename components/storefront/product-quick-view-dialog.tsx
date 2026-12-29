'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Box,
  Heart,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import type {
  PublicProductCardDTO,
  PublicProductDetailDTO,
} from '@/lib/api/schemas';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ResponsiveImage } from '@/components/site/responsive-image';
import { PriceDisplay } from '@/components/site/price-display';
import { AvailabilityBadge } from '@/components/site/availability-badge';
import { useCart } from '@/components/commerce/cart-provider';
import { useCompare } from '@/components/storefront/compare-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { formatCurrency } from '@/lib/i18n/formatters';
import { getSizedImageUrl } from '@/lib/media/image-sizing';
import {
  formatAttributeKeyLabel,
  formatVariantAttributesInline,
} from '@/lib/storefront/display-labels';
import {
  LOW_STOCK_THRESHOLD,
  MAX_CART_ITEM_QTY,
  normalizeMaxOrderQuantity,
} from '@/lib/commerce/inventory';
import { cn } from '@/lib/utils';

interface QuickViewBodyProps {
  card: PublicProductCardDTO;
  onClose: () => void;
}

function ProductQuickViewBody({ card, onClose }: QuickViewBodyProps) {
  const { locale, dict } = useLocale();
  const isEn = locale === 'en';
  const { addItem, toggleWishlist, isWishlisted } = useCart();
  const { toggleCompare, isCompared } = useCompare();

  const requestKey = `${card.slug}::${locale}`;
  const [loadedState, setLoadedState] = React.useState<{
    key: string;
    detail: PublicProductDetailDTO | null;
    failed: boolean;
  }>({ key: '', detail: null, failed: false });

  const [selectedVariantId, setSelectedVariantId] = React.useState<string | null>(
    null
  );
  const [imageSelection, setImageSelection] = React.useState<{
    variantUrl: string | undefined;
    index: number;
  } | null>(null);
  const [quantity, setQuantity] = React.useState(1);

  React.useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetch(
      `/api/v1/public/products/${encodeURIComponent(card.slug)}?locale=${locale}`,
      { signal: controller.signal }
    )
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('HTTP'))))
      .then((data: PublicProductDetailDTO) => {
        if (!active) return;
        setLoadedState({ key: requestKey, detail: data, failed: false });
      })
      .catch(() => {
        if (!active || controller.signal.aborted) return;
        setLoadedState({ key: requestKey, detail: null, failed: true });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [card.slug, locale, requestKey]);

  const loading = loadedState.key !== requestKey;
  const detail = loadedState.key === requestKey ? loadedState.detail : null;

  const variants = React.useMemo(() => detail?.variants ?? [], [detail]);
  const effectiveVariant =
    variants.find((v) => v.id === selectedVariantId) ?? variants[0] ?? null;

  const galleryImages = React.useMemo(() => {
    const raw =
      detail && detail.gallery.length > 0
        ? detail.gallery
        : [detail?.thumbnail ?? card.thumbnail];
    return raw.slice(0, 6);
  }, [detail, card.thumbnail]);

  const focusedVariantUrl = effectiveVariant?.thumbnail?.url;
  const focusedMatchIndex = React.useMemo(() => {
    if (!focusedVariantUrl) return 0;
    const idx = galleryImages.findIndex((img) => img.url === focusedVariantUrl);
    return idx >= 0 ? idx : 0;
  }, [focusedVariantUrl, galleryImages]);

  const activeImageIndex =
    imageSelection &&
    imageSelection.variantUrl === focusedVariantUrl &&
    imageSelection.index >= 0 &&
    imageSelection.index < galleryImages.length
      ? imageSelection.index
      : focusedMatchIndex;

  const activeMedia =
    galleryImages[activeImageIndex] ?? galleryImages[0] ?? card.thumbnail;

  const displayName = detail?.name ?? card.name;
  const displayCategory = detail?.category ?? card.category;
  const displaySku = effectiveVariant?.sku ?? detail?.sku ?? card.sku ?? card.slug;
  const displayBarcode = effectiveVariant?.barcode ?? detail?.barcode ?? card.barcode;
  const displayPrice = effectiveVariant?.price ?? detail?.price ?? card.price;
  const displayAvailability =
    effectiveVariant?.availability ??
    detail?.availability ??
    card.availability;
  const displayStock = effectiveVariant?.stock ?? detail?.stock ?? card.stock;
  const displayUom = detail?.uom ?? card.uom;
  const displayDescription =
    detail?.shortDescription ?? card.shortDescription;
  const unitPrice = displayPrice?.amount ?? 0;
  const maxPurchasableQty =
    typeof displayStock === 'number'
      ? normalizeMaxOrderQuantity(displayStock, MAX_CART_ITEM_QTY)
      : MAX_CART_ITEM_QTY;
  const effectiveQuantity =
    maxPurchasableQty > 0
      ? Math.max(1, Math.min(quantity, maxPurchasableQty))
      : 1;
  const isLowStock =
    typeof displayStock === 'number' &&
    displayStock > 0 &&
    displayStock <= LOW_STOCK_THRESHOLD;
  const canPurchase =
    unitPrice > 0 &&
    displayAvailability !== 'out_of_stock' &&
    maxPurchasableQty > 0;
  const has3d = Boolean(detail?.model3d?.url || card.hasModel3d);
  const keySpecs = (detail?.attributes ?? []).slice(0, 4);

  const saved = isWishlisted(card.id);
  const compared = isCompared(card.id);

  async function handleAddToCart() {
    if (!canPurchase) return;
    await addItem(
      {
        productId: card.id,
        slug: card.slug,
        sku: displaySku,
        name: displayName,
        variantLabel: effectiveVariant?.label ?? displayCategory.name,
        unitPrice,
        thumbnailUrl:
          effectiveVariant?.thumbnail?.url ??
          activeMedia.url ??
          card.thumbnail.url ??
          '',
        categoryName: displayCategory.name,
        ...(typeof displayStock === 'number' ? { maxStock: maxPurchasableQty } : {}),
      },
      effectiveQuantity,
      { openDrawer: true }
    );
    onClose();
  }

  const contactHref = `/contact?product=${encodeURIComponent(
    displaySku ? `${displayName} (${displaySku})` : displayName
  )}&slug=${encodeURIComponent(card.slug)}`;

  return (
    <div className="grid grid-cols-1 md:grid-cols-12">
      {/* Left column: Visual gallery */}
      <div className="flex flex-col gap-3 border-b border-border bg-subtle/40 p-5 md:col-span-6 md:border-b-0 md:border-r">
        <ResponsiveImage
          media={activeMedia}
          preset="detail"
          aspectClass="aspect-[4/3]"
          caption={
            effectiveVariant?.label
              ? `${displaySku} · ${effectiveVariant.label}`
              : displaySku
          }
          priority
        />

        {galleryImages.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {galleryImages.map((img, idx) => {
              const selected = idx === activeImageIndex;
              return (
                <button
                  key={`${img.url ?? 'img'}-${idx}`}
                  type="button"
                  onClick={() =>
                    setImageSelection({
                      variantUrl: focusedVariantUrl,
                      index: idx,
                    })
                  }
                  aria-label={
                    isEn ? `View photo ${idx + 1}` : `Xem ảnh ${idx + 1}`
                  }
                  aria-pressed={selected}
                  className={cn(
                    'relative size-14 shrink-0 overflow-hidden rounded-lg border bg-elevated transition-colors cursor-pointer',
                    selected
                      ? 'border-primary ring-1 ring-primary/30'
                      : 'border-border opacity-80 hover:opacity-100'
                  )}
                >
                  {img.url ? (
                    <Image
                      src={getSizedImageUrl(img.url, 'thumb') ?? img.url}
                      alt={img.alt || displayName}
                      fill
                      sizes="56px"
                      quality={65}
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center font-mono text-[10px] text-text-muted">
                      {idx + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {has3d && (
          <p className="flex items-center gap-1.5 text-xs text-text-secondary">
            <Box className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              {isEn
                ? 'Interactive 360° 3D model available on full product page.'
                : 'Hỗ trợ xem mô hình 3D xoay 360° tại trang chi tiết.'}
            </span>
          </p>
        )}
      </div>

      {/* Right column: Purchase & quick specs */}
      <div className="flex flex-col justify-between gap-5 p-5 sm:p-6 md:col-span-6">
        <div className="space-y-4">
          <DialogHeader className="space-y-1.5 text-left pr-6">
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-text-muted">
              <span>{displayCategory.name}</span>
              {detail?.brand?.name && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{detail.brand.name}</span>
                </>
              )}
              {displaySku && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-text-secondary tm-tabular">
                    {displaySku}
                  </span>
                </>
              )}
              {displayBarcode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-text-muted tm-tabular">
                    {displayBarcode}
                  </span>
                </>
              )}
            </p>
            <DialogTitle className="text-lg font-semibold leading-snug text-foreground sm:text-xl">
              {displayName}
            </DialogTitle>
            <DialogDescription className="sr-only">
              {isEn
                ? 'Quick product preview with variant selection, specs, and direct cart actions.'
                : 'Xem nhanh thông tin, chọn phiên bản và thêm sản phẩm vào giỏ hàng.'}
            </DialogDescription>
          </DialogHeader>

          {/* Price, availability & stock */}
          <div className="space-y-1.5 border-y border-border py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <PriceDisplay price={displayPrice} size="md" />
              <AvailabilityBadge status={displayAvailability} />
            </div>
            {(typeof displayStock === 'number' ||
              (effectiveVariant && effectiveVariant.attributes.length > 0)) && (
              <p className="text-xs text-text-muted tm-tabular">
                {typeof displayStock === 'number' && (
                  <span>
                    {isEn ? 'Stock' : 'Tồn kho'}: {displayStock}{' '}
                    {displayUom || (isEn ? 'units' : 'sp')}
                  </span>
                )}
                {typeof displayStock === 'number' &&
                  effectiveVariant &&
                  effectiveVariant.attributes.length > 0 && <span> · </span>}
                {effectiveVariant &&
                  effectiveVariant.attributes.length > 0 && (
                    <span className="text-text-secondary">
                      {formatVariantAttributesInline(
                        effectiveVariant.attributes,
                        locale
                      )}
                    </span>
                  )}
              </p>
            )}
          </div>

          {displayDescription && (
            <p className="text-sm leading-relaxed text-text-secondary line-clamp-3">
              {displayDescription}
            </p>
          )}

          {/* Async detail loading hint */}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-text-muted">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Loading variants & technical specs…'
                  : 'Đang tải phiên bản & thông số kỹ thuật…'}
              </span>
            </div>
          )}

          {/* Variants */}
          {variants.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">
                  {variants[0]?.optionName
                    ? formatAttributeKeyLabel(variants[0].optionName, locale)
                    : dict.product.variantLabel}{' '}
                  ({variants.length})
                </span>
                {effectiveVariant && (
                  <span className="text-text-secondary truncate max-w-[55%]">
                    {effectiveVariant.label}
                  </span>
                )}
              </div>
              <div
                role="radiogroup"
                aria-label={
                  variants[0]?.optionName
                    ? formatAttributeKeyLabel(variants[0].optionName, locale)
                    : dict.product.variantLabel
                }
                className="flex flex-wrap gap-1.5"
              >
                {variants.map((variant) => {
                  const selected = variant.id === effectiveVariant?.id;
                  const outOfStock = variant.availability === 'out_of_stock';
                  const vThumb = variant.thumbnail?.url;
                  const vPrice = variant.price ?? detail?.price ?? card.price;

                  return (
                    <button
                      key={variant.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors cursor-pointer',
                        selected
                          ? 'border-primary bg-[var(--accent-selected)] font-medium text-foreground'
                          : 'border-border bg-elevated text-text-secondary hover:text-foreground',
                        outOfStock && !selected && 'opacity-65'
                      )}
                    >
                      {vThumb ? (
                        <span className="relative size-5 shrink-0 overflow-hidden rounded border border-border bg-subtle">
                          <Image
                            src={getSizedImageUrl(vThumb, 'thumb') ?? vThumb}
                            alt={variant.label}
                            fill
                            sizes="20px"
                            referrerPolicy="no-referrer"
                            className="object-cover"
                          />
                        </span>
                      ) : variant.swatchHex ? (
                        <span
                          aria-hidden="true"
                          className="size-3 rounded-full border border-[var(--border-strong)]"
                          style={{ backgroundColor: variant.swatchHex }}
                        />
                      ) : null}

                      <span className={cn(outOfStock && 'line-through')}>
                        {variant.label}
                      </span>

                      {typeof vPrice?.amount === 'number' &&
                        vPrice.amount > 0 && (
                          <span className="text-[11px] text-text-muted tm-tabular">
                            ·{' '}
                            {formatCurrency(
                              vPrice.amount,
                              vPrice.currency,
                              locale
                            )}
                          </span>
                        )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Key technical specifications */}
          {keySpecs.length > 0 && (
            <dl className="divide-y divide-border/70 border-y border-border/70 text-xs">
              {keySpecs.map((attr) => (
                <div
                  key={`${attr.label}-${attr.value}`}
                  className="flex items-baseline justify-between gap-3 py-1.5"
                >
                  <dt className="text-text-muted">
                    {formatAttributeKeyLabel(attr.label, locale)}
                  </dt>
                  <dd className="text-right font-medium text-foreground">
                    {attr.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {/* Actions footer */}
        <div className="space-y-3 pt-1">
          {canPurchase ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex h-10 items-center rounded-lg border border-border bg-elevated">
                  <button
                    type="button"
                    disabled={effectiveQuantity <= 1}
                    onClick={() =>
                      setQuantity((q) =>
                        Math.max(1, Math.min(q, maxPurchasableQty) - 1)
                      )
                    }
                    aria-label="-"
                    className="inline-flex size-9 items-center justify-center text-text-secondary hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Minus className="size-3.5" aria-hidden="true" />
                  </button>
                  <span className="w-8 text-center font-mono text-sm font-medium text-foreground tm-tabular">
                    {effectiveQuantity}
                  </span>
                  <button
                    type="button"
                    disabled={effectiveQuantity >= maxPurchasableQty}
                    onClick={() =>
                      setQuantity((q) =>
                        Math.min(maxPurchasableQty, Math.max(1, q) + 1)
                      )
                    }
                    aria-label="+"
                    className="inline-flex size-9 items-center justify-center text-text-secondary hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                  </button>
                </div>

                <Button
                  type="button"
                  onClick={() => void handleAddToCart()}
                  className="h-10 flex-1 min-w-[160px]"
                >
                  <ShoppingBag className="size-4" aria-hidden="true" />
                  <span>{dict.product.addToCart}</span>
                </Button>
              </div>
              {isLowStock && typeof displayStock === 'number' && (
                <p className="text-xs font-medium text-warning">
                  {isEn
                    ? `Only ${displayStock} left in stock`
                    : `Chỉ còn ${displayStock} sản phẩm`}
                </p>
              )}
            </div>
          ) : (
            <Button asChild className="w-full" onClick={onClose}>
              <Link href={contactHref}>
                <span>{dict.product.requestQuote}</span>
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant={saved ? 'secondary' : 'outline'}
                size="sm"
                onClick={() =>
                  void toggleWishlist({
                    productId: card.id,
                    slug: card.slug,
                    name: displayName,
                    price: unitPrice,
                    thumbnailUrl:
                      effectiveVariant?.thumbnail?.url ??
                      activeMedia.url ??
                      card.thumbnail.url ??
                      '',
                    categoryName: displayCategory.name,
                  })
                }
                className="gap-1.5"
              >
                <Heart
                  className={cn('size-3.5', saved && 'fill-current text-primary')}
                  aria-hidden="true"
                />
                <span>
                  {saved ? dict.product.savedWishlist : dict.product.saveWishlist}
                </span>
              </Button>

              <Button
                type="button"
                variant={compared ? 'secondary' : 'outline'}
                size="sm"
                onClick={() =>
                  toggleCompare({
                    id: card.id,
                    slug: card.slug,
                    name: displayName,
                    sku: displaySku,
                    thumbnailUrl:
                      effectiveVariant?.thumbnail?.url ??
                      activeMedia.url ??
                      card.thumbnail.url,
                    priceAmount: unitPrice > 0 ? unitPrice : undefined,
                    currency: displayPrice?.currency,
                    categoryName: displayCategory.name,
                    canonicalPath: card.canonicalPath,
                  })
                }
                className="gap-1.5"
              >
                <ArrowLeftRight
                  className={cn('size-3.5', compared && 'text-primary')}
                  aria-hidden="true"
                />
                <span>
                  {compared
                    ? isEn
                      ? 'Comparing'
                      : 'Đang so sánh'
                    : isEn
                      ? 'Compare'
                      : 'So sánh'}
                </span>
              </Button>
            </div>

            <Link
              href={card.canonicalPath}
              onClick={onClose}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap"
            >
              <span>
                {isEn ? 'Full details' : 'Xem chi tiết đầy đủ'}
              </span>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProductQuickViewDialog({
  product,
  onOpenChange,
}: {
  product: PublicProductCardDTO | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={Boolean(product)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl overflow-hidden p-0 max-h-[90vh] overflow-y-auto">
        {product && (
          <ProductQuickViewBody
            key={product.slug}
            card={product}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
