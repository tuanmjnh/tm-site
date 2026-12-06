'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { QrCode, User as UserIcon } from 'lucide-react';
import type { NavLinkDTO } from '@/lib/api/schemas';
import { Button } from '@/components/ui/button';
import { SiteContainer } from '@/components/site/site-container';
import { SearchOverlay } from '@/components/site/search-overlay';
import { AppearanceCustomizerSheet } from '@/components/site/appearance-customizer-sheet';
import { CartDrawer } from '@/components/commerce/cart-drawer';
import { MobileNavSheet } from '@/components/layout/mobile-nav-sheet';
import { useFirebaseAuth } from '@/components/firebase/firebase-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { SPRING_SNAPPY } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

export function SiteHeader({
  brandName,
  primaryLinks,
  searchEnabled = true,
}: {
  brandName: string;
  primaryLinks: NavLinkDTO[];
  searchEnabled?: boolean;
}) {
  const pathname = usePathname();
  const { dict } = useLocale();
  const { user, syncAppearancePreferences } = useFirebaseAuth();
  const visibleLinks = primaryLinks.slice(0, 5);

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-border tm-glass">
      <SiteContainer className="flex h-full items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <Link
          href="/"
          className="text-base font-semibold tracking-tight text-foreground whitespace-nowrap shrink-0 transition-opacity hover:opacity-80"
        >
          {brandName}
        </Link>

        {/* Zone 2: 4–5 concise single-line text nav links with sliding spring indicator */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 h-full"
        >
          {visibleLinks.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== '/' && pathname?.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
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
            );
          })}
        </nav>

        {/* Zone 3: Functional utilities + Account / Cart */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {searchEnabled && <SearchOverlay />}

          <Button
            asChild
            variant="ghost"
            size="icon-sm"
            className="hidden sm:inline-flex text-text-secondary hover:text-foreground"
          >
            <Link
              href="/scan"
              aria-label={dict.header.openQrScanner}
              title={dict.header.openQrScanner}
            >
              <QrCode className="size-4" aria-hidden="true" />
            </Link>
          </Button>

          <AppearanceCustomizerSheet
            isSignedIn={Boolean(user)}
            onSyncPreferences={(prefs) => void syncAppearancePreferences(prefs)}
          />

          <CartDrawer />

          <Button
            asChild
            variant={user ? 'ghost' : 'default'}
            size={user ? 'icon-sm' : 'sm'}
            className={cn(
              'hidden sm:inline-flex ml-1 whitespace-nowrap shrink-0',
              user && 'rounded-full overflow-hidden p-0'
            )}
          >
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
            >
              {user ? (
                user.photoURL ? (
                  <Image
                    src={user.photoURL}
                    alt={user.displayName ?? 'Account'}
                    width={32}
                    height={32}
                    referrerPolicy="no-referrer"
                    className="size-8 rounded-full object-cover border border-border"
                  />
                ) : (
                  <UserIcon className="size-4" aria-hidden="true" />
                )
              ) : (
                <span>{dict.common.account}</span>
              )}
            </Link>
          </Button>

          <MobileNavSheet brandName={brandName} links={visibleLinks} />
        </div>
      </SiteContainer>
    </header>
  );
}
