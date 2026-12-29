'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { useCart } from '@/components/commerce/cart-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { formatPrice } from '@/lib/i18n/formatters';
import { getSizedImageUrl } from '@/lib/media/image-sizing';

export function CartPageClient() {
  const { locale, dict } = useLocale();
  const {
    items,
    promoCode,
    subtotal,
    shippingFee,
    freeShippingThreshold,
    discountAmount,
    total,
    totalCount,
    updateQuantity,
    removeItem,
    clearCart,
    applyPromo,
    removePromo,
  } = useCart();

  const [promoInput, setPromoInput] = React.useState('');

  if (items.length === 0) {
    return (
      <div className="tm-bento-surface mx-auto max-w-xl p-8 text-center space-y-5">
        <div className="mx-auto flex size-14 items-center justify-center rounded-xl bg-subtle text-text-muted">
          <ShoppingBag className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">
            {dict.cart.emptyTitle}
          </h1>
          <p className="text-sm leading-relaxed text-text-secondary">
            {dict.cart.emptyDescription}
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/products">
            <span>{dict.common.products}</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    );
  }

  const hasFreeShipThreshold =
    typeof freeShippingThreshold === 'number' && freeShippingThreshold > 0;
  const remaining = hasFreeShipThreshold
    ? Math.max(0, freeShippingThreshold - subtotal)
    : 0;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Items column */}
      <div className="space-y-4 lg:col-span-8">
        <div className="flex items-center justify-between">
          <p className="text-sm text-text-secondary">
            {dict.cart.itemsCount.replace('{count}', String(totalCount))}
          </p>
          <button
            type="button"
            onClick={() => void clearCart()}
            className="text-xs font-medium text-text-muted hover:text-status-danger transition-colors cursor-pointer"
          >
            {dict.cart.clearCart}
          </button>
        </div>

        <div className="tm-bento-surface divide-y divide-border overflow-hidden">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5"
            >
              <Link
                href={`/products/${item.slug}`}
                className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-lg border border-border bg-subtle sm:size-24 sm:aspect-square"
              >
                {item.thumbnailUrl ? (
                  <Image
                    src={
                      getSizedImageUrl(item.thumbnailUrl, 'thumb') ??
                      item.thumbnailUrl
                    }
                    alt={item.name}
                    fill
                    sizes="(max-width: 640px) 100vw, 96px"
                    quality={65}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-text-muted">
                    <ShoppingBag className="size-5" aria-hidden="true" />
                  </div>
                )}
              </Link>

              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs text-text-muted">{item.categoryName}</p>
                <Link
                  href={`/products/${item.slug}`}
                  className="block text-base font-semibold text-foreground hover:text-primary"
                >
                  {item.name}
                </Link>
                {(item.variantLabel || item.sku) && (
                  <p className="text-xs text-text-secondary">
                    {item.variantLabel}
                    {item.variantLabel && item.sku ? ' · ' : ''}
                    {item.sku && <span className="font-mono">{item.sku}</span>}
                  </p>
                )}
                <p className="font-mono text-xs text-text-muted tm-tabular">
                  {formatPrice(item.unitPrice, 'VND', locale)}
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                <div className="flex flex-col items-start gap-1 sm:items-end">
                  <div className="inline-flex items-center rounded-lg border border-border bg-elevated">
                    <button
                      type="button"
                      onClick={() =>
                        void updateQuantity(item.id, item.quantity - 1)
                      }
                      aria-label="Decrease quantity"
                      className="flex size-9 items-center justify-center text-text-secondary hover:text-foreground cursor-pointer"
                    >
                      <Minus className="size-3.5" aria-hidden="true" />
                    </button>
                    <span className="w-9 text-center font-mono text-sm font-medium text-foreground tm-tabular">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={
                        typeof item.maxStock === 'number' &&
                        item.quantity >= item.maxStock
                      }
                      onClick={() =>
                        void updateQuantity(item.id, item.quantity + 1)
                      }
                      aria-label="Increase quantity"
                      className="flex size-9 items-center justify-center text-text-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  {typeof item.maxStock === 'number' &&
                    (item.quantity >= item.maxStock || item.maxStock <= 5) && (
                      <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                        {locale === 'en'
                          ? `Only ${item.maxStock} left`
                          : `Chỉ còn ${item.maxStock} sp`}
                      </span>
                    )}
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-base font-semibold text-foreground tm-tabular">
                    {formatPrice(item.unitPrice * item.quantity, 'VND', locale)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void removeItem(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="rounded-md p-2 text-text-muted hover:bg-subtle hover:text-status-danger cursor-pointer"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Summary column */}
      <aside className="lg:col-span-4">
        <div className="tm-bento-surface space-y-5 p-6 lg:sticky lg:top-20">
          <h2 className="text-base font-semibold text-foreground">
            {dict.checkout.orderSummary}
          </h2>

          {hasFreeShipThreshold && (
            <div className="flex items-start gap-2 rounded-lg bg-subtle p-3 text-xs text-text-secondary">
              <Truck
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>
                {remaining > 0
                  ? dict.cart.freeShipRemaining.replace(
                      '{amount}',
                      formatPrice(remaining, 'VND', locale)
                    )
                  : dict.cart.freeShipUnlocked}
              </span>
            </div>
          )}

          {promoCode ? (
            <div className="flex items-center justify-between rounded-lg border border-border bg-subtle px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 font-mono font-medium text-status-success">
                <Tag className="size-3.5" aria-hidden="true" />
                {promoCode}
              </span>
              <button
                type="button"
                onClick={removePromo}
                className="inline-flex items-center gap-1 text-text-muted hover:text-foreground cursor-pointer"
              >
                <X className="size-3" aria-hidden="true" />
                <span>{dict.cart.removePromo}</span>
              </button>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await applyPromo(promoInput)) setPromoInput('');
              }}
              className="flex gap-2"
            >
              <Input
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder={dict.cart.promoPlaceholder}
                className="h-10 text-xs"
              />
              <Button type="submit" variant="outline">
                {dict.cart.applyPromo}
              </Button>
            </form>
          )}

          <dl className="space-y-2 text-sm">
            <div className="flex justify-between text-text-secondary">
              <dt>{dict.cart.subtotal}</dt>
              <dd className="font-mono tm-tabular">
                {formatPrice(subtotal, 'VND', locale)}
              </dd>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-status-success">
                <dt>{dict.cart.discount}</dt>
                <dd className="font-mono tm-tabular">
                  -{formatPrice(discountAmount, 'VND', locale)}
                </dd>
              </div>
            )}
            <div className="flex justify-between text-text-secondary">
              <dt>{dict.cart.shipping}</dt>
              <dd className="font-mono tm-tabular">
                {shippingFee === 0
                  ? dict.cart.shippingFree
                  : formatPrice(shippingFee, 'VND', locale)}
              </dd>
            </div>
            <Separator className="my-2" />
            <div className="flex justify-between text-base font-semibold text-foreground">
              <dt>{dict.cart.total}</dt>
              <dd className="font-mono tm-tabular">
                {formatPrice(total, 'VND', locale)}
              </dd>
            </div>
          </dl>

          <Button asChild size="lg" className="w-full">
            <Link href="/checkout">
              <span>{dict.cart.proceedCheckout}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </aside>
    </div>
  );
}
