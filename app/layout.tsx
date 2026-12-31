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
import {
  DEFAULT_BRAND_DESCRIPTION_EN,
  DEFAULT_BRAND_DESCRIPTION_VI,
  DEFAULT_BRAND_TAGLINE_EN,
  DEFAULT_BRAND_TAGLINE_VI,
  localizeBrandDescription,
  localizeBrandTagline,
} from '@/lib/storefront/display-labels';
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

function getFallbackBootstrap(locale: 'vi' | 'en'): PublicBootstrapDTO {
  const isEn = locale === 'en';
  return {
    brand: {
      name: 'TM-Site',
      tagline: isEn ? DEFAULT_BRAND_TAGLINE_EN : DEFAULT_BRAND_TAGLINE_VI,
      description: isEn
        ? DEFAULT_BRAND_DESCRIPTION_EN
        : DEFAULT_BRAND_DESCRIPTION_VI,
      logoUrl: '/tenants/default/logo.svg',
      ogImageUrl: '/tenants/default/pwa-512.png',
    },
    locale,
    supportedLocales: ['vi', 'en'],
    currency: 'VND',
    contact: {
      email: 'hello@tm-site.example',
      phone: '+84 28 3890 1200',
      address: isEn
        ? 'Ho Chi Minh City, Vietnam'
        : 'TP. Hồ Chí Minh, Việt Nam',
      hours: isEn
        ? 'Mon – Sat · 08:30 – 18:30 (GMT+7)'
        : 'Thứ 2 – Thứ 7 · 08:30 – 18:30',
      locations: [],
    },
    features: {
      accountEnabled: true,
      commerceEnabled: true,
      searchEnabled: true,
    },
  };
}

function getFallbackNavigation(locale: 'vi' | 'en'): PublicNavigationDTO {
  const isEn = locale === 'en';
  return {
    primary: [
      { label: isEn ? 'Products' : 'Sản phẩm', href: '/products' },
      { label: isEn ? 'Articles' : 'Bài viết', href: '/articles' },
      { label: isEn ? 'About' : 'Giới thiệu', href: '/about' },
      { label: isEn ? 'Contact' : 'Liên hệ', href: '/contact' },
    ],
    footerColumns: [
      {
        title: isEn ? 'Explore' : 'Khám phá',
        links: [
          { label: isEn ? 'Home' : 'Trang chủ', href: '/' },
          { label: isEn ? 'Products' : 'Sản phẩm', href: '/products' },
          { label: isEn ? 'Articles' : 'Bài viết', href: '/articles' },
          { label: isEn ? 'About' : 'Giới thiệu', href: '/about' },
        ],
      },
      {
        title: isEn ? 'Support & Shopping' : 'Hỗ trợ & Mua sắm',
        links: [
          { label: isEn ? 'Shopping Cart' : 'Giỏ hàng', href: '/cart' },
          {
            label: isEn ? 'Order Lookup' : 'Tra cứu đơn hàng',
            href: '/orders/lookup',
          },
          { label: isEn ? 'Account' : 'Tài khoản', href: '/account' },
          { label: isEn ? 'Contact' : 'Liên hệ', href: '/contact' },
        ],
      },
      {
        title: isEn ? 'Policies & Info' : 'Chính sách & Thông tin',
        links: [
          { label: isEn ? 'About Us' : 'Giới thiệu', href: '/about' },
          {
            label: isEn ? 'Warranty Policy' : 'Chính sách bảo hành',
            href: '/content/chinh-sach-bao-hanh',
          },
          {
            label: isEn ? 'Shipping & Installation' : 'Vận chuyển & Lắp đặt',
            href: '/content/chinh-sach-van-chuyen',
          },
          {
            label: isEn ? 'FAQ' : 'Câu hỏi thường gặp',
            href: '/content/cau-hoi-thuong-gap',
          },
        ],
      },
    ],
    legalLinks: [
      {
        label: isEn ? 'Privacy Policy' : 'Chính sách bảo mật',
        href: '/privacy',
        linkType: 'internal',
      },
      {
        label: isEn ? 'Terms of Service' : 'Điều khoản sử dụng',
        href: '/terms',
        linkType: 'internal',
      },
    ],
    bottomQuick: [
      { label: isEn ? 'Home' : 'Trang chủ', href: '/' },
      { label: isEn ? 'Products' : 'Sản phẩm', href: '/products' },
      { label: isEn ? 'Scan QR' : 'Quét QR', href: '/scan' },
      { label: isEn ? 'Account' : 'Tài khoản', href: '/account' },
    ],
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const env = getServerEnv();
  const locale = await getServerLocale();
  const tenantBranding = resolvePublicTenantBranding(env.tenantCode);

  let brandName = tenantBranding.brand.name || 'TM-Site';
  let tagline = localizeBrandTagline(tenantBranding.brand.tagline, locale);
  let description = localizeBrandDescription(
    tenantBranding.brand.description,
    locale
  );

  let seoDefaultTitle: string | undefined;
  let seoDefaultDescription: string | undefined;
  let seoOgImage: string | undefined;

  try {
    const { data: bootstrap } = await loadBootstrap(locale);
    if (bootstrap.brand.name) brandName = bootstrap.brand.name;
    if (bootstrap.brand.tagline) {
      tagline = localizeBrandTagline(bootstrap.brand.tagline, locale);
    }
    if (bootstrap.brand.description) {
      description = localizeBrandDescription(bootstrap.brand.description, locale);
    }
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
  let bootstrap = getFallbackBootstrap(locale);
  let navigation = getFallbackNavigation(locale);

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
