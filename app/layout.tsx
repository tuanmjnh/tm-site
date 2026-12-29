import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/site/theme-provider';
import { LocaleProvider } from '@/components/i18n/locale-provider';
import { AppearanceProvider } from '@/components/site/appearance-provider';
import { FirebaseAuthProvider } from '@/components/firebase/firebase-provider';
import { CartProvider } from '@/components/commerce/cart-provider';
import { CompareProvider } from '@/components/storefront/compare-provider';
import { QuickViewProvider } from '@/components/storefront/quick-view-provider';
import { ConsultationProvider } from '@/components/site/consultation-context';
import { SiteShell } from '@/components/layout/site-shell';
import {
  OfflineIndicator,
  ServiceWorkerRegistrar,
} from '@/components/pwa/pwa-controls';
import { Toaster } from '@/components/ui/sonner';
import { resolvePublicTenantBranding } from '@/lib/branding/tenant-assets';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { resolveAbsoluteMediaUrl } from '@/lib/seo/metadata';
import { buildDynamicOgImageUrl } from '@/lib/seo/og-url';
import { loadBootstrap, loadNavigation } from '@/server/loaders/storefront';
import type { PublicBootstrapDTO, PublicNavigationDTO } from '@/lib/api/schemas';

export function generateViewport(): Viewport {
  const env = getServerEnv();
  const tenantBranding = resolvePublicTenantBranding(env.tenantCode);

  return {
    themeColor: [
      { media: '(prefers-color-scheme: light)', color: '#fafafb' },
      {
        media: '(prefers-color-scheme: dark)',
        color: tenantBranding.brand.themeColor || '#0b101d',
      },
    ],
    width: 'device-width',
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
    viewportFit: 'cover',
  };
}

const FALLBACK_BOOTSTRAP: PublicBootstrapDTO = {
  brand: {
    name: 'TM-Site',
    tagline: 'Thiết bị kiến trúc & không gian làm việc tinh gọn',
    description:
      'Cửa hàng trực tuyến chiếu sáng kiến trúc, hệ bàn làm việc nhôm CNC, tiêu âm và phần cứng chính xác.',
    logoUrl: '/tenants/default/logo.svg',
    ogImageUrl: '/tenants/default/pwa-512.png',
  },
  locale: 'vi',
  supportedLocales: ['vi', 'en'],
  currency: 'VND',
  contact: {
    email: 'hello@tm-site.example',
    phone: '+84 28 3890 1200',
    address: 'TP. Hồ Chí Minh, Việt Nam',
    hours: 'Thứ 2 – Thứ 7 · 08:30 – 18:30',
    locations: [],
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
    {
      title: 'Hỗ trợ & Mua sắm',
      links: [
        { label: 'Giỏ hàng', href: '/cart' },
        { label: 'Tra cứu đơn hàng', href: '/orders/lookup' },
        { label: 'Tài khoản', href: '/account' },
        { label: 'Liên hệ', href: '/contact' },
      ],
    },
    {
      title: 'Chính sách & Thông tin',
      links: [
        { label: 'Giới thiệu', href: '/about' },
        { label: 'Chính sách bảo hành', href: '/content/chinh-sach-bao-hanh' },
        { label: 'Vận chuyển & Lắp đặt', href: '/content/chinh-sach-van-chuyen' },
        { label: 'Câu hỏi thường gặp', href: '/content/cau-hoi-thuong-gap' },
      ],
    },
  ],
  legalLinks: [
    { label: 'Chính sách bảo mật', href: '/privacy', linkType: 'internal' },
    { label: 'Điều khoản sử dụng', href: '/terms', linkType: 'internal' },
  ],
  bottomQuick: [
    { label: 'Trang chủ', href: '/' },
    { label: 'Sản phẩm', href: '/products' },
    { label: 'Quét QR', href: '/scan' },
    { label: 'Tài khoản', href: '/account' },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const env = getServerEnv();
  const locale = await getServerLocale();
  const isEn = locale === 'en';
  const tenantBranding = resolvePublicTenantBranding(env.tenantCode);

  let brandName = tenantBranding.brand.name || 'TM-Site';
  let tagline =
    tenantBranding.brand.tagline ||
    (isEn
      ? 'Architectural Lighting & Workspace Hardware'
      : 'Thiết bị kiến trúc & không gian làm việc');
  let description =
    tenantBranding.brand.description ||
    (isEn
      ? 'Official online storefront synchronized with TM-Admin public catalog.'
      : 'Cửa hàng trực tuyến chính hãng đồng bộ dữ liệu danh mục từ TM-Admin.');

  let seoDefaultTitle: string | undefined;
  let seoDefaultDescription: string | undefined;
  let seoOgImage: string | undefined;

  try {
    const { data: bootstrap } = await loadBootstrap(locale);
    if (bootstrap.brand.name) brandName = bootstrap.brand.name;
    if (bootstrap.brand.tagline) tagline = bootstrap.brand.tagline;
    if (bootstrap.brand.description) description = bootstrap.brand.description;
    if (bootstrap.seo?.defaultTitle) seoDefaultTitle = bootstrap.seo.defaultTitle;
    if (bootstrap.seo?.defaultDescription) {
      seoDefaultDescription = bootstrap.seo.defaultDescription;
    }
    if (bootstrap.seo?.ogImage) seoOgImage = bootstrap.seo.ogImage;
  } catch {
    // Keep tenant defaults if upstream is temporarily unavailable
  }

  const resolvedDescription = seoDefaultDescription || description;
  const titleDefault = seoDefaultTitle || `${brandName} — ${tagline}`;
  const dynamicBrandOgUrl = buildDynamicOgImageUrl(env.appUrl, {
    type: 'brand',
    locale,
  });
  const resolvedOgImageUrl =
    resolveAbsoluteMediaUrl(env.appUrl, seoOgImage) ?? dynamicBrandOgUrl;

  return {
    metadataBase: new URL(env.appUrl),
    manifest: '/manifest.webmanifest',
    title: {
      default: titleDefault,
      template: `%s — ${brandName}`,
    },
    description: resolvedDescription,
    verification: {
      google: '8Nq27oOglhBHBBpXx4anur6US2NeSvU4avlGflYpIS8',
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: 'black-translucent',
      title: brandName,
    },
    other: {
      'mobile-web-app-capable': 'yes',
    },
    icons: {
      icon: [
        { url: tenantBranding.favicons.svg, type: 'image/svg+xml' },
        {
          url: tenantBranding.favicons.ico,
          sizes: '16x16 32x32 48x48',
          type: 'image/x-icon',
        },
        { url: tenantBranding.assets.pwa192, sizes: '192x192', type: 'image/png' },
      ],
      shortcut: [tenantBranding.favicons.ico],
      apple: [
        {
          url: tenantBranding.assets.appleTouchIcon,
          sizes: '180x180',
          type: 'image/png',
        },
        {
          url: tenantBranding.assets.appleTouchIcon,
          sizes: '167x167',
          type: 'image/png',
        },
        {
          url: tenantBranding.assets.appleTouchIcon,
          sizes: '152x152',
          type: 'image/png',
        },
      ],
    },
    openGraph: {
      title: titleDefault,
      description: resolvedDescription,
      type: 'website',
      siteName: brandName,
      images: [
        {
          url: resolvedOgImageUrl,
          width: 1200,
          height: 630,
          alt: titleDefault,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: titleDefault,
      description: resolvedDescription,
      images: [resolvedOgImageUrl],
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
    <html lang={locale} data-scroll-behavior="smooth" suppressHydrationWarning>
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
                <CartProvider initialCommerceConfig={bootstrap.commerce}>
                  <CompareProvider>
                    <QuickViewProvider>
                      <ConsultationProvider>
                        <ServiceWorkerRegistrar />
                        <SiteShell bootstrap={bootstrap} navigation={navigation}>
                          {children}
                        </SiteShell>
                        <OfflineIndicator />
                        <Toaster position="bottom-right" />
                      </ConsultationProvider>
                    </QuickViewProvider>
                  </CompareProvider>
                </CartProvider>
              </FirebaseAuthProvider>
            </AppearanceProvider>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
