import * as React from 'react';
import type { PublicBootstrapDTO, PublicNavigationDTO } from '@/lib/api/schemas';
import { AnnouncementBar } from '@/components/layout/announcement-bar';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';
import { CompareTray } from '@/components/storefront/compare-tray';
import { QuickConsultationBar } from '@/components/site/quick-consultation-bar';
import {
  BackToTopButton,
  PageTransition,
} from '@/components/motion/motion-primitives';

export function SiteShell({
  bootstrap,
  navigation,
  children,
}: {
  bootstrap: PublicBootstrapDTO;
  navigation: PublicNavigationDTO;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        {bootstrap.locale === 'en'
          ? 'Skip to main content'
          : 'Chuyển tới nội dung chính'}
      </a>
      <AnnouncementBar announcement={bootstrap.announcement} />
      <SiteHeader
        brandName={bootstrap.brand.name}
        brandLogoUrl={bootstrap.brand.logoUrl}
        primaryLinks={navigation.primary}
        searchEnabled={bootstrap.features.searchEnabled}
      />
      <main id="main-content" className="flex-1">
        <PageTransition>{children}</PageTransition>
      </main>
      <SiteFooter bootstrap={bootstrap} navigation={navigation} />
      <CompareTray />
      <BackToTopButton locale={bootstrap.locale} />
      <QuickConsultationBar
        contact={bootstrap.contact}
        brandName={bootstrap.brand.name}
      />
      <MobileBottomNav bottomQuick={navigation.bottomQuick} />
    </div>
  );
}
