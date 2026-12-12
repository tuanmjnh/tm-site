'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Copy,
  Heart,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useCart, type WishlistItem } from '@/components/commerce/cart-provider';
import { useCompare } from '@/components/storefront/compare-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { SPRING_SNAPPY } from '@/components/motion/motion-primitives';
import { formatPrice } from '@/lib/i18n/formatters';
import { getSizedImageUrl } from '@/lib/media/image-sizing';
import {
  buildWishlistInquiryHref,
  buildWishlistShareText,
} from '@/lib/storefront/wishlist-helpers';
import { cn } from '@/lib/utils';

export function WishlistDrawer() {
  const { locale, dict } = useLocale();
  const isEn = locale === 'en';
  const {
    wishlist,
    wishlistOpen,
    setWishlistOpen,
    toggleWishlist,
    clearWishlist,
    addItem,
  } = useCart();
  const { toggleCompare, isCompared, replaceCompareItems, setModalOpen } =
    useCompare();
  const [copied, setCopied] = React.useState(false);

  const count = wishlist.length;

  async function handleCopyList() {
    if (wishlist.length === 0 || typeof window === 'undefined') return;
    const text = buildWishlistShareText(wishlist, {
      origin: window.location.origin,
      locale,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(
        isEn
          ? 'Saved product list copied to clipboard.'
          : 'Đã sao chép danh sách sản phẩm yêu thích.'
      );
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(
        isEn
          ? 'Could not copy saved list.'
          : 'Không thể sao chép danh sách đã lưu.'
      );
    }
  }

  function handleCompareAll() {
    if (wishlist.length < 2) return;
    replaceCompareItems(
      wishlist.slice(0, 3).map((item) => ({
        id: item.productId,
        slug: item.slug,
        name: item.name,
        thumbnailUrl: item.thumbnailUrl || undefined,
        priceAmount: item.price > 0 ? item.price : undefined,
        currency: 'VND',
        categoryName: item.categoryName,
        canonicalPath: `/products/${item.slug}`,
      }))
    );
    setWishlistOpen(false);
    setModalOpen(true);
  }

  async function handleAddToCart(item: WishlistItem) {
    if (item.price <= 0) return;
    await addItem(
      {
        productId: item.productId,
        slug: item.slug,
        sku: item.slug,
        name: item.name,
        variantLabel: item.categoryName,
        unitPrice: item.price,
        thumbnailUrl: item.thumbnailUrl,
        categoryName: item.categoryName,
      },
      1,
      { openDrawer: false }
    );
  }

  const inquiryHref = buildWishlistInquiryHref(wishlist, locale);

  return (
    <Sheet open={wishlistOpen} onOpenChange={setWishlistOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={isEn ? 'Open saved products' : 'Mở danh sách yêu thích'}
          title={isEn ? 'Saved products' : 'Sản phẩm yêu thích'}
          className="relative size-8 text-text-secondary hover:text-foreground"
        >
          <Heart
            className={cn('size-4', count > 0 && 'text-foreground')}
            aria-hidden="true"
          />
          <AnimatePresence>
            {count > 0 && (
              <motion.span
                key={count}
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.5, opacity: 0 }}
                transition={SPRING_SNAPPY}
                className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-semibold text-primary-foreground tm-tabular"
              >
                {count > 99 ? '99+' : count}
              </motion.span>
            )}
          </AnimatePresence>
        </Button>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="flex w-full flex-col p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border px-5 py-4 text-left">
          <SheetTitle className="flex items-center justify-between pr-8 text-base">
            <span>{isEn ? 'Saved products' : 'Sản phẩm yêu thích'}</span>
            <span className="font-mono text-xs font-normal text-text-muted tm-tabular">
              {isEn ? `${count} saved` : `${count} sản phẩm`}
            </span>
          </SheetTitle>
          <SheetDescription className="sr-only">
            {isEn
              ? 'Products saved in your browser for quick review, comparison, or quote inquiry.'
              : 'Danh sách sản phẩm bạn đã lưu trên trình duyệt để xem lại, so sánh hoặc gửi yêu cầu báo giá.'}
          </SheetDescription>
        </SheetHeader>

        {/* Utility action bar when list has items */}
        {count > 0 && (
          <div className="flex items-center justify-between gap-2 border-b border-border bg-subtle/50 px-5 py-2.5">
            <button
              type="button"
              onClick={() => void handleCopyList()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary transition-colors hover:text-foreground cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <Check className="size-3.5 text-status-success" aria-hidden="true" />
              ) : (
                <Copy className="size-3.5" aria-hidden="true" />
              )}
              <span>
                {copied
                  ? isEn
                    ? 'Copied list'
                    : 'Đã sao chép'
                  : isEn
                    ? 'Copy list'
                    : 'Sao chép danh sách'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                void clearWishlist();
                toast.success(
                  isEn
                    ? 'Cleared saved products.'
                    : 'Đã xóa danh sách yêu thích.'
                );
              }}
              className="inline-flex items-center gap-1 text-xs text-text-muted transition-colors hover:text-status-danger cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>{isEn ? 'Clear all' : 'Xóa tất cả'}</span>
            </button>
          </div>
        )}

        {/* Saved items */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {count === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center space-y-4">
              <div className="flex size-12 items-center justify-center rounded-xl bg-subtle text-text-muted">
                <Heart className="size-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {isEn
                    ? 'No saved products yet'
                    : 'Chưa có sản phẩm yêu thích'}
                </p>
                <p className="max-w-xs text-xs leading-relaxed text-text-secondary">
                  {isEn
                    ? 'Tap the heart icon on any product to bookmark it here for quick comparison or quote requests.'
                    : 'Nhấn biểu tượng trái tim ở bất kỳ sản phẩm nào để lưu lại xem sau, so sánh hoặc gửi báo giá.'}
                </p>
              </div>
              <Button
                asChild
                size="sm"
                onClick={() => setWishlistOpen(false)}
              >
                <Link href="/products">{dict.common.products}</Link>
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {wishlist.map((item) => {
                const compared = isCompared(item.productId);
                return (
                  <li
                    key={item.productId}
                    className="flex gap-3.5 py-4 first:pt-0"
                  >
                    <Link
                      href={`/products/${item.slug}`}
                      onClick={() => setWishlistOpen(false)}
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
                          <Heart className="size-4" aria-hidden="true" />
                        </div>
                      )}
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          {item.categoryName && (
                            <p className="truncate text-[11px] text-text-muted">
                              {item.categoryName}
                            </p>
                          )}
                          <Link
                            href={`/products/${item.slug}`}
                            onClick={() => setWishlistOpen(false)}
                            className="line-clamp-2 text-sm font-medium leading-snug text-foreground hover:text-primary"
                          >
                            {item.name}
                          </Link>
                          <p className="mt-1 font-mono text-xs font-semibold text-foreground tm-tabular">
                            {item.price > 0
                              ? formatPrice(item.price, 'VND', locale)
                              : isEn
                                ? 'Contact for quote'
                                : 'Liên hệ báo giá'}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => void toggleWishlist(item)}
                          aria-label={
                            isEn
                              ? `Remove ${item.name} from saved`
                              : `Bỏ lưu ${item.name}`
                          }
                          className="rounded p-1 text-text-muted transition-colors hover:bg-subtle hover:text-status-danger cursor-pointer"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.price > 0 ? (
                          <button
                            type="button"
                            onClick={() => void handleAddToCart(item)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-subtle/80 px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground cursor-pointer whitespace-nowrap"
                          >
                            <ShoppingBag
                              className="size-3"
                              aria-hidden="true"
                            />
                            <span>{dict.product.quickAdd}</span>
                          </button>
                        ) : (
                          <Link
                            href={`/products/${item.slug}`}
                            onClick={() => setWishlistOpen(false)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-subtle/80 px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary whitespace-nowrap"
                          >
                            <span>{isEn ? 'View details' : 'Xem chi tiết'}</span>
                            <ArrowUpRight className="size-3" aria-hidden="true" />
                          </Link>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            toggleCompare({
                              id: item.productId,
                              slug: item.slug,
                              name: item.name,
                              thumbnailUrl: item.thumbnailUrl || undefined,
                              priceAmount:
                                item.price > 0 ? item.price : undefined,
                              currency: 'VND',
                              categoryName: item.categoryName,
                              canonicalPath: `/products/${item.slug}`,
                            })
                          }
                          className={cn(
                            'inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                            compared
                              ? 'border-primary/40 bg-primary/10 text-primary'
                              : 'border-border bg-elevated text-text-secondary hover:text-foreground'
                          )}
                        >
                          <ArrowLeftRight
                            className="size-3"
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
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer actions */}
        {count > 0 && (
          <div className="border-t border-border bg-elevated px-5 py-4 space-y-2">
            {count >= 2 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCompareAll}
                className="w-full gap-1.5"
              >
                <ArrowLeftRight className="size-3.5" aria-hidden="true" />
                <span>
                  {isEn
                    ? `Compare top ${Math.min(3, count)} saved`
                    : `So sánh ${Math.min(3, count)} sản phẩm đã lưu`}
                </span>
              </Button>
            )}
            <Button
              asChild
              size="default"
              className="w-full"
              onClick={() => setWishlistOpen(false)}
            >
              <Link href={inquiryHref}>
                <span>
                  {isEn
                    ? 'Request quote for saved items'
                    : 'Yêu cầu báo giá danh sách này'}
                </span>
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
