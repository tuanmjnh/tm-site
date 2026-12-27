'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Heart,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import type { PublicProductDetailDTO } from '@/lib/api/schemas';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { PriceDisplay } from '@/components/site/price-display';
import { AvailabilityBadge } from '@/components/site/availability-badge';
import { ProductQrDialog } from '@/components/qr/product-qr-dialog';
import { ProductSpecSheetDialog } from '@/components/storefront/product-spec-sheet-dialog';
import { useCart } from '@/components/commerce/cart-provider';
import { useCompare } from '@/components/storefront/compare-provider';
import { useConsultationContext } from '@/components/site/consultation-context';
import { useLocale } from '@/components/i18n/locale-provider';
import { formatCurrency } from '@/lib/i18n/formatters';
import { getSizedImageUrl } from '@/lib/media/image-sizing';
import {
  formatAttributeKeyLabel,
  formatOptionValueLabel,
  formatVariantAttributesInline,
} from '@/lib/storefront/display-labels';
import { copyTextToClipboard } from '@/lib/utils/clipboard';
import { cn } from '@/lib/utils';

export function ProductDetailPurchase({
  product,
  brandName,
  selectedVariantId: controlledVariantId,
  onSelectVariantId,
}: {
  product: PublicProductDetailDTO;
  brandName?: string;
  commerceEnabled?: boolean;
  selectedVariantId?: string | null;
  onSelectVariantId?: (id: string) => void;
}) {
  const router = useRouter();
  const { addItem, toggleWishlist, isWishlisted } = useCart();
  const { toggleCompare, isCompared } = useCompare();
  const { setActiveProduct } = useConsultationContext();
  const { dict, locale } = useLocale();
  const isEn = locale === 'en';
  const [sharedCopied, setSharedCopied] = React.useState(false);

  const [internalVariantId, setInternalVariantId] = React.useState<
    string | null
  >(product.variants[0]?.id ?? null);
  const selectedVariantId =
    controlledVariantId !== undefined ? controlledVariantId : internalVariantId;

  const selectVariant = React.useCallback(
    (id: string) => {
      if (onSelectVariantId) {
        onSelectVariantId(id);
      } else {
        setInternalVariantId(id);
      }
    },
    [onSelectVariantId]
  );

  const [quantity, setQuantity] = React.useState(1);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0] ??
    null;

  const activeSku = selectedVariant?.sku ?? product.sku ?? product.slug;
  const activeBarcode = selectedVariant?.barcode ?? product.barcode;
  const activePrice = selectedVariant?.price ?? product.price;
  const activeAvailability =
    selectedVariant?.availability ?? product.availability;
  const activeStock = selectedVariant?.stock ?? product.stock;
  const activeThumbnailUrl =
    selectedVariant?.thumbnail?.url ?? product.thumbnail.url ?? '';
  const unitPrice = activePrice?.amount ?? 0;
  const canPurchase =
    unitPrice > 0 && activeAvailability !== 'out_of_stock';
  const saved = isWishlisted(product.id);
  const compared = isCompared(product.id);

  const activeVariantLabel = selectedVariant?.label;
  const activeCurrency = activePrice?.currency ?? 'VND';
  const activePriceText =
    unitPrice > 0
      ? formatCurrency(unitPrice, activeCurrency, locale)
      : undefined;

  // Publish active product & variant into floating Quick Consultation bar
  React.useEffect(() => {
    setActiveProduct({
      productName: product.name,
      productSlug: product.slug,
      sku: activeSku,
      variantLabel: activeVariantLabel,
      priceText: activePriceText,
    });
    return () => {
      setActiveProduct(null);
    };
  }, [
    setActiveProduct,
    product.name,
    product.slug,
    activeSku,
    activeVariantLabel,
    activePriceText,
  ]);

  const variantOptionName = product.variants[0]?.optionName
    ? formatAttributeKeyLabel(product.variants[0].optionName, locale)
    : dict.product.variantLabel;

  const hasMultiOptionAxes =
    product.options.length >= 2 &&
    product.variants.some((v) => v.attributes.length >= 2);

  function matchesOptionAxis(
    attrKey: string,
    optTitle: string,
    optCode?: string
  ): boolean {
    const norm = attrKey.toLowerCase();
    return (
      norm === optTitle.toLowerCase() ||
      Boolean(optCode && norm === optCode.toLowerCase())
    );
  }

  function selectByOptionAxis(
    optionTitle: string,
    optionCode: string | undefined,
    optionValue: string
  ) {
    const currentAttrs = selectedVariant?.attributes ?? [];
    const desired = new Map<string, string>(
      currentAttrs.map((a) => [a.k.toLowerCase(), a.v])
    );
    desired.set(optionTitle.toLowerCase(), optionValue);
    if (optionCode) {
      desired.set(optionCode.toLowerCase(), optionValue);
    }

    let bestVariant = product.variants[0];
    let bestScore = -1;
    for (const v of product.variants) {
      const hasClickedValue = v.attributes.some(
        (a) =>
          matchesOptionAxis(a.k, optionTitle, optionCode) &&
          a.v === optionValue
      );
      if (!hasClickedValue) continue;
      let score = 1;
      for (const a of v.attributes) {
        if (desired.get(a.k.toLowerCase()) === a.v) score += 2;
      }
      if (v.availability !== 'out_of_stock') score += 0.5;
      if (score > bestScore) {
        bestScore = score;
        bestVariant = v;
      }
    }
    if (bestVariant) {
      selectVariant(bestVariant.id);
    }
  }

  const contactHref = `/contact?product=${encodeURIComponent(
    activeSku ? `${product.name} (${activeSku})` : product.name
  )}&slug=${encodeURIComponent(product.slug)}`;

  async function handleAddToCart(openDrawer: boolean) {
    if (!canPurchase) return;
    await addItem(
      {
        productId: product.id,
        slug: product.slug,
        sku: activeSku,
        name: product.name,
        variantLabel: selectedVariant?.label ?? product.category.name,
        unitPrice,
        thumbnailUrl: activeThumbnailUrl,
        categoryName: product.category.name,
      },
      quantity,
      { openDrawer }
    );
  }

  async function handleBuyNow() {
    if (!canPurchase) return;
    await handleAddToCart(false);
    router.push('/checkout');
  }

  async function handleShareProduct() {
    if (typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}${product.canonicalPath}`;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: product.name,
          text: activeVariantLabel
            ? `${product.name} (${activeVariantLabel})`
            : product.name,
          url: shareUrl,
        });
        return;
      }
      const ok = await copyTextToClipboard(shareUrl);
      if (ok) {
        setSharedCopied(true);
        toast.success(
          isEn
            ? 'Product link copied to clipboard.'
            : 'Đã sao chép đường dẫn sản phẩm.'
        );
        window.setTimeout(() => setSharedCopied(false), 2000);
        return;
      }
      toast.error(
        isEn ? 'Could not copy link.' : 'Không thể sao chép đường dẫn.'
      );
    } catch {
      const ok = await copyTextToClipboard(shareUrl);
      if (ok) {
        setSharedCopied(true);
        toast.success(
          isEn
            ? 'Product link copied to clipboard.'
            : 'Đã sao chép đường dẫn sản phẩm.'
        );
        window.setTimeout(() => setSharedCopied(false), 2000);
        return;
      }
      toast.error(
        isEn ? 'Could not copy link.' : 'Không thể sao chép đường dẫn.'
      );
    }
  }

  return (
    <div className="tm-bento-surface p-5 sm:p-7 space-y-6 lg:sticky lg:top-20">
      {/* Unboxed metadata header */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
          <Link
            href={`/categories/${product.category.slug}`}
            className="hover:text-foreground transition-colors"
          >
            {product.category.name}
          </Link>
          {product.brand && (
            <>
              <span aria-hidden="true">·</span>
              <span>{product.brand.name}</span>
            </>
          )}
          {activeSku && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-text-secondary tm-tabular">
                {activeSku}
              </span>
            </>
          )}
          {activeBarcode && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-text-muted tm-tabular">
                {activeBarcode}
              </span>
            </>
          )}
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {product.name}
        </h1>

        {product.shortDescription && (
          <p className="text-sm leading-relaxed text-text-secondary">
            {product.shortDescription}
          </p>
        )}
      </div>

      {/* Price, availability & active stock summary */}
      <div className="space-y-2.5 border-y border-border py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <PriceDisplay price={activePrice} size="lg" />
          <AvailabilityBadge status={activeAvailability} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {typeof activeStock === 'number' && (
              <span className="tm-tabular">
                {isEn ? 'Stock' : 'Tồn kho'}:{' '}
                <strong className="font-medium text-foreground">
                  {activeStock}
                </strong>{' '}
                {product.uom || (isEn ? 'units' : 'sp')}
              </span>
            )}
            {product.uom && typeof activeStock !== 'number' && (
              <span>
                {isEn ? 'Unit' : 'Đơn vị'}:{' '}
                <strong className="font-medium text-foreground">
                  {product.uom}
                </strong>
              </span>
            )}
            {selectedVariant && selectedVariant.attributes.length > 0 && (
              <>
                {typeof activeStock === 'number' && (
                  <span aria-hidden="true">·</span>
                )}
                <span className="text-text-secondary">
                  {formatVariantAttributesInline(
                    selectedVariant.attributes,
                    locale
                  )}
                </span>
              </>
            )}
          </div>

          {product.variants.length > 1 && (
            <a
              href="#product-variants-matrix"
              className="font-medium text-primary hover:underline whitespace-nowrap"
            >
              {isEn
                ? `Compare ${product.variants.length} variants`
                : `So sánh ${product.variants.length} phiên bản`}
            </a>
          )}
        </div>
      </div>

      {/* Multi-option axes when product has >= 2 distinct configuration dimensions */}
      {hasMultiOptionAxes && (
        <div className="space-y-3">
          {product.options.map((opt) => {
            const activeVal = selectedVariant?.attributes.find((a) =>
              matchesOptionAxis(a.k, opt.title, opt.code)
            )?.v;
            const displayOptTitle = formatAttributeKeyLabel(
              opt.title || opt.code,
              locale
            );
            return (
              <div key={opt.code || opt.title} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    {displayOptTitle}
                  </span>
                  {activeVal && (
                    <span className="text-text-secondary">
                      {formatOptionValueLabel(activeVal, locale)}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {opt.values.map((val) => {
                    const isSelected = activeVal === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          selectByOptionAxis(opt.title, opt.code, val)
                        }
                        className={cn(
                          'inline-flex h-8 items-center rounded-lg border px-2.5 text-xs transition-colors cursor-pointer whitespace-nowrap',
                          isSelected
                            ? 'border-primary bg-[var(--accent-selected)] font-medium text-foreground'
                            : 'border-border bg-elevated text-text-secondary hover:border-[var(--border-strong)] hover:text-foreground'
                        )}
                      >
                        {formatOptionValueLabel(val, locale)}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Variant cards with swatch/thumbnail, price, and stock cue */}
      {product.variants.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">
              {variantOptionName} ({product.variants.length})
            </span>
            {selectedVariant && (
              <span className="text-text-secondary truncate max-w-[60%]">
                {selectedVariant.label}
              </span>
            )}
          </div>
          <div
            role="radiogroup"
            aria-label={variantOptionName}
            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            {product.variants.map((variant) => {
              const isSelected = variant.id === selectedVariant?.id;
              const isOutOfStock = variant.availability === 'out_of_stock';
              const variantThumb = variant.thumbnail?.url;
              const variantPrice = variant.price ?? product.price;

              return (
                <button
                  key={variant.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => selectVariant(variant.id)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-sm transition-colors cursor-pointer',
                    isSelected
                      ? 'border-primary bg-[var(--accent-selected)] text-foreground'
                      : 'border-border bg-elevated text-text-secondary hover:border-[var(--border-strong)] hover:text-foreground',
                    isOutOfStock && !isSelected && 'opacity-70'
                  )}
                >
                  {variantThumb ? (
                    <span className="relative size-9 shrink-0 overflow-hidden rounded-md border border-border bg-subtle">
                      <Image
                        src={
                          getSizedImageUrl(variantThumb, 'thumb') ??
                          variantThumb
                        }
                        alt={variant.label}
                        fill
                        sizes="36px"
                        referrerPolicy="no-referrer"
                        className="object-cover"
                      />
                    </span>
                  ) : variant.swatchHex ? (
                    <span
                      aria-hidden="true"
                      className="size-4 shrink-0 rounded-full border border-[var(--border-strong)]"
                      style={{ backgroundColor: variant.swatchHex }}
                    />
                  ) : null}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {variant.swatchHex && variantThumb && (
                        <span
                          aria-hidden="true"
                          className="size-2.5 shrink-0 rounded-full border border-[var(--border-strong)]"
                          style={{ backgroundColor: variant.swatchHex }}
                        />
                      )}
                      <span
                        className={cn(
                          'truncate text-xs sm:text-sm',
                          isSelected && 'font-semibold text-foreground',
                          isOutOfStock && 'line-through decoration-text-muted'
                        )}
                      >
                        {variant.label}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-text-muted tm-tabular">
                      {typeof variantPrice?.amount === 'number' &&
                      variantPrice.amount > 0 ? (
                        <span
                          className={cn(
                            isSelected ? 'text-foreground font-medium' : ''
                          )}
                        >
                          {formatCurrency(
                            variantPrice.amount,
                            variantPrice.currency,
                            locale
                          )}
                        </span>
                      ) : (
                        <span>{dict.common.contactForPrice}</span>
                      )}
                      {isOutOfStock ? (
                        <span>· {dict.common.outOfStock}</span>
                      ) : typeof variant.stock === 'number' ? (
                        <span>· {variant.stock}</span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quantity stepper + primary actions */}
      <div className="space-y-3 pt-1">
        {canPurchase ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-foreground">
                {dict.product.quantity}
              </span>
              <div className="inline-flex items-center rounded-lg border border-border bg-elevated">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="-"
                  className="inline-flex size-9 items-center justify-center text-text-secondary hover:text-foreground cursor-pointer"
                >
                  <Minus className="size-3.5" aria-hidden="true" />
                </button>
                <span className="w-10 text-center font-mono text-sm font-medium text-foreground tm-tabular">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                  aria-label="+"
                  className="inline-flex size-9 items-center justify-center text-text-secondary hover:text-foreground cursor-pointer"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Button
                type="button"
                size="lg"
                onClick={() => void handleAddToCart(true)}
                className="w-full"
              >
                <ShoppingBag className="size-4" aria-hidden="true" />
                <span>{dict.product.addToCart}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => void handleBuyNow()}
                className="w-full"
              >
                <Zap className="size-4" aria-hidden="true" />
                <span>{dict.product.buyNow}</span>
              </Button>
            </div>
          </>
        ) : (
          <Button asChild size="lg" className="w-full">
            <Link href={contactHref}>
              <span>{dict.product.requestQuote}</span>
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        )}

        {/* Secondary utility row */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            type="button"
            variant={saved ? 'secondary' : 'outline'}
            size="sm"
            onClick={() =>
              void toggleWishlist({
                productId: product.id,
                slug: product.slug,
                name: product.name,
                price: unitPrice,
                thumbnailUrl: activeThumbnailUrl,
                categoryName: product.category.name,
              })
            }
            className="gap-1.5"
          >
            <Heart
              className={cn('size-4', saved && 'fill-current text-primary')}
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
                id: product.id,
                slug: product.slug,
                name: product.name,
                sku: activeSku,
                thumbnailUrl: activeThumbnailUrl || undefined,
                priceAmount: unitPrice > 0 ? unitPrice : undefined,
                currency: activeCurrency,
                categoryName: product.category.name,
                canonicalPath: product.canonicalPath,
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

          <ProductSpecSheetDialog
            product={product}
            brandName={brandName}
            activeSku={activeSku}
            activeBarcode={activeBarcode}
            activeVariantLabel={activeVariantLabel}
            activeStock={activeStock}
            activeAttributes={selectedVariant?.attributes}
            activeThumbnailUrl={activeThumbnailUrl || undefined}
            activePrice={activePrice}
            activeAvailability={activeAvailability}
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleShareProduct()}
            className="gap-1.5"
          >
            {sharedCopied ? (
              <Check className="size-3.5 text-status-success" aria-hidden="true" />
            ) : (
              <Share2 className="size-3.5" aria-hidden="true" />
            )}
            <span>
              {sharedCopied
                ? isEn
                  ? 'Copied'
                  : 'Đã chép'
                : isEn
                  ? 'Share'
                  : 'Chia sẻ'}
            </span>
          </Button>

          <ProductQrDialog
            sku={activeSku}
            slug={product.slug}
            productName={product.name}
          />
        </div>

        <Separator />

        <div className="flex items-start gap-2.5 text-xs leading-relaxed text-text-muted">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-text-secondary"
            aria-hidden="true"
          />
          <p>{dict.product.warrantyNote}</p>
        </div>
      </div>
    </div>
  );
}
