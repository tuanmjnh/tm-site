'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  User as UserIcon,
} from 'lucide-react';
import type { NavLinkDTO } from '@/lib/api/schemas';
import { SiteContainer } from '@/components/site/site-container';
import { SearchOverlay } from '@/components/site/search-overlay';
import { AppearanceCustomizerSheet } from '@/components/site/appearance-customizer-sheet';
import { CartDrawer } from '@/components/commerce/cart-drawer';
import { WishlistDrawer } from '@/components/commerce/wishlist-drawer';
import { MobileNavSheet } from '@/components/layout/mobile-nav-sheet';
import { useFirebaseAuth } from '@/components/firebase/firebase-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { SPRING_SNAPPY } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

function getNavItemKey(item: NavLinkDTO, index?: number): string {
  return item.id ?? `${item.href}::${item.label}::${index ?? 0}`;
}

function getSubtreeDepth(item: NavLinkDTO, current = 0): number {
  if (!item.children || item.children.length === 0) return current;
  let deepest = current + 1;
  for (const child of item.children) {
    const childDepth = getSubtreeDepth(child, current + 1);
    if (childDepth > deepest) deepest = childDepth;
  }
  return deepest;
}

function isLinkOrDescendantActive(
  item: NavLinkDTO,
  pathname: string | null
): boolean {
  if (!pathname) return false;
  if (
    pathname === item.href ||
    (item.href !== '/' && pathname.startsWith(item.href))
  ) {
    return true;
  }
  if (!item.children || item.children.length === 0) return false;
  return item.children.some((child) => isLinkOrDescendantActive(child, pathname));
}

function DesktopNavItem({
  item,
  pathname,
  locale,
}: {
  item: NavLinkDTO;
  pathname: string | null;
  locale: 'vi' | 'en';
}) {
  const [openState, setOpenState] = React.useState<{
    open: boolean;
    pathname: string | null;
  }>({ open: false, pathname });
  const [activePath, setActivePath] = React.useState<NavLinkDTO[]>([]);
  const [alignRight, setAlignRight] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const closeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const open = openState.open && openState.pathname === pathname;
  const visibleActivePath = open ? activePath : [];

  const hasChildren = Boolean(item.children && item.children.length > 0);
  const subtreeDepth = React.useMemo(() => getSubtreeDepth(item), [item]);
  const active = isLinkOrDescendantActive(item, pathname);
  const isExternal = item.linkType === 'external' || item.openInNewTab;
  const isEn = locale === 'en';

  const clearCloseTimer = React.useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const updateAlignment = React.useCallback(() => {
    if (typeof window === 'undefined' || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const expectedWidth = Math.max(1, subtreeDepth) * 240;
    const spaceRight = window.innerWidth - rect.left - 16;
    const spaceLeft = rect.right - 16;
    setAlignRight(spaceRight < expectedWidth && spaceLeft > spaceRight);
  }, [subtreeDepth]);

  const openMenu = React.useCallback(() => {
    clearCloseTimer();
    updateAlignment();
    setOpenState((prev) => {
      if (!prev.open || prev.pathname !== pathname) {
        setActivePath([]);
      }
      return { open: true, pathname };
    });
  }, [clearCloseTimer, updateAlignment, pathname]);

  const scheduleClose = React.useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpenState({ open: false, pathname: null });
      setActivePath([]);
    }, 150);
  }, [clearCloseTimer]);

  const closeImmediately = React.useCallback(() => {
    clearCloseTimer();
    setOpenState({ open: false, pathname: null });
    setActivePath([]);
  }, [clearCloseTimer]);

  React.useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  // Close on Escape or outside click
  React.useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        closeImmediately();
      }
    }

    function handlePointerDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        closeImmediately();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open, closeImmediately]);

  if (!hasChildren) {
    return (
      <Link
        href={item.href}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        className={cn(
          'relative flex h-full items-center gap-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-foreground',
          active ? 'text-foreground' : 'text-text-secondary'
        )}
      >
        <span>{item.label}</span>
        {isExternal && (
          <ExternalLink className="size-3 opacity-60" aria-hidden="true" />
        )}
        {active && (
          <motion.span
            layoutId="desktop-nav-underline"
            transition={SPRING_SNAPPY}
            className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary"
          />
        )}
      </Link>
    );
  }

  // Build visible horizontal cascading columns from current hover/focus path
  const columns: { parent: NavLinkDTO; items: NavLinkDTO[]; depth: number }[] = [
    { parent: item, items: item.children!, depth: 0 },
  ];
  for (let i = 0; i < visibleActivePath.length; i += 1) {
    const selected = visibleActivePath[i];
    if (selected?.children && selected.children.length > 0) {
      columns.push({
        parent: selected,
        items: selected.children,
        depth: i + 1,
      });
    } else {
      break;
    }
  }

  function handleActivateNode(colDepth: number, node: NavLinkDTO) {
    if (node.children && node.children.length > 0) {
      setActivePath((prev) => [...prev.slice(0, colDepth), node]);
    } else {
      setActivePath((prev) => prev.slice(0, colDepth));
    }
  }

  return (
    <div
      ref={containerRef}
      className="relative flex h-full items-center"
      onMouseEnter={openMenu}
      onMouseLeave={scheduleClose}
    >
      <div className="flex h-full items-center gap-0.5">
        <Link
          href={item.href}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          onClick={closeImmediately}
          className={cn(
            'relative flex h-full items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-foreground',
            active ? 'text-foreground' : 'text-text-secondary'
          )}
        >
          <span>{item.label}</span>
          {active && (
            <motion.span
              layoutId="desktop-nav-underline"
              transition={SPRING_SNAPPY}
              className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary"
            />
          )}
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={item.label}
          onClick={() => {
            if (open) {
              closeImmediately();
            } else {
              openMenu();
            }
          }}
          className="flex items-center p-1 text-text-secondary hover:text-foreground cursor-pointer"
        >
          <ChevronDown
            className={cn(
              'size-3.5 transition-transform duration-150',
              open && 'rotate-180'
            )}
            aria-hidden="true"
          />
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleClose}
            className={cn(
              'absolute top-full z-50 pt-1.5 animate-in fade-in-0 slide-in-from-top-1 duration-150',
              alignRight ? 'right-0' : 'left-0'
            )}
          >
            <div
              role="menu"
              aria-label={item.label}
              className={cn(
                'flex items-stretch rounded-xl border border-border bg-elevated shadow-lg max-w-[calc(100vw-2rem)] overflow-x-auto',
                alignRight && 'flex-row-reverse'
              )}
            >
              {columns.map((col) => {
                const selectedAtDepth = visibleActivePath[col.depth];
                const selectedKey = selectedAtDepth
                  ? getNavItemKey(selectedAtDepth)
                  : null;
                const parentExternal =
                  col.parent.linkType === 'external' || col.parent.openInNewTab;

                return (
                  <div
                    key={`${col.depth}-${getNavItemKey(col.parent)}`}
                    className={cn(
                      'w-60 shrink-0 flex flex-col max-h-[min(68vh,420px)]',
                      col.depth > 0 &&
                        (alignRight
                          ? 'border-r border-border'
                          : 'border-l border-border')
                    )}
                  >
                    {/* Subtle level context header for Level 2+ cascading columns */}
                    {col.depth > 0 && (
                      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2 bg-subtle/40 shrink-0">
                        <span
                          className="truncate text-xs font-semibold text-foreground"
                          title={col.parent.label}
                        >
                          {col.parent.label}
                        </span>
                        {col.parent.href && col.parent.href !== '#' && (
                          <Link
                            href={col.parent.href}
                            target={parentExternal ? '_blank' : undefined}
                            rel={
                              parentExternal ? 'noopener noreferrer' : undefined
                            }
                            onClick={closeImmediately}
                            className="shrink-0 text-xs font-medium text-primary hover:underline whitespace-nowrap"
                          >
                            {isEn ? 'View all' : 'Xem tất cả'}
                          </Link>
                        )}
                      </div>
                    )}

                    <ul className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
                      {col.items.map((entry, idx) => {
                        const entryKey = getNavItemKey(entry, idx);
                        const entryHasChildren = Boolean(
                          entry.children && entry.children.length > 0
                        );
                        const entryExternal =
                          entry.linkType === 'external' || entry.openInNewTab;
                        const entryActive = isLinkOrDescendantActive(
                          entry,
                          pathname
                        );
                        const isBranchExpanded =
                          entryHasChildren &&
                          selectedKey === getNavItemKey(entry);

                        return (
                          <li
                            key={entryKey}
                            onMouseEnter={() =>
                              handleActivateNode(col.depth, entry)
                            }
                          >
                            <div
                              className={cn(
                                'flex items-center rounded-lg transition-colors',
                                isBranchExpanded || entryActive
                                  ? 'bg-subtle text-foreground font-medium'
                                  : 'text-text-secondary hover:bg-subtle hover:text-foreground'
                              )}
                            >
                              <Link
                                href={entry.href}
                                target={entryExternal ? '_blank' : undefined}
                                rel={
                                  entryExternal
                                    ? 'noopener noreferrer'
                                    : undefined
                                }
                                onFocus={() =>
                                  handleActivateNode(col.depth, entry)
                                }
                                onClick={closeImmediately}
                                title={entry.label}
                                className="flex min-w-0 flex-1 items-center gap-1.5 px-3 py-2 text-sm leading-snug"
                              >
                                <span className="truncate">{entry.label}</span>
                                {entryExternal && (
                                  <ExternalLink
                                    className="size-3 shrink-0 opacity-60"
                                    aria-hidden="true"
                                  />
                                )}
                              </Link>

                              {entryHasChildren && (
                                <button
                                  type="button"
                                  aria-label={entry.label}
                                  aria-expanded={isBranchExpanded}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleActivateNode(col.depth, entry);
                                  }}
                                  className="flex size-8 shrink-0 items-center justify-center rounded-md text-text-muted hover:text-foreground cursor-pointer"
                                >
                                  {alignRight ? (
                                    <ChevronLeft
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <ChevronRight
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                  )}
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SiteHeader({
  brandName,
  brandLogoUrl,
  primaryLinks,
  searchEnabled = true,
}: {
  brandName: string;
  brandLogoUrl?: string;
  primaryLinks: NavLinkDTO[];
  searchEnabled?: boolean;
}) {
  const pathname = usePathname();
  const { locale, dict } = useLocale();
  const { user, syncAppearancePreferences } = useFirebaseAuth();
  const visibleLinks = primaryLinks.slice(0, 6);
  const resolvedLogoUrl = brandLogoUrl || '/tenants/default/logo.svg';

  return (
    <header className="sticky top-0 z-40 border-b border-border tm-glass pwa-header">
      <SiteContainer className="flex h-14 items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand logo mark + wordmark */}
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
        >
          <Image
            src={resolvedLogoUrl}
            alt={brandName}
            width={28}
            height={28}
            priority
            referrerPolicy="no-referrer"
            className="size-7 rounded-[7px] object-contain shrink-0 ring-1 ring-border/80"
          />
          <span className="text-[15px] font-semibold tracking-tight text-foreground">
            {brandName}
          </span>
        </Link>

        {/* Zone 2: Horizontal cascading multi-level desktop navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 h-full"
        >
          {visibleLinks.map((item, idx) => (
            <DesktopNavItem
              key={getNavItemKey(item, idx)}
              item={item}
              pathname={pathname}
              locale={locale}
            />
          ))}
        </nav>

        {/* Zone 3: Balanced utility & account controls */}
        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center gap-0.5">
            {searchEnabled && <SearchOverlay />}

            <AppearanceCustomizerSheet
              isSignedIn={Boolean(user)}
              onSyncPreferences={(prefs) => void syncAppearancePreferences(prefs)}
            />
          </div>

          <span
            className="mx-1 hidden h-4 w-px bg-border sm:block"
            aria-hidden="true"
          />

          <div className="flex items-center gap-1">
            <WishlistDrawer />
            <CartDrawer />

            <Link
              href="/account"
              aria-label={
                user ? dict.header.myAccount : dict.header.signInGoogle
              }
              title={
                user
                  ? user.displayName ?? dict.header.myAccount
                  : dict.header.signInGoogle
              }
              className={cn(
                'hidden sm:inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                user
                  ? 'size-8 rounded-full border border-border bg-subtle/60 overflow-hidden hover:border-primary/45'
                  : 'h-8 gap-1.5 rounded-lg border border-border bg-subtle/60 px-2.5 text-xs font-medium text-foreground hover:border-primary/45 hover:bg-subtle'
              )}
            >
              {user ? (
                user.photoURL ? (
                  <Image
                    src={user.photoURL}
                    alt={user.displayName ?? dict.common.account}
                    width={32}
                    height={32}
                    referrerPolicy="no-referrer"
                    className="size-8 rounded-full object-cover"
                  />
                ) : (
                  <UserIcon className="size-3.5 text-text-secondary" aria-hidden="true" />
                )
              ) : (
                <>
                  <UserIcon
                    className="size-3.5 text-text-secondary"
                    aria-hidden="true"
                  />
                  <span>{dict.common.account}</span>
                </>
              )}
            </Link>
          </div>

          <MobileNavSheet
            brandName={brandName}
            brandLogoUrl={resolvedLogoUrl}
            links={visibleLinks}
          />
        </div>
      </SiteContainer>
    </header>
  );
}
