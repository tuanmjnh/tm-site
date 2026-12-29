'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Menu,
  Settings,
  ShoppingBag,
  User,
} from 'lucide-react';
import type { NavLinkDTO } from '@/lib/api/schemas';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useCart } from '@/components/commerce/cart-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { cn } from '@/lib/utils';

function getItemKey(item: NavLinkDTO, idx: number): string {
  return item.id ?? `${item.href}::${item.label}::${idx}`;
}

export function MobileNavSheet({
  brandName,
  brandLogoUrl,
  links,
  onOpenSettings,
}: {
  brandName: string;
  brandLogoUrl?: string;
  links: NavLinkDTO[];
  onOpenSettings?: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [levelStack, setLevelStack] = React.useState<NavLinkDTO[]>([]);
  const [slideDir, setSlideDir] = React.useState<1 | -1>(1);
  const pathname = usePathname();
  const { locale, dict } = useLocale();
  const { wishlist, totalCount, setWishlistOpen } = useCart();
  const isEn = locale === 'en';
  const resolvedLogoUrl = brandLogoUrl || '/tenants/default/logo.svg';

  const currentParent =
    levelStack.length > 0 ? levelStack[levelStack.length - 1] : null;
  const previousParent =
    levelStack.length > 1 ? levelStack[levelStack.length - 2] : null;
  const currentItems = currentParent?.children ?? links;
  const levelKey = currentParent
    ? `lvl-${levelStack.length}-${currentParent.id ?? currentParent.label}`
    : 'lvl-root';

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setLevelStack([]);
      setSlideDir(1);
    }
  }

  function enterLevel(item: NavLinkDTO) {
    if (!item.children || item.children.length === 0) return;
    setSlideDir(1);
    setLevelStack((prev) => [...prev, item]);
  }

  function goBack() {
    setSlideDir(-1);
    setLevelStack((prev) => prev.slice(0, -1));
  }

  function closeSheet() {
    setOpen(false);
    setLevelStack([]);
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={dict.header.menu}
          className="size-8 lg:hidden text-text-secondary hover:text-foreground"
        >
          <Menu className="size-4" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="flex w-[300px] sm:w-[360px] flex-col p-0 overflow-hidden"
      >
        <SheetHeader className="border-b border-border px-5 py-4 text-left shrink-0">
          <SheetTitle className="flex items-center gap-2.5 truncate pr-8 text-base">
            <Image
              src={resolvedLogoUrl}
              alt={brandName}
              width={24}
              height={24}
              referrerPolicy="no-referrer"
              className="size-6 rounded-md object-contain shrink-0 ring-1 ring-border/80"
            />
            <span className="truncate">{brandName}</span>
          </SheetTitle>
          <SheetDescription className="sr-only">
            {dict.header.menu}
          </SheetDescription>
        </SheetHeader>

        {/* Level-by-level horizontal drill-down navigation */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-4">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={levelKey}
              initial={false}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: slideDir * -20 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-3 animate-in fade-in-0 duration-150"
            >
              {currentParent && (
                <div className="space-y-2 border-b border-border pb-3">
                  <button
                    type="button"
                    onClick={goBack}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-text-secondary transition-colors hover:bg-subtle hover:text-foreground cursor-pointer"
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                    <span className="truncate">
                      {previousParent
                        ? previousParent.label
                        : isEn
                          ? 'Main menu'
                          : 'Menu chính'}
                    </span>
                  </button>

                  <div className="flex items-center justify-between gap-2 px-2">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {currentParent.label}
                    </p>
                    {currentParent.href && currentParent.href !== '#' && (
                      <Link
                        href={currentParent.href}
                        target={
                          currentParent.linkType === 'external' ||
                          currentParent.openInNewTab
                            ? '_blank'
                            : undefined
                        }
                        rel={
                          currentParent.linkType === 'external' ||
                          currentParent.openInNewTab
                            ? 'noopener noreferrer'
                            : undefined
                        }
                        onClick={closeSheet}
                        className="shrink-0 text-xs font-medium text-primary hover:underline whitespace-nowrap"
                      >
                        {isEn ? 'View all' : 'Xem tất cả'}
                      </Link>
                    )}
                  </div>
                </div>
              )}

              <nav
                aria-label={
                  currentParent ? currentParent.label : 'Mobile menu'
                }
                className="flex flex-col gap-1"
              >
                {currentItems.map((item, idx) => {
                  const hasChildren = Boolean(
                    item.children && item.children.length > 0
                  );
                  const isExternal =
                    item.linkType === 'external' || item.openInNewTab;
                  const active =
                    pathname === item.href ||
                    (item.href !== '/' && pathname?.startsWith(item.href));

                  return (
                    <div
                      key={getItemKey(item, idx)}
                      className={cn(
                        'flex items-center rounded-lg transition-colors',
                        active
                          ? 'bg-subtle text-foreground font-medium'
                          : 'text-text-secondary hover:bg-subtle hover:text-foreground'
                      )}
                    >
                      <Link
                        href={item.href}
                        target={isExternal ? '_blank' : undefined}
                        rel={isExternal ? 'noopener noreferrer' : undefined}
                        onClick={closeSheet}
                        className="flex min-h-[44px] min-w-0 flex-1 items-center gap-1.5 px-3 py-2.5 text-sm font-medium"
                      >
                        <span className="truncate">{item.label}</span>
                        {isExternal && (
                          <ExternalLink
                            className="size-3 shrink-0 opacity-60"
                            aria-hidden="true"
                          />
                        )}
                      </Link>

                      {hasChildren && (
                        <button
                          type="button"
                          aria-label={
                            isEn
                              ? `Open ${item.label} submenu`
                              : `Mở danh mục con ${item.label}`
                          }
                          onClick={() => enterLevel(item)}
                          className="flex size-11 shrink-0 items-center justify-center rounded-lg text-text-muted hover:text-foreground cursor-pointer"
                        >
                          <ChevronRight
                            className="size-4"
                            aria-hidden="true"
                          />
                        </button>
                      )}
                    </div>
                  );
                })}
              </nav>
            </motion.div>
          </AnimatePresence>

          {levelStack.length === 0 && (
            <>
              <Separator className="my-5" />

              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    closeSheet();
                    setWishlistOpen(true);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-text-secondary hover:bg-subtle hover:text-foreground cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Heart className="size-4" aria-hidden="true" />
                    <span>{isEn ? 'Saved products' : 'Sản phẩm yêu thích'}</span>
                  </span>
                  {wishlist.length > 0 && (
                    <span className="rounded-md bg-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground tm-tabular">
                      {wishlist.length}
                    </span>
                  )}
                </button>
                <Link
                  href="/cart"
                  onClick={closeSheet}
                  className="flex min-h-[44px] items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-text-secondary hover:bg-subtle hover:text-foreground"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <ShoppingBag className="size-4" aria-hidden="true" />
                    <span>{dict.common.cart}</span>
                  </span>
                  {totalCount > 0 && (
                    <span className="rounded-md bg-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground tm-tabular">
                      {totalCount}
                    </span>
                  )}
                </Link>
                <Link
                  href="/account"
                  onClick={closeSheet}
                  className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-text-secondary hover:bg-subtle hover:text-foreground"
                >
                  <User className="size-4" aria-hidden="true" />
                  <span>{dict.common.account}</span>
                </Link>
              </div>

              {onOpenSettings && (
                <>
                  <Separator className="my-5" />
                  <button
                    type="button"
                    onClick={() => {
                      closeSheet();
                      window.setTimeout(() => onOpenSettings(), 80);
                    }}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl border border-border bg-subtle/50 px-3.5 py-2.5 text-left text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-subtle cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Settings className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="truncate">{dict.header.openCustomizer}</span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
