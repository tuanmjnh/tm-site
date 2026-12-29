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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useCart } from '@/components/commerce/cart-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { formatPrice } from '@/lib/i18n/formatters';
import { getSizedImageUrl } from '@/lib/media/image-sizing';

export function CartDrawer() {
  const { locale, dict } = useLocale();
  const {
    items,
    drawerOpen,
    setDrawerOpen,
    promoCode,
    subtotal,
    shippingFee,
    freeShippingThreshold,
    discountAmount,
    total,
    totalCount,
    updateQuantity,
    removeItem,
    applyPromo,
    removePromo,
  } = useCart();

  const [promoInput, setPromoInput] = React.useState('');

  const hasFreeShipThreshold =
    typeof freeShippingThreshold === 'number' && freeShippingThreshold > 0;
  const remainingForFreeShip = hasFreeShipThreshold
    ? Math.max(0, freeShippingThreshold - subtotal)
    : 0;
  const progressPct = hasFreeShipThreshold
    ? Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100))
    : 0;

  async function handleApplyPromo(e: React.FormEvent) {
    e.preventDefault();
    if (!promoInput.trim()) return;
    if (await applyPromo(promoInput)) {
      setPromoInput('');
    }
  }

  return (
    <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={dict.header.openCart}
          title={dict.header.openCart}
          className="relative size-8 text-text-secondary hover:text-foreground"
        >
          <ShoppingBag className="size-4" aria-hidden="true" />
          {totalCount > 0 && (
            <span
              key={totalCount}
              className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-semibold text-primary-foreground tm-tabular animate-in zoom-in-75 duration-150"
            >
              {totalCount > 99 ? '99+' : totalCount}
            </span>
          )}
        </Button>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
      >
        <SheetHeader className="flex h-[68px] shrink-0 flex-row items-center space-y-0 border-b border-border px-5 pr-14 text-left">
          <SheetTitle className="truncate py-0.5 text-base leading-normal">
            {dict.cart.title}
          </SheetTitle>
          <SheetDescription className="sr-only">
            {dict.cart.title}
          </SheetDescription>
        </SheetHeader>

        {/* Free shipping threshold bar */}
        {items.length > 0 && hasFreeShipThreshold && (
          <div className="border-b border-border bg-subtle/60 px-5 py-3 space-y-2">
            <div className="flex items-center gap-2 text-xs text-text-secondary">
              <Truck className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>
                {remainingForFreeShip > 0
                  ? dict.cart.freeShipRemaining.replace(
                      '{amount}',
                      formatPrice(remainingForFreeShip, 'VND', locale)
                    )
                  : dict.cart.freeShipUnlocked}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Item list */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center space-y-4">
              <div className="flex size-12 items-center justify-center rounded-xl bg-subtle text-text-muted">
                <ShoppingBag className="size-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {dict.cart.emptyTitle}
                </p>
                <p className="max-w-xs text-xs leading-relaxed text-text-secondary">
                  {dict.cart.emptyDescription}
                </p>
              </div>
              <Button
                asChild
                size="sm"
                onClick={() => setDrawerOpen(false)}
              >
                <Link href="/products">{dict.common.products}</Link>
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((item) => (
                <li key={item.id} className="flex gap-3.5 py-4 first:pt-0">
                  <Link
                    href={`/products/${item.slug}`}
                    onClick={() => setDrawerOpen(false)}
                    className="relative size-18 shrink-0 overflow-hidden rounded-lg border border-border bg-subtle"
                  >
                    {item.thumbnailUrl ? (
                      <Image
                        src={
                          getSizedImageUrl(item.thumbnailUrl, 'thumb') ??
                          item.thumbnailUrl
                        }
                        alt={item.name}
                        fill
                        sizes="72px"
                        quality={65}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-text-muted">
                        <ShoppingBag className="size-4" aria-hidden="true" />
                      </div>
                    )}
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/products/${item.slug}`}
                          onClick={() => setDrawerOpen(false)}
                          className="line-clamp-2 text-sm font-medium leading-snug text-foreground hover:text-primary"
                        >
                          {item.name}
                        </Link>
                        {(item.variantLabel || item.sku) && (
                          <p className="mt-0.5 truncate text-xs text-text-muted">
                            {item.variantLabel}
                            {item.variantLabel && item.sku ? ' · ' : ''}
                            {item.sku && (
                              <span className="font-mono">{item.sku}</span>
                            )}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="rounded p-1 text-text-muted transition-colors hover:bg-subtle hover:text-status-danger cursor-pointer"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center rounded-md border border-border bg-elevated">
                          <button
                            type="button"
                            onClick={() =>
                              void updateQuantity(item.id, item.quantity - 1)
                            }
                            aria-label="Decrease quantity"
                            className="flex size-7 items-center justify-center text-text-secondary hover:text-foreground cursor-pointer"
                          >
                            <Minus className="size-3" aria-hidden="true" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs font-medium text-foreground tm-tabular">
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
                            className="flex size-7 items-center justify-center text-text-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="size-3" aria-hidden="true" />
                          </button>
                        </div>
                        {typeof item.maxStock === 'number' &&
                          (item.quantity >= item.maxStock || item.maxStock <= 5) && (
                            <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                              {locale === 'en'
                                ? `${item.maxStock} left`
                                : `Còn ${item.maxStock}`}
                            </span>
                          )}
                      </div>

                      <span className="font-mono text-sm font-semibold text-foreground tm-tabular">
                        {formatPrice(item.unitPrice * item.quantity, 'VND', locale)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer summary & right-aligned item count */}
        <div className="shrink-0 border-t border-border bg-elevated">
          {items.length > 0 && (
            <div className="px-5 pt-4 pb-3 space-y-4">
              {/* Promo code */}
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
                <form onSubmit={handleApplyPromo} className="flex gap-2">
                  <Input
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder={dict.cart.promoPlaceholder}
                    className="h-9 text-xs"
                  />
                  <Button type="submit" variant="outline" size="sm">
                    {dict.cart.applyPromo}
                  </Button>
                </form>
              )}

              <dl className="space-y-1.5 text-sm">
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

              <div className="grid grid-cols-1 gap-2">
                <Button
                  asChild
                  size="lg"
                  className="w-full"
                  onClick={() => setDrawerOpen(false)}
                >
                  <Link href="/checkout">
                    <span>{dict.cart.proceedCheckout}</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => setDrawerOpen(false)}
                >
                  <Link href="/cart">{dict.cart.viewFullCart}</Link>
                </Button>
              </div>
            </div>
          )}

          <div
            className={
              items.length > 0
                ? 'flex items-center justify-end border-t border-border/60 px-5 py-2.5'
                : 'flex items-center justify-end px-5 py-3'
            }
          >
            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={dict.cart.itemsCount.replace(
                      '{count}',
                      String(totalCount)
                    )}
                    className="inline-flex cursor-default items-center gap-1.5 rounded-md px-2 py-1 font-mono text-xs font-medium text-text-muted transition-colors hover:bg-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring tm-tabular"
                  >
                    <span>{totalCount}</span>
                    <ShoppingBag className="size-3.5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" align="end">
                  {dict.cart.itemsCount.replace('{count}', String(totalCount))}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
