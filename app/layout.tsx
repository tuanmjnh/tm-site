import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/site/theme-provider';
import { LocaleProvider } from '@/components/i18n/locale-provider';
import { AppearanceProvider } from '@/components/site/appearance-provider';
import { FirebaseAuthProvider } from '@/components/firebase/firebase-provider';
import { CartProvider } from '@/components/commerce/cart-provider';
import { SiteShell } from '@/components/layout/site-shell';
import {
  OfflineIndicator,
  ServiceWorkerRegistrar,
} from '@/components/pwa/pwa-controls';
import { Toaster } from '@/components/ui/sonner';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { loadBootstrap, loadNavigation } from '@/server/loaders/storefront';
import type { PublicBootstrapDTO, PublicNavigationDTO } from '@/lib/api/schemas';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafb' },
    { media: '(prefers-color-scheme: dark)', color: '#090a0d' },
  ],
  width: 'device-width',
  initialScale: 1,
};

const FALLBACK_BOOTSTRAP: PublicBootstrapDTO = {
  brand: {
    name: 'TM Studio',
    tagline: 'Thiết bị kiến trúc & không gian làm việc tinh gọn',
    description:
      'Cửa hàng trực tuyến chiếu sáng kiến trúc, hệ bàn làm việc nhôm CNC, tiêu âm và phần cứng chính xác.',
    ogImageUrl: '/images/hero-studio-lighting.jpg',
  },
  locale: 'vi',
  supportedLocales: ['vi', 'en'],
  currency: 'VND',
  contact: {
    email: 'hello@tm-site.example',
    phone: '+84 28 3890 1200',
    address: 'TP. Hồ Chí Minh, Việt Nam',
    hours: 'Thứ 2 – Thứ 7 · 08:30 – 18:30',
  },
  features: {
    accountEnabled: true,
    commerceEnabled: true,
    searchEnabled: true,
  },
};

const FALLBACK_NAVIGATION: PublicNavigationDTO = {
  primary: [
    { label: 'Sản phẩm', href: '/products' },
    { label: 'Bài viết', href: '/articles' },
    { label: 'Giới thiệu', href: '/about' },
    { label: 'Quét QR', href: '/scan' },
    { label: 'Liên hệ', href: '/contact' },
  ],
  footerColumns: [
    {
      title: 'Khám phá',
      links: [
        { label: 'Trang chủ', href: '/' },
        { label: 'Sản phẩm', href: '/products' },
        { label: 'Bài viết', href: '/articles' },
        { label: 'Giới thiệu', href: '/about' },
      ],
    },
  ],
  legalLinks: [],
};

export async function generateMetadata(): Promise<Metadata> {
  const env = getServerEnv();
  const locale = await getServerLocale();
  const isEn = locale === 'en';
  const titleDefault = isEn
    ? 'TM Studio — Architectural Lighting & Workspace Hardware'
    : 'TM Studio — Thiết bị kiến trúc & không gian làm việc';
  const description = isEn
    ? 'Shop CRI 97+ architectural task lighting, CNC aluminum monitor risers, ISO 354 acoustic panels, and precision desk hardware.'
    : 'Cửa hàng thiết bị chiếu sáng kiến trúc CRI 97+, kệ màn hình nhôm CNC, tấm tiêu âm ISO 354 và phụ kiện bàn làm việc chính hãng.';

  return {
    metadataBase: new URL(env.appUrl),
    title: {
      default: titleDefault,
      template: '%s — TM Studio',
    },
    description,
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title: 'TM Studio',
    },
    icons: {
      icon: [
        { url: '/icon.svg', type: 'image/svg+xml' },
        { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      ],
      apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    },
    openGraph: {
      title: titleDefault,
      description,
      type: 'website',
      siteName: 'TM Studio',
      images: [
        {
          url: '/images/hero-studio-lighting.jpg',
          width: 1200,
          height: 675,
          alt: titleDefault,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: titleDefault,
      description,
      images: ['/images/hero-studio-lighting.jpg'],
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getServerLocale();
  let bootstrap = FALLBACK_BOOTSTRAP;
  let navigation = FALLBACK_NAVIGATION;

  try {
    const [bootRes, navRes] = await Promise.all([
      loadBootstrap(locale),
      loadNavigation(locale),
    ]);
    bootstrap = bootRes.data;
    navigation = navRes.data;
  } catch {
    // Keep shell operational if upstream is unreachable
  }

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <LocaleProvider initialLocale={locale}>
            <AppearanceProvider>
              <FirebaseAuthProvider>
                <CartProvider>
                  <ServiceWorkerRegistrar />
                  <SiteShell bootstrap={bootstrap} navigation={navigation}>
                    {children}
                  </SiteShell>
                  <OfflineIndicator />
                  <Toaster position="bottom-right" />
                </CartProvider>
              </FirebaseAuthProvider>
            </AppearanceProvider>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
