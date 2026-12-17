'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Compass,
  Home,
  PackageSearch,
  Phone,
  QrCode,
  ShoppingBag,
  Store,
  User,
  type LucideIcon,
} from 'lucide-react';
import type { NavLinkDTO } from '@/lib/api/schemas';
import { useCart } from '@/components/commerce/cart-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { SPRING_SNAPPY } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

function resolveQuickIcon(href: string): LucideIcon {
  const path = href.toLowerCase();
  if (path === '/') return Home;
  if (path.startsWith('/products') || path.startsWith('/categories')) {
    return Store;
  }
  if (path.startsWith('/articles') || path.startsWith('/content')) {
    return BookOpen;
  }
  if (path.startsWith('/scan')) return QrCode;
  if (path.startsWith('/account')) return User;
  if (path.startsWith('/orders')) return PackageSearch;
  if (path.startsWith('/contact')) return Phone;
  return Compass;
}

export function MobileBottomNav({
  bottomQuick,
}: {
  bottomQuick?: NavLinkDTO[];
}) {
  const pathname = usePathname();
  const { dict } = useLocale();
  const { totalCount, setDrawerOpen } = useCart();

  const fallbackItems: NavLinkDTO[] = [
    { href: '/', label: dict.common.home },
    { href: '/products', label: dict.common.products },
    { href: '/scan', label: dict.common.scanQr },
    { href: '/account', label: dict.common.account },
  ];

  const resolvedLinks = (
    bottomQuick && bottomQuick.length >= 2 ? bottomQuick : fallbackItems
  )
    .filter((item) => item.href !== '/cart')
    .slice(0, 4);

  const items = resolvedLinks.map((item) => ({
    ...item,
    Icon: resolveQuickIcon(item.href),
  }));

  const leading = items.slice(0, 3);
  const trailing = items.slice(3);

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border tm-glass pwa-bottom-nav md:hidden"
    >
      <div
        className={cn(
          'grid h-14 items-center',
          items.length === 4
            ? 'grid-cols-5'
            : items.length === 3
              ? 'grid-cols-4'
              : 'grid-cols-3'
        )}
      >
        {leading.map(({ href, label, Icon }) => {
          const active =
            pathname === href || (href !== '/' && pathname?.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
                active ? 'text-primary' : 'text-text-secondary'
              )}
            >
              {active && (
                <motion.span
                  layoutId="mobile-bottom-nav-indicator"
                  transition={SPRING_SNAPPY}
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-primary"
                />
              )}
              <motion.span whileTap={{ scale: 0.88 }}>
                <Icon className="size-4.5" aria-hidden="true" />
              </motion.span>
              <span className="truncate max-w-[68px]">{label}</span>
            </Link>
          );
        })}

        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => setDrawerOpen(true)}
          className="relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-text-secondary transition-colors cursor-pointer"
        >
          <span className="relative">
            <ShoppingBag className="size-4.5" aria-hidden="true" />
            <AnimatePresence>
              {totalCount > 0 && (
                <motion.span
                  key={totalCount}
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={SPRING_SNAPPY}
                  className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-semibold text-primary-foreground tm-tabular"
                >
                  {totalCount > 99 ? '99+' : totalCount}
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          <span className="truncate max-w-[68px]">{dict.common.cart}</span>
        </motion.button>

        {trailing.map(({ href, label, Icon }) => {
          const active =
            pathname === href || (href !== '/' && pathname?.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
                active ? 'text-primary' : 'text-text-secondary'
              )}
            >
              {active && (
                <motion.span
                  layoutId="mobile-bottom-nav-indicator"
                  transition={SPRING_SNAPPY}
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-primary"
                />
              )}
              <motion.span whileTap={{ scale: 0.88 }}>
                <Icon className="size-4.5" aria-hidden="true" />
              </motion.span>
              <span className="truncate max-w-[68px]">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
