import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildDynamicOgImageUrl,
  formatOgPriceText,
  isSafeOgRasterImageUrl,
  truncateOgText,
} from '../lib/seo/og-url.ts';
import { buildPageMetadata } from '../lib/seo/metadata.ts';
import {
  getServerTtlCacheStats,
  invalidateServerTtlCache,
  withServerTtlCache,
} from '../lib/cache/server-memory-cache.ts';
import {
  buildAdaptivePricePresets,
  parseAttrFilters,
  parsePriceParam,
} from '../lib/storefront/catalog-filters.ts';
import {
  buildWishlistInquiryHref,
  buildWishlistShareText,
} from '../lib/storefront/wishlist-helpers.ts';
import {
  extractMediaGallery,
  extractMediaUrl,
  extractPrimaryThumbnail,
  mergeDetailGalleryUrls,
} from '../lib/media/extract-media.ts';
import { getSizedImageUrl } from '../lib/media/image-sizing.ts';
import { prepareEditorialHtml } from '../lib/content/html-headings.ts';
import {
  adaptBootstrapResponse,
  adaptProductToDetail,
  adaptStaticPageToContentPage,
} from '../lib/api/adapters.ts';

test('Dynamic OG URL builder produces canonical /api/og URLs and safely rejects malformed slugs', () => {
  assert.equal(
    buildDynamicOgImageUrl('https://tm-site.example/', {
      type: 'product',
      slug: 'den-ban-cnc-01',
      locale: 'vi',
    }),
    'https://tm-site.example/api/og?type=product&slug=den-ban-cnc-01&locale=vi'
  );

  assert.equal(
    buildDynamicOgImageUrl('https://tm-site.example', {
      type: 'article',
      slug: 'guide-architectural-lighting',
      locale: 'en',
    }),
    'https://tm-site.example/api/og?type=article&slug=guide-architectural-lighting&locale=en'
  );

  // Path traversal or unsafe characters fall back cleanly to branded OG card
  assert.equal(
    buildDynamicOgImageUrl('https://tm-site.example', {
      type: 'product',
      slug: '../../etc/passwd',
      locale: 'vi',
    }),
    'https://tm-site.example/api/og?type=brand&locale=vi'
  );

  assert.equal(
    buildDynamicOgImageUrl('https://tm-site.example', {
      type: 'article',
      slug: '<script>alert(1)</script>',
      locale: 'en',
    }),
    'https://tm-site.example/api/og?type=brand&locale=en'
  );
});

test('OG text truncation, price formatting, and SSRF-safe raster URL guards behave predictably', () => {
  assert.equal(truncateOgText('  Hello   world  ', 50), 'Hello world');
  const truncated = truncateOgText(
    'Architectural CNC Desk Lamp with High CRI 97+ Optical Diffuser',
    32
  );
  assert.ok(truncated.endsWith('…'));
  assert.ok(truncated.length <= 32);

  assert.equal(formatOgPriceText(2_450_000, 'VND', 'vi'), '2.450.000 ₫');
  assert.equal(formatOgPriceText(320, 'USD', 'en'), '320 USD');
  assert.equal(formatOgPriceText(0, 'VND', 'vi'), 'Liên hệ báo giá');
  assert.equal(formatOgPriceText(undefined, 'VND', 'en'), 'Contact for quote');

  // Allowed raster URLs
  assert.equal(
    isSafeOgRasterImageUrl('https://cdn.example.com/products/lamp.webp'),
    true
  );
  assert.equal(isSafeOgRasterImageUrl('/tenants/default/pwa-512.png'), true);

  // Rejected SSRF, SVG, HTTP, credentials, and protocol-relative URLs
  assert.equal(isSafeOgRasterImageUrl('/tenants/default/logo.svg'), false);
  assert.equal(
    isSafeOgRasterImageUrl('https://cdn.example.com/icon.svg'),
    false
  );
  assert.equal(
    isSafeOgRasterImageUrl('http://cdn.example.com/products/lamp.jpg'),
    false
  );
  assert.equal(
    isSafeOgRasterImageUrl('https://127.0.0.1/secret.png'),
    false
  );
  assert.equal(
    isSafeOgRasterImageUrl('https://localhost/secret.png'),
    false
  );
  assert.equal(
    isSafeOgRasterImageUrl('https://192.168.1.50/internal.png'),
    false
  );
  assert.equal(
    isSafeOgRasterImageUrl('https://10.0.0.8/internal.png'),
    false
  );
  assert.equal(
    isSafeOgRasterImageUrl('https://172.16.0.4/internal.png'),
    false
  );
  assert.equal(
    isSafeOgRasterImageUrl('https://user:pass@cdn.example.com/a.png'),
    false
  );
  assert.equal(
    isSafeOgRasterImageUrl('//cdn.example.com/a.png'),
    false
  );
});

test('buildPageMetadata emits primary 1200x630 dynamic OG card and deduplicated secondary thumbnail', () => {
  const ogCardUrl = buildDynamicOgImageUrl('https://tm-site.example', {
    type: 'product',
    slug: 'den-ban-cnc',
    locale: 'vi',
  });

  const meta = buildPageMetadata({
    baseUrl: 'https://tm-site.example',
    brandName: 'TM-Site',
    title: 'Đèn bàn CNC',
    description: 'Chiếu sáng kiến trúc chuẩn Ra 97+',
    canonicalPath: '/products/den-ban-cnc',
    ogImage: ogCardUrl,
    ogImageWidth: 1200,
    ogImageHeight: 630,
    secondaryOgImage: '/images/lamp.webp',
  });

  const images = Array.isArray(meta.openGraph?.images)
    ? meta.openGraph.images
    : [];
  assert.equal(images.length, 2);
  assert.equal(images[0].url, ogCardUrl);
  assert.equal(images[0].width, 1200);
  assert.equal(images[0].height, 630);
  assert.equal(images[1].url, 'https://tm-site.example/images/lamp.webp');
  assert.equal(meta.twitter?.card, 'summary_large_image');
});

test('server TTL cache coalesces concurrent in-flight loads, supports SWR refresh, and evicts by prefix', async () => {
  invalidateServerTtlCache();

  let loaderCalls = 0;
  const concurrentResults = await Promise.all(
    Array.from({ length: 5 }, () =>
      withServerTtlCache('singleflight:key', 5_000, async () => {
        loaderCalls += 1;
        await new Promise((r) => setTimeout(r, 15));
        return { version: loaderCalls };
      })
    )
  );

  assert.equal(loaderCalls, 1);
  for (const res of concurrentResults) {
    assert.equal(res.version, 1);
  }

  // Stale-while-revalidate behavior
  let swrCalls = 0;
  const first = await withServerTtlCache(
    'swr:item',
    25,
    async () => {
      swrCalls += 1;
      return { value: `v${swrCalls}` };
    },
    { staleWhileRevalidateMs: 500 }
  );
  assert.equal(first.value, 'v1');

  await new Promise((r) => setTimeout(r, 35));

  // Within stale window: returns stale v1 immediately and refreshes in background
  const staleHit = await withServerTtlCache(
    'swr:item',
    25,
    async () => {
      swrCalls += 1;
      await new Promise((r) => setTimeout(r, 10));
      return { value: `v${swrCalls}` };
    },
    { staleWhileRevalidateMs: 500 }
  );
  assert.equal(staleHit.value, 'v1');

  await new Promise((r) => setTimeout(r, 30));

  // Next read gets freshly refreshed v2
  const refreshed = await withServerTtlCache(
    'swr:item',
    5_000,
    async () => {
      swrCalls += 1;
      return { value: `v${swrCalls}` };
    },
    { staleWhileRevalidateMs: 500 }
  );
  assert.equal(refreshed.value, 'v2');

  // Prefix eviction
  const evicted = invalidateServerTtlCache('swr:');
  assert.equal(evicted, 1);
  assert.equal(getServerTtlCacheStats().size, 1);
});

test('catalog filter helpers enforce max attribute count and handle multi-currency & edge price bounds', () => {
  const manyAttrs = Array.from({ length: 12 }, (_, i) => `Spec${i}::Val${i}`);
  const parsed = parseAttrFilters(manyAttrs);
  assert.equal(parsed.length, 8);

  assert.equal(parsePriceParam('1,250,000 VND'), 1250000);
  assert.equal(parsePriceParam('abc'), undefined);

  const usdPresets = buildAdaptivePricePresets(
    { min: 100, max: 1_800, currency: 'USD' },
    'en'
  );
  assert.ok(usdPresets.length >= 2);
  assert.ok(usdPresets[0].label.includes('USD'));

  // Flat bounds fallback for VND
  const flatVnd = buildAdaptivePricePresets(
    { min: 2_000_000, max: 2_000_000, currency: 'VND' },
    'vi'
  );
  assert.equal(flatVnd.length, 4);
  assert.equal(flatVnd[0].id, 'under-2m');
});

test('wishlist helpers format plain-text export and build pre-filled quote inquiry links', () => {
  const saved = [
    {
      productId: 'p1',
      slug: 'den-ban-cnc',
      name: 'Đèn bàn CNC',
      price: 2_900_000,
      thumbnailUrl: '/a.webp',
      categoryName: 'Chiếu sáng',
    },
    {
      productId: 'p2',
      slug: 'ban-lam-viec-nhom',
      name: 'Bàn làm việc nhôm',
      price: 0,
      thumbnailUrl: '/b.webp',
      categoryName: 'Bàn ghế',
    },
  ];

  const viText = buildWishlistShareText(saved, {
    origin: 'https://tm-site.example/',
    locale: 'vi',
  });
  assert.ok(viText.includes('Danh sách sản phẩm quan tâm (2)'));
  assert.ok(viText.includes('Đèn bàn CNC'));
  assert.ok(viText.includes('Liên hệ báo giá'));
  assert.ok(viText.includes('https://tm-site.example/products/den-ban-cnc'));

  const enText = buildWishlistShareText(saved, {
    origin: 'https://tm-site.example',
    locale: 'en',
  });
  assert.ok(enText.includes('Saved Products (2)'));
  assert.ok(enText.includes('Contact for quote'));

  // Overflow (>5 items) in inquiry href
  const sevenItems = Array.from({ length: 7 }, (_, i) => ({
    productId: `p${i}`,
    slug: `prod-${i}`,
    name: `Product ${i + 1}`,
    price: 100_000,
    thumbnailUrl: '',
    categoryName: 'Cat',
  }));
  const hrefVi = buildWishlistInquiryHref(sevenItems, 'vi');
  assert.ok(hrefVi.startsWith('/contact?product='));
  assert.ok(decodeURIComponent(hrefVi).includes('(+2 sản phẩm khác)'));

  const hrefEn = buildWishlistInquiryHref(sevenItems, 'en');
  assert.ok(decodeURIComponent(hrefEn).includes('(+2 more)'));

  assert.equal(buildWishlistInquiryHref([], 'vi'), '/contact');
  assert.equal(buildWishlistShareText([], { locale: 'vi' }), '');
});

test('media extraction handles empty-string/empty-array fallbacks, asset objects, sort order, and canonical deduplication', () => {
  // Object-shaped media entries (prefer url/secure_url over arbitrary keys like publicId)
  assert.equal(
    extractMediaUrl({ publicId: 'folder/img1', secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg' }),
    'https://res.cloudinary.com/demo/image/upload/v1/a.jpg'
  );
  assert.equal(extractMediaUrl('<svg><path/></svg>'), '');
  assert.equal(extractMediaUrl('javascript:alert(1)'), '');

  // Empty gallery [] falls through to images / object items respecting `sort`
  const gallery = extractMediaGallery([
    [],
    [
      { url: 'https://images.pexels.com/photos/2/p2.jpeg', sort: 2 },
      { url: 'https://images.pexels.com/photos/1/p1.jpeg', sort: 0 },
      { url: 'https://images.pexels.com/photos/1/p1.jpeg?w=400', sort: 1 },
    ],
  ]);
  assert.deepEqual(gallery, [
    'https://images.pexels.com/photos/1/p1.jpeg',
    'https://images.pexels.com/photos/2/p2.jpeg',
  ]);

  // Empty thumbnail "" falls through to later candidates and then gallery[0]
  assert.equal(
    extractPrimaryThumbnail(
      ['', null, { url: 'https://down-vn.img.susercontent.com/file/abc' }],
      gallery
    ),
    'https://down-vn.img.susercontent.com/file/abc'
  );
  assert.equal(extractPrimaryThumbnail(['', undefined], gallery), gallery[0]);

  // Detail gallery merges thumbnail without duplicating resize-variants of the same Unsplash photo
  const mergedSamePhoto = mergeDetailGalleryUrls(
    'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=400&h=400&q=80',
    [
      'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&h=600&q=80',
      'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&h=600&q=80',
    ]
  );
  assert.equal(mergedSamePhoto.length, 2);
  assert.ok(mergedSamePhoto[0].includes('w=800'));

  // Distinct thumbnail is placed first ahead of gallery
  const mergedDistinct = mergeDetailGalleryUrls(
    'https://product.hstatic.net/100/thumb.jpg',
    ['https://product.hstatic.net/100/view2.jpg']
  );
  assert.deepEqual(mergedDistinct, [
    'https://product.hstatic.net/100/thumb.jpg',
    'https://product.hstatic.net/100/view2.jpg',
  ]);
});

test('getSizedImageUrl upgrades Unsplash crop params and adds Pexels compression params', () => {
  const unsplashDetail = getSizedImageUrl(
    'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=400&h=400&q=80',
    'detail'
  );
  assert.ok(unsplashDetail?.includes('w=1200'));
  assert.ok(!unsplashDetail?.includes('h=400'));

  const pexelsCard = getSizedImageUrl(
    'https://images.pexels.com/photos/8459996/pexels-photo-8459996.jpeg',
    'card'
  );
  assert.ok(pexelsCard?.includes('auto=compress'));
  assert.ok(pexelsCard?.includes('w=680'));
});

test('prepareEditorialHtml injects deterministic IDs and extracts nested h2/h3 headings', () => {
  const { html, headings } = prepareEditorialHtml(
    '<h2>Giới thiệu chung</h2><p>Đoạn văn</p><h3>Chi tiết kỹ thuật</h3><h2 id="custom-id">Bảo hành</h2>'
  );
  assert.equal(headings.length, 3);
  assert.equal(headings[0].level, 2);
  assert.equal(headings[1].level, 3);
  assert.equal(headings[2].id, 'custom-id');
  assert.ok(html.includes(`id="${headings[0].id}"`));
  assert.ok(html.includes(`id="${headings[1].id}"`));
});

test('adapters preserve variant thumbnails, barcodes, attributes, options, and static page templates', () => {
  const sampleProduct = {
    id: 'prod-1',
    name: 'Đèn Atelier',
    slug: 'den-atelier',
    sku: 'AT-01',
    barcode: '',
    price: 0,
    compareAtPrice: 0,
    status: 'active',
    inStock: true,
    stock: 10,
    uom: 'bộ',
    categoryId: 'cat-1',
    categoryName: 'Chiếu sáng',
    thumbnail: 'https://product.hstatic.net/100/main.jpg',
    gallery: [],
    description: '<p>Đèn bàn kiến trúc</p>',
    tags: [],
    attributes: [{ g: 'Chung', k: 'Công suất', v: '12W' }],
    seo: {},
    productType: 'variable',
    options: [{ title: 'Hoàn thiện', code: 'finish', values: ['Đen nhám', 'Đồng thau'] }],
    variants: [
      {
        id: 'v-1',
        label: 'Đen nhám · 2700K',
        optionName: 'Hoàn thiện',
        sku: 'AT-01-BLK',
        barcode: '8938500000112',
        price: 2500000,
        compareAtPrice: 0,
        stock: 4,
        inStock: true,
        thumbnail: 'https://product.hstatic.net/100/black.jpg',
        attributes: [
          { k: 'Hoàn thiện', v: 'Đen nhám' },
          { k: 'Nhiệt màu', v: '2700K' },
        ],
      },
      {
        id: 'v-2',
        label: 'Đồng thau · 3000K',
        optionName: 'Hoàn thiện',
        sku: 'AT-01-BRS',
        barcode: '8938500000129',
        price: 2900000,
        compareAtPrice: 0,
        stock: 0,
        inStock: false,
        thumbnail: 'https://product.hstatic.net/100/brass.jpg',
        attributes: [
          { k: 'Hoàn thiện', v: 'Đồng thau' },
          { k: 'Nhiệt màu', v: '3000K' },
        ],
      },
    ],
  };

  const categoriesMap = new Map([
    [
      'cat-1',
      {
        id: 'cat-1',
        slug: 'chieu-sang',
        name: 'Chiếu sáng',
        description: '',
        parentId: null,
        image: '',
        sortOrder: 1,
        productCount: 1,
        children: [],
      },
    ],
  ]);

  const detail = adaptProductToDetail(
    sampleProduct,
    [sampleProduct],
    categoriesMap,
    'VND',
    'vi'
  );

  assert.equal(detail.variantCount, 2);
  assert.equal(detail.priceRange?.min, 2500000);
  assert.equal(detail.priceRange?.max, 2900000);
  assert.equal(detail.options.length, 1);
  assert.equal(detail.variants[0].barcode, '8938500000112');
  assert.equal(detail.variants[0].thumbnail?.url, 'https://product.hstatic.net/100/black.jpg');
  assert.equal(detail.variants[1].availability, 'out_of_stock');
  assert.ok(detail.gallery.some((img) => img.url === 'https://product.hstatic.net/100/brass.jpg'));

  const staticPage = adaptStaticPageToContentPage({
    id: 'page-1',
    title: 'Chính sách bảo hành',
    slug: 'chinh-sach-bao-hanh',
    template: 'policy',
    showInSitemap: true,
    body: '<p>Nội dung bảo hành 24 tháng chính hãng.</p>',
    seo: { title: '', description: '' },
    updatedAt: '2026-12-16T00:00:00.000Z',
  });
  assert.equal(staticPage.contentKind, 'page');
  assert.equal(staticPage.pageTemplate, 'policy');
  assert.equal(staticPage.showInSitemap, true);
  assert.ok((staticPage.wordCount ?? 0) >= 6);
});

test('getPlatformInfo detects iOS, iPadOS, PWA standalone, Desktop, and sw.js/vercel.json preserve /__/auth/ bypass & proxy', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { getPlatformInfo } = await import('../lib/utils/platform.ts');

  // SSR (no window)
  assert.deepEqual(getPlatformInfo(), {
    isIOS: false,
    isAndroid: false,
    isMobile: false,
    isStandalone: false,
    shouldUseRedirectAuth: false,
  });

  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  try {
    const mockEnv = ({ ua, platform = 'MacIntel', maxTouchPoints = 0, standalone = false, displayStandalone = false, referrer = '' }) => {
      globalThis.window = {
        navigator: { userAgent: ua, platform, maxTouchPoints, standalone },
        matchMedia: () => ({ matches: displayStandalone }),
      };
      globalThis.document = { referrer };
    };

    // Desktop Safari / Chrome -> popup allowed
    mockEnv({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36' });
    assert.equal(getPlatformInfo().shouldUseRedirectAuth, false);

    // Desktop installed PWA standalone -> must use redirect
    mockEnv({ ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0', displayStandalone: true });
    assert.equal(getPlatformInfo().isStandalone, true);
    assert.equal(getPlatformInfo().shouldUseRedirectAuth, true);

    // iPhone Safari -> must use redirect
    mockEnv({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1', platform: 'iPhone', maxTouchPoints: 5 });
    assert.equal(getPlatformInfo().isIOS, true);
    assert.equal(getPlatformInfo().shouldUseRedirectAuth, true);

    // iPadOS 13+ MacIntel spoofing -> must detect iOS and use redirect
    mockEnv({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 5 });
    assert.equal(getPlatformInfo().isIOS, true);
    assert.equal(getPlatformInfo().shouldUseRedirectAuth, true);
  } finally {
    globalThis.window = origWindow;
    globalThis.document = origDocument;
  }

  const swSource = fs.readFileSync(path.join(process.cwd(), 'public/sw.js'), 'utf8');
  assert.ok(swSource.includes('/__/auth/'), 'Service worker must bypass /__/auth/');
  assert.ok(swSource.includes('accounts.google.com'), 'Service worker must bypass accounts.google.com');

  const vercelJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8'));
  assert.ok(
    Array.isArray(vercelJson.rewrites) &&
      vercelJson.rewrites.some((r) => r.source === '/__/auth/:path*' && r.destination.includes('.firebaseapp.com/__/auth/:path*'))
  );
});

test('adaptBootstrapResponse drives announcement and commerce config solely from supplied data', () => {
  const baseRaw = {
    locale: 'vi',
    defaultLocale: 'vi',
    languages: [{ code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', isDefault: true }],
    company: {
      companyName: 'Sen Tuấn Studio',
      brandName: 'Sen Tuấn',
      email: 'contact@sentuan.vn',
      phone: '0900000000',
      address: 'TP. Hồ Chí Minh',
      about: 'Nội thất thủ công',
    },
    seo: { titleTemplate: '%s — Sen Tuấn', siteShortName: 'Sen Tuấn' },
    localization: {
      fallbackLocale: 'vi',
      autoDetectLocale: false,
      urlStrategy: 'prefix_except_default',
      country: 'VN',
      measurementUnit: 'metric',
    },
    dateTime: {
      timezone: 'Asia/Ho_Chi_Minh',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: '24h',
      firstDayOfWeek: 'monday',
      numberFormat: 'vi-VN',
    },
    currency: {
      baseCurrency: 'VND',
      currencyPosition: 'suffix',
      currencySpace: true,
      decimalPlaces: 0,
      taxEnabled: false,
      taxRate: 0,
      taxInclusive: true,
      currencies: [{ code: 'VND', name: 'Vietnamese Dong', symbol: '₫', exchangeRate: 1, decimalPlaces: 0 }],
    },
    menus: { header: [], footer: [], quick: [] },
    categories: [],
  };

  const withoutPromo = adaptBootstrapResponse(baseRaw, null, {});
  assert.equal(withoutPromo.announcement, undefined);
  assert.equal(withoutPromo.commerce, undefined);

  const withDataDrivenPromo = adaptBootstrapResponse(baseRaw, null, {
    announcement: {
      id: 'promo-1',
      message: 'Nhập mã SENTUAN15 giảm 15%',
      href: '/products',
      actionLabel: 'Mua sắm ngay',
    },
    commerce: {
      freeShippingThreshold: 2_000_000,
      standardShippingFee: 35_000,
    },
  });
  assert.equal(withDataDrivenPromo.announcement?.message, 'Nhập mã SENTUAN15 giảm 15%');
  assert.equal(withDataDrivenPromo.commerce?.freeShippingThreshold, 2_000_000);
  assert.equal(withDataDrivenPromo.commerce?.standardShippingFee, 35_000);
});


