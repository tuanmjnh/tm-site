'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Home, QrCode, ShoppingBag, Store, User } from 'lucide-react';
import { useCart } from '@/components/commerce/cart-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { SPRING_SNAPPY } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

export function MobileBottomNav() {
  const pathname = usePathname();
  const { dict } = useLocale();
  const { totalCount, setDrawerOpen } = useCart();

  const items = [
    { href: '/', label: dict.common.home, Icon: Home },
    { href: '/products', label: dict.common.products, Icon: Store },
    { href: '/scan', label: dict.common.scanQr, Icon: QrCode },
    { href: '/account', label: dict.common.account, Icon: User },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 h-14 border-t border-border tm-glass md:hidden"
    >
      <div className="grid h-full grid-cols-5 items-center">
        {items.slice(0, 3).map(({ href, label, Icon }) => {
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
              <span className="truncate max-w-[64px]">{label}</span>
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
          <span className="truncate max-w-[64px]">{dict.common.cart}</span>
        </motion.button>

        {items.slice(3).map(({ href, label, Icon }) => {
          const active = pathname?.startsWith(href);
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
              <span className="truncate max-w-[64px]">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
