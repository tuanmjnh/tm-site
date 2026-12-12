'use client';

import * as React from 'react';
import Link from 'next/link';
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
import { cn } from '@/lib/utils';

export function ProductDetailPurchase({
  product,
  brandName,
}: {
  product: PublicProductDetailDTO;
  brandName?: string;
  commerceEnabled?: boolean;
}) {
  const router = useRouter();
  const { addItem, toggleWishlist, isWishlisted } = useCart();
  const { toggleCompare, isCompared } = useCompare();
  const { setActiveProduct } = useConsultationContext();
  const { dict, locale } = useLocale();
  const isEn = locale === 'en';
  const [sharedCopied, setSharedCopied] = React.useState(false);

  const [selectedVariantId, setSelectedVariantId] = React.useState<string | null>(
    product.variants[0]?.id ?? null
  );
  const [quantity, setQuantity] = React.useState(1);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? null;

  const activeSku = selectedVariant?.sku ?? product.sku ?? product.slug;
  const activePrice = selectedVariant?.price ?? product.price;
  const activeAvailability =
    selectedVariant?.availability ?? product.availability;
  const unitPrice = activePrice?.amount ?? 0;
  const canPurchase =
    unitPrice > 0 && activeAvailability !== 'out_of_stock';
  const saved = isWishlisted(product.id);
  const compared = isCompared(product.id);

  const activeVariantLabel = selectedVariant?.label;
  const activeCurrency = activePrice?.currency ?? 'VND';
  const activePriceText =
    unitPrice > 0
      ? activeCurrency === 'VND'
        ? `${unitPrice.toLocaleString(isEn ? 'en-US' : 'vi-VN')} ₫`
        : `${unitPrice.toLocaleString(isEn ? 'en-US' : 'vi-VN')} ${activeCurrency}`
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

  const variantOptionName =
    product.variants[0]?.optionName ?? dict.product.variantLabel;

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
        thumbnailUrl: product.thumbnail.url ?? '',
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
      await navigator.clipboard.writeText(shareUrl);
      setSharedCopied(true);
      toast.success(
        isEn
          ? 'Product link copied to clipboard.'
          : 'Đã sao chép đường dẫn sản phẩm.'
      );
      window.setTimeout(() => setSharedCopied(false), 2000);
    } catch {
      // User dismissed native share dialog or clipboard blocked
      try {
        await navigator.clipboard.writeText(shareUrl);
        setSharedCopied(true);
        toast.success(
          isEn
            ? 'Product link copied to clipboard.'
            : 'Đã sao chép đường dẫn sản phẩm.'
        );
        window.setTimeout(() => setSharedCopied(false), 2000);
      } catch {
        toast.error(
          isEn ? 'Could not copy link.' : 'Không thể sao chép đường dẫn.'
        );
      }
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
              <span className="font-mono text-text-secondary">{activeSku}</span>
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

      {/* Price & availability */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-y border-border py-4">
        <PriceDisplay price={activePrice} size="lg" />
        <AvailabilityBadge status={activeAvailability} />
      </div>

      {/* Variant selector */}
      {product.variants.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">
              {variantOptionName}
            </span>
            {selectedVariant && (
              <span className="text-text-secondary">{selectedVariant.label}</span>
            )}
          </div>
          <div
            role="radiogroup"
            aria-label={variantOptionName}
            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            {product.variants.map((variant) => {
              const isSelected = variant.id === selectedVariant?.id;
              return (
                <button
                  key={variant.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedVariantId(variant.id)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer',
                    isSelected
                      ? 'border-primary bg-[var(--accent-selected)] text-foreground font-medium'
                      : 'border-border bg-elevated text-text-secondary hover:border-[var(--border-strong)] hover:text-foreground'
                  )}
                >
                  {variant.swatchHex && (
                    <span
                      aria-hidden="true"
                      className="size-3.5 shrink-0 rounded-full border border-[var(--border-strong)]"
                      style={{ backgroundColor: variant.swatchHex }}
                    />
                  )}
                  <span className="truncate">{variant.label}</span>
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

        {/* Secondary utility row: Wishlist + Product QR */}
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
                thumbnailUrl: product.thumbnail.url ?? '',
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
                thumbnailUrl: product.thumbnail.url,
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
            activeVariantLabel={activeVariantLabel}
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
