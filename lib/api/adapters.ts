import {
  buildPublicCategoryTree,
  buildPublicMenuTree,
  type PublicBootstrapResponse,
  type PublicBrandingResponse,
  type PublicCategory as ContractPublicCategory,
  type PublicPost,
  type PublicProduct,
  type PublicStaticPage,
} from '@tuanmjnh/tm-admin-contracts/public/v1';
import {
  countStats,
  removeVietnameseAccents,
  sanitizePublicHref,
} from '@tuanmjnh/tm-core';
import type {
  ArticleFormat,
  AvailabilityStatus,
  CompanyLocationDTO,
  NavLinkDTO,
  PublicBootstrapDTO,
  PublicCategoryDTO,
  PublicContentPageDTO,
  PublicContentSummaryDTO,
  PublicMediaDTO,
  PublicNavigationDTO,
  PublicPriceDTO,
  PublicProductCardDTO,
  PublicProductDetailDTO,
  PublicProductModel3DDTO,
} from './schemas.ts';
import { buildExternalGoogleMapsUrl } from '../maps/validate-embed-url.ts';
import { mergeDetailGalleryUrls } from '../media/extract-media.ts';
import {
  localizeBrandDescription,
  localizeBrandTagline,
} from '../storefront/display-labels.ts';

function inferPlaceholderMeta(
  categorySlugOrName: string
): Pick<PublicMediaDTO, 'placeholderKind' | 'accentTone'> {
  const lowered = categorySlugOrName.toLowerCase();
  if (
    lowered.includes('chieu-sang') ||
    lowered.includes('den') ||
    lowered.includes('light')
  ) {
    return { placeholderKind: 'luminaires', accentTone: 'cobalt' };
  }
  if (lowered.includes('tieu-am') || lowered.includes('acoustic')) {
    return { placeholderKind: 'acoustics', accentTone: 'sage' };
  }
  if (
    lowered.includes('phan-cung') ||
    lowered.includes('hardware') ||
    lowered.includes('arm')
  ) {
    return { placeholderKind: 'hardware', accentTone: 'graphite' };
  }
  if (
    lowered.includes('vat-lieu') ||
    lowered.includes('da') ||
    lowered.includes('material')
  ) {
    return { placeholderKind: 'material', accentTone: 'bronze' };
  }
  return { placeholderKind: 'workspace', accentTone: 'slate' };
}

function toSafeMedia(
  url: string | undefined,
  alt: string,
  hint: string
): PublicMediaDTO {
  const trimmed = typeof url === 'string' ? url.trim() : '';
  const safeUrl =
    trimmed && !trimmed.startsWith('<') ? sanitizePublicHref(trimmed) : '';
  const validUrl =
    safeUrl &&
    safeUrl !== '/' &&
    safeUrl !== '#' &&
    (safeUrl.startsWith('/') || /^https?:\/\//i.test(safeUrl))
      ? safeUrl
      : undefined;
  return {
    url: validUrl,
    alt,
    ...inferPlaceholderMeta(hint),
  };
}

function mapAvailability(
  inStock: boolean,
  status: PublicProduct['status'],
  price: number
): AvailabilityStatus {
  if (price <= 0) return 'contact_for_price';
  if (status === 'out_of_stock' || !inStock) return 'out_of_stock';
  return 'in_stock';
}

function mapPrice(
  price: number,
  compareAtPrice: number,
  currency: string
): PublicPriceDTO | undefined {
  if (!Number.isFinite(price) || price <= 0) return undefined;
  const hasCompare =
    Number.isFinite(compareAtPrice) && compareAtPrice > price;
  const discountPercent = hasCompare
    ? Math.min(
        99,
        Math.max(1, Math.round(((compareAtPrice - price) / compareAtPrice) * 100))
      )
    : undefined;

  return {
    amount: price,
    compareAtAmount: hasCompare ? compareAtPrice : undefined,
    currency,
    discountPercent,
  };
}

function normalizeArticleFormat(raw: string | undefined): ArticleFormat {
  const lowered = (raw ?? 'standard').toLowerCase();
  if (lowered === 'gallery') return 'gallery';
  if (lowered === 'video') return 'video';
  if (lowered === 'audio') return 'audio';
  if (lowered === 'guide' || lowered === 'dynamic') return 'guide';
  if (lowered === 'quote') return 'quote';
  if (lowered === 'link') return 'link';
  return 'standard';
}

export function adaptBootstrapResponse(
  raw: PublicBootstrapResponse,
  branding?: PublicBrandingResponse | null,
  options?: {
    openingHours?: string;
    defaultLogoUrl?: string;
    locations?: CompanyLocationDTO[];
    announcement?: PublicBootstrapDTO['announcement'];
    commerce?: PublicBootstrapDTO['commerce'];
    inventory?: PublicBootstrapDTO['inventory'];
    seo?: PublicBootstrapDTO['seo'];
  }
): PublicBootstrapDTO {
  const isEn = raw.locale === 'en';
  const rawSeo = (raw.seo ?? {}) as {
    titleTemplate?: string;
    siteShortName?: string;
    defaultTitle?: string;
    defaultDescription?: string;
    ogImage?: string;
    footerNote?: string;
  };
  const mergedSeoOg = options?.seo?.ogImage || rawSeo.ogImage;
  const safeSeoOg =
    mergedSeoOg && !mergedSeoOg.trim().startsWith('<')
      ? sanitizePublicHref(mergedSeoOg.trim())
      : '';
  const validSeoOg =
    safeSeoOg &&
    safeSeoOg !== '/' &&
    safeSeoOg !== '#' &&
    (safeSeoOg.startsWith('/') || /^https?:\/\//i.test(safeSeoOg))
      ? safeSeoOg
      : undefined;

  const mergedSeo: PublicBootstrapDTO['seo'] = {
    titleTemplate: options?.seo?.titleTemplate || rawSeo.titleTemplate || undefined,
    siteShortName: options?.seo?.siteShortName || rawSeo.siteShortName || undefined,
    defaultTitle: options?.seo?.defaultTitle || rawSeo.defaultTitle || undefined,
    defaultDescription:
      options?.seo?.defaultDescription || rawSeo.defaultDescription || undefined,
    ...(validSeoOg ? { ogImage: validSeoOg } : {}),
    footerNote: options?.seo?.footerNote || rawSeo.footerNote || undefined,
  };

  const brandName =
    branding?.brand.name ||
    raw.company?.brandName ||
    mergedSeo.siteShortName ||
    'TM-Site';

  const legalName = raw.company?.companyName || brandName;
  const localeKey = isEn ? 'en' : 'vi';
  const tagline = localizeBrandTagline(
    branding?.brand.tagline || raw.company?.about?.slice(0, 120),
    localeKey
  );

  const description = localizeBrandDescription(
    branding?.brand.description || raw.company?.about,
    localeKey
  );

  const rawLogo =
    branding?.assets.logo ||
    raw.company?.logo ||
    options?.defaultLogoUrl ||
    '/tenants/default/logo.svg';
  const safeLogo =
    rawLogo && !rawLogo.trim().startsWith('<')
      ? sanitizePublicHref(rawLogo)
      : '';

  const resolvedAddress =
    options?.locations?.[0]?.address ||
    raw.company?.address ||
    (isEn
      ? 'District 1, Ho Chi Minh City, Vietnam'
      : 'Quận 1, TP. Hồ Chí Minh, Việt Nam');

  const resolvedEmail = raw.company?.email || 'hello@tm-site.example';
  const resolvedPhone =
    raw.company?.hotline || raw.company?.phone || '+84 28 3890 1200';

  const resolvedLocations: CompanyLocationDTO[] =
    options?.locations && options.locations.length > 0
      ? options.locations
      : [
          {
            id: 'primary',
            label: isEn
              ? 'Headquarters & Showroom'
              : 'Trụ sở chính & Showroom',
            address: resolvedAddress,
            phone: resolvedPhone,
            email: resolvedEmail,
            externalMapUrl: buildExternalGoogleMapsUrl(resolvedAddress),
            isDefault: true,
            sortOrder: 0,
          },
        ];

  return {
    brand: {
      name: brandName,
      tagline,
      description,
      legalName,
      logoUrl:
        safeLogo &&
        safeLogo !== '/' &&
        safeLogo !== '#' &&
        (safeLogo.startsWith('/') || /^https?:\/\//i.test(safeLogo))
          ? safeLogo
          : options?.defaultLogoUrl || '/tenants/default/logo.svg',
      ogImageUrl: validSeoOg || '/tenants/default/pwa-512.png',
    },
    locale: isEn ? 'en' : 'vi',
    supportedLocales: ['vi', 'en'],
    currency: raw.currency.baseCurrency || 'VND',
    ...(options?.announcement ? { announcement: options.announcement } : {}),
    contact: {
      email: resolvedEmail,
      phone: resolvedPhone,
      address: resolvedAddress,
      hours:
        options?.openingHours?.trim() ||
        (isEn
          ? 'Mon – Sat · 08:30 – 18:30 (GMT+7)'
          : 'Thứ 2 – Thứ 7 · 08:30 – 18:30'),
      locations: resolvedLocations,
    },
    features: {
      accountEnabled: true,
      commerceEnabled: true,
      searchEnabled: true,
    },
    ...(options?.commerce ? { commerce: options.commerce } : {}),
    inventory: {
      mode: options?.inventory?.mode ?? raw.inventory?.mode ?? 'full',
    },
    seo: mergedSeo,
    localization: {
      urlStrategy: raw.localization?.urlStrategy,
      defaultLocale: raw.defaultLocale === 'en' ? 'en' : 'vi',
      fallbackLocale: raw.localization?.fallbackLocale,
    },
  };
}

function toSafeNavHref(href: string): string {
  const sanitized = sanitizePublicHref(href);
  if (!sanitized || sanitized === '#') return '/';
  return sanitized;
}

type ContractMenuTreeNode = ReturnType<typeof buildPublicMenuTree>[number];

function mapMenuTreeNodes(
  nodes: readonly ContractMenuTreeNode[],
  depth = 0,
  visited = new Set<string>()
): NavLinkDTO[] {
  if (depth > 3) return [];
  const sorted = [...nodes].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const result: NavLinkDTO[] = [];

  for (const node of sorted) {
    if (node.id && visited.has(node.id)) continue;
    const nextVisited = new Set(visited);
    if (node.id) nextVisited.add(node.id);

    const children =
      Array.isArray(node.children) && node.children.length > 0
        ? mapMenuTreeNodes(node.children, depth + 1, nextVisited)
        : undefined;

    result.push({
      id: node.id,
      label: node.label,
      href: toSafeNavHref(node.href),
      sortOrder: node.sortOrder,
      linkType: node.linkType,
      openInNewTab: Boolean(node.openInNewTab),
      ...(children && children.length > 0 ? { children } : {}),
    });
  }

  return result;
}

export function adaptNavigationFromBootstrap(
  raw: PublicBootstrapResponse
): PublicNavigationDTO {
  const isEn = raw.locale === 'en';
  const headerTree = mapMenuTreeNodes(buildPublicMenuTree(raw.menus.header));
  const footerTree = mapMenuTreeNodes(buildPublicMenuTree(raw.menus.footer));
  const quickTree = mapMenuTreeNodes(buildPublicMenuTree(raw.menus.quick));

  // Filter out redundant desktop /scan links if configured, preserving nested structure
  const filteredHeader = headerTree.filter((item) => item.href !== '/scan');

  const primary: NavLinkDTO[] =
    filteredHeader.length > 0
      ? filteredHeader.slice(0, 6)
      : [
          { label: isEn ? 'Products' : 'Sản phẩm', href: '/products', linkType: 'internal' },
          { label: isEn ? 'Journal' : 'Bài viết', href: '/articles', linkType: 'internal' },
          { label: isEn ? 'About' : 'Giới thiệu', href: '/about', linkType: 'internal' },
          { label: isEn ? 'Contact' : 'Liên hệ', href: '/contact', linkType: 'internal' },
        ];

  const productCategories = buildPublicCategoryTree(raw.categories, 'product');

  const footerColumns: PublicNavigationDTO['footerColumns'] = [];

  if (productCategories.length > 0) {
    footerColumns.push({
      title: isEn ? 'Categories' : 'Danh mục sản phẩm',
      links: productCategories.slice(0, 6).map((cat) => ({
        id: cat.id,
        label: cat.name,
        href: `/categories/${cat.slug}`,
        linkType: 'category',
      })),
    });
  }

  // If footerTree contains grouped parent nodes with children, preserve each group cleanly
  const groupedFooterParents = footerTree.filter(
    (node) => node.children && node.children.length > 0
  );
  if (groupedFooterParents.length > 0) {
    for (const group of groupedFooterParents.slice(0, 2)) {
      footerColumns.push({
        title: group.label,
        links: (group.children ?? []).filter((c) => c.href !== '/scan').slice(0, 6),
      });
    }
  } else if (footerTree.length > 0) {
    footerColumns.push({
      title: isEn ? 'Explore' : 'Khám phá',
      links: footerTree.filter((item) => item.href !== '/scan').slice(0, 6),
    });
  }

  const defaultBottomQuick: NavLinkDTO[] = [
    { label: isEn ? 'Home' : 'Trang chủ', href: '/', linkType: 'internal' },
    { label: isEn ? 'Products' : 'Sản phẩm', href: '/products', linkType: 'internal' },
    { label: isEn ? 'Scan QR' : 'Quét QR', href: '/scan', linkType: 'internal' },
    { label: isEn ? 'Account' : 'Tài khoản', href: '/account', linkType: 'internal' },
  ];

  const mappedQuick = quickTree
    .filter((item) => item.href !== '/cart')
    .slice(0, 4);

  const bottomQuick: NavLinkDTO[] =
    mappedQuick.length >= 2 ? mappedQuick : defaultBottomQuick;

  const customerCareQuickLinks = quickTree
    .filter((item) => item.href !== '/scan')
    .slice(0, 4);

  footerColumns.push({
    title: isEn ? 'Customer Care' : 'Hỗ trợ & Mua sắm',
    links:
      customerCareQuickLinks.length > 0
        ? [
            ...customerCareQuickLinks,
            {
              label: isEn ? 'Track Order' : 'Tra cứu đơn hàng',
              href: '/orders/lookup',
              linkType: 'internal',
            },
          ]
        : [
            { label: isEn ? 'Shopping Cart' : 'Giỏ hàng', href: '/cart', linkType: 'internal' },
            {
              label: isEn ? 'Track Order' : 'Tra cứu đơn hàng',
              href: '/orders/lookup',
              linkType: 'internal',
            },
            { label: isEn ? 'Account' : 'Tài khoản', href: '/account', linkType: 'internal' },
            { label: isEn ? 'Contact' : 'Liên hệ', href: '/contact', linkType: 'internal' },
          ],
  });

  if (footerColumns.length < 3) {
    footerColumns.push({
      title: isEn ? 'Policies & Info' : 'Chính sách & Thông tin',
      links: [
        {
          label: isEn ? 'About Us' : 'Giới thiệu',
          href: '/about',
          linkType: 'internal',
        },
        {
          label: isEn ? 'Warranty & Returns' : 'Chính sách bảo hành',
          href: '/content/chinh-sach-bao-hanh',
          linkType: 'internal',
        },
        {
          label: isEn ? 'Shipping & Installation' : 'Vận chuyển & Lắp đặt',
          href: '/content/chinh-sach-van-chuyen',
          linkType: 'internal',
        },
        {
          label: isEn ? 'FAQ' : 'Câu hỏi thường gặp',
          href: '/content/cau-hoi-thuong-gap',
          linkType: 'internal',
        },
      ],
    });
  }

  const legalLinks: NavLinkDTO[] = [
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
  ];

  return {
    primary,
    footerColumns,
    legalLinks,
    bottomQuick,
  };
}

export function adaptCategoriesFromBootstrap(
  rawCategories: readonly ContractPublicCategory[],
  products: readonly PublicProduct[] = [],
  locale: 'vi' | 'en' = 'vi',
  productCountByCategoryId?: ReadonlyMap<string, number>,
  categoryThumbnails?: Readonly<Record<string, string>>
): PublicCategoryDTO[] {
  const isEn = locale === 'en';
  const tree = buildPublicCategoryTree(rawCategories, 'product');
  const countByCatId = new Map<string, number>();
  const thumbByCatId = new Map<string, string>();

  for (const product of products) {
    countByCatId.set(
      product.categoryId,
      (countByCatId.get(product.categoryId) ?? 0) + 1
    );
    if (!thumbByCatId.has(product.categoryId) && product.thumbnail) {
      thumbByCatId.set(product.categoryId, product.thumbnail);
    }
  }

  return tree.map((cat) => {
    const resolvedCount =
      productCountByCategoryId?.get(cat.id) ?? countByCatId.get(cat.id);
    const resolvedThumb =
      categoryThumbnails?.[cat.id] ||
      categoryThumbnails?.[cat.slug] ||
      thumbByCatId.get(cat.id);
    return {
      id: cat.id,
      slug: cat.slug,
      name: cat.name,
      description: isEn
        ? `Explore curated products in ${cat.name}.`
        : `Khám phá các sản phẩm nổi bật thuộc nhóm ${cat.name.toLowerCase()}.`,
      productCount: resolvedCount,
      featured: true,
      image: toSafeMedia(resolvedThumb, cat.name, cat.slug || cat.name),
    };
  });
}

function extractMatchedSpecHint(
  product: PublicProduct,
  searchQuery?: string
): string | undefined {
  const q = searchQuery?.trim();
  if (!q) return undefined;
  const tokens = removeVietnameseAccents(q)
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return undefined;

  const hasTokenMatch = (text: string) => {
    const norm = removeVietnameseAccents(text).toLowerCase();
    return tokens.some((t) => norm.includes(t));
  };

  // 1. Check matching variant (label, SKU, barcode, or variant attributes)
  for (const variant of product.variants) {
    const vAttrText = variant.attributes
      .map((a) => `${a.k}: ${a.v}`)
      .join(' · ');
    const combined = `${variant.label} ${variant.sku} ${variant.barcode} ${vAttrText}`;
    if (hasTokenMatch(combined)) {
      const label = variant.label || variant.sku;
      const detail = vAttrText && !label.includes(vAttrText) ? `${label} · ${vAttrText}` : label;
      return detail.slice(0, 96);
    }
  }

  // 2. Check matching product attributes (specs)
  for (const attr of product.attributes) {
    const pair = `${attr.k}: ${attr.v}`;
    if (hasTokenMatch(`${pair} ${attr.g ?? ''}`)) {
      return pair.slice(0, 96);
    }
  }

  // 3. Check matching product options
  for (const opt of product.options) {
    const matchedVal = opt.values.find((val) => hasTokenMatch(`${opt.title} ${val}`));
    if (matchedVal) {
      return `${opt.title}: ${matchedVal}`.slice(0, 96);
    }
  }

  return undefined;
}

function inferSwatchHexFromLabel(label: string): string | undefined {
  const norm = removeVietnameseAccents(label).toLowerCase();
  if (norm.includes('graphite') || norm.includes('xam dam') || norm.includes('charcoal')) {
    return '#374151';
  }
  if (norm.includes('black') || norm.includes('matte black') || norm.includes('obsidian') || /\bden\b/.test(norm)) {
    return '#18181b';
  }
  if (norm.includes('silver') || norm.includes('bac') || norm.includes('nhom') || norm.includes('chrome')) {
    return '#cbd5e1';
  }
  if (norm.includes('bronze') || norm.includes('dong tram')) {
    return '#926c44';
  }
  if (norm.includes('brass') || norm.includes('gold') || norm.includes('vang')) {
    return '#ca8a04';
  }
  if (norm.includes('walnut') || norm.includes('oak') || norm.includes('go') || norm.includes('nau')) {
    return '#8b5e3c';
  }
  if (norm.includes('sage') || norm.includes('olive') || norm.includes('reu')) {
    return '#6b7f70';
  }
  if (norm.includes('white') || norm.includes('ivory') || norm.includes('trang')) {
    return '#f4f4f5';
  }
  if (norm.includes('cobalt') || norm.includes('navy') || norm.includes('xanh')) {
    return '#1d4ed8';
  }
  if (norm.includes('sand') || norm.includes('beige') || norm.includes('travertine') || norm.includes('kem')) {
    return '#d6cbb9';
  }
  if (norm.includes('grey') || norm.includes('gray') || norm.includes('xam')) {
    return '#9ca3af';
  }
  return undefined;
}

export function adaptProductToCard(
  product: PublicProduct,
  categoriesById: Map<string, ContractPublicCategory>,
  currency = 'VND',
  searchQuery?: string,
  hasModel3d?: boolean
): PublicProductCardDTO {
  const cat = categoriesById.get(product.categoryId);
  const categorySlug = cat?.slug ?? product.categoryId;
  const categoryName = cat?.name ?? product.categoryName ?? 'Catalog';
  const matchedHint = extractMatchedSpecHint(product, searchQuery);

  const variantCount = product.variants.length;
  const variantPreviewLabels = product.variants
    .map((v) => v.label || v.sku)
    .filter(Boolean)
    .slice(0, 4);

  const positiveVariantPrices = product.variants
    .map((v) => v.price)
    .filter((p) => Number.isFinite(p) && p > 0);
  const minVariantPrice =
    positiveVariantPrices.length > 0
      ? Math.min(...positiveVariantPrices)
      : undefined;
  const maxVariantPrice =
    positiveVariantPrices.length > 0
      ? Math.max(...positiveVariantPrices)
      : undefined;

  const effectiveBasePrice =
    product.price > 0 ? product.price : (minVariantPrice ?? 0);
  const effectiveCompareAt =
    product.price > 0 ? product.compareAtPrice : 0;

  const priceRange =
    typeof minVariantPrice === 'number' &&
    typeof maxVariantPrice === 'number' &&
    maxVariantPrice > minVariantPrice
      ? {
          min: minVariantPrice,
          max: maxVariantPrice,
          currency,
        }
      : undefined;

  return {
    id: product.id,
    slug: product.slug,
    sku: product.sku || undefined,
    barcode: product.barcode || undefined,
    uom: product.uom || undefined,
    stock: product.stock,
    productType: product.productType,
    variantCount,
    variantPreviewLabels,
    ...(priceRange ? { priceRange } : {}),
    name: product.name,
    shortDescription:
      product.seo.metaDescription ||
      product.description
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 140) ||
      undefined,
    thumbnail: toSafeMedia(
      product.thumbnail,
      product.name,
      `${categorySlug} ${product.name}`
    ),
    price: mapPrice(effectiveBasePrice, effectiveCompareAt, currency),
    category: {
      id: product.categoryId,
      slug: categorySlug,
      name: categoryName,
    },
    availability: mapAvailability(
      product.inStock,
      product.status,
      effectiveBasePrice
    ),
    ...(typeof product.manageStock === 'boolean'
      ? { manageStock: product.manageStock }
      : {}),
    ...(typeof product.inStock === 'boolean' ? { inStock: product.inStock } : {}),
    highlightLabel: product.tags[0]?.slice(0, 48),
    ...(matchedHint ? { matchedHint } : {}),
    ...(hasModel3d ? { hasModel3d: true } : {}),
    canonicalPath: `/products/${product.slug}`,
  };
}

export function adaptProductToDetail(
  product: PublicProduct,
  allProducts: readonly PublicProduct[],
  categoriesById: Map<string, ContractPublicCategory>,
  currency = 'VND',
  locale: 'vi' | 'en' = 'vi',
  model3d?: PublicProductModel3DDTO
): PublicProductDetailDTO {
  const isEn = locale === 'en';
  const baseCard = adaptProductToCard(product, categoriesById, currency);
  const hint = `${baseCard.category.slug} ${product.name}`;

  const variantThumbnailUrls = product.variants
    .map((v) => v.thumbnail)
    .filter((u): u is string => typeof u === 'string' && u.trim().length > 0);

  const gallerySources = mergeDetailGalleryUrls(product.thumbnail, [
    ...product.gallery,
    ...variantThumbnailUrls,
  ]);

  const gallery: PublicMediaDTO[] =
    gallerySources.length > 0
      ? gallerySources.map((url, idx) =>
          toSafeMedia(
            url,
            `${product.name} — ${isEn ? 'view' : 'ảnh'} ${idx + 1}`,
            hint
          )
        )
      : [baseCard.thumbnail];

  const related = allProducts
    .filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
    .concat(
      allProducts.filter(
        (p) => p.id !== product.id && p.categoryId !== product.categoryId
      )
    )
    .slice(0, 3)
    .map((p) => adaptProductToCard(p, categoriesById, currency));

  return {
    ...baseCard,
    descriptionHtml: product.description || undefined,
    gallery,
    ...(model3d ? { model3d } : {}),
    options: (product.options ?? []).map((opt) => ({
      title: opt.title,
      code: opt.code,
      values: opt.values ?? [],
    })),
    variants: product.variants.map((variant, idx) => {
      const vLabel = variant.label || variant.sku;
      const vAttrSummary = variant.attributes.map((a) => `${a.v}`).join(' ');
      const inferredSwatch = inferSwatchHexFromLabel(`${vLabel} ${vAttrSummary}`);
      const resolvedPrice =
        variant.price > 0 ? variant.price : product.price;
      const resolvedCompareAt =
        variant.price > 0 ? variant.compareAtPrice : product.compareAtPrice;
      const resolvedThumb =
        variant.thumbnail && variant.thumbnail.trim()
          ? toSafeMedia(
              variant.thumbnail,
              `${product.name} — ${vLabel}`,
              hint
            )
          : undefined;

      return {
        id: variant.sku || `${product.id}-v-${idx}`,
        sku: variant.sku || undefined,
        barcode: variant.barcode || undefined,
        label: vLabel,
        optionName:
          variant.attributes[0]?.k ||
          product.options[0]?.title ||
          (isEn ? 'Edition' : 'Phiên bản'),
        attributes: variant.attributes ?? [],
        ...(inferredSwatch ? { swatchHex: inferredSwatch } : {}),
        ...(resolvedThumb?.url ? { thumbnail: resolvedThumb } : {}),
        stock: variant.stock,
        price: mapPrice(resolvedPrice, resolvedCompareAt, currency),
        availability: mapAvailability(
          variant.inStock,
          variant.inStock ? 'active' : 'out_of_stock',
          resolvedPrice
        ),
      };
    }),
    attributes: product.attributes.map((attr) => ({
      group: attr.g || (isEn ? 'Specifications' : 'Thông số kỹ thuật'),
      label: attr.k,
      value: attr.v,
    })),
    breadcrumbs: [
      { label: isEn ? 'Home' : 'Trang chủ', href: '/' },
      { label: isEn ? 'Products' : 'Sản phẩm', href: '/products' },
      {
        label: baseCard.category.name,
        href: `/categories/${baseCard.category.slug}`,
      },
      { label: product.name, href: baseCard.canonicalPath },
    ],
    relatedProducts: related,
    seo: {
      title: product.seo.metaTitle || product.name,
      description: product.seo.metaDescription || baseCard.shortDescription,
      canonicalPath: baseCard.canonicalPath,
    },
  };
}

export function adaptPostToSummary(post: PublicPost): PublicContentSummaryDTO {
  const plain = post.body
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const stats = countStats(plain);
  return {
    id: post.id,
    slug: post.slug,
    contentKind: 'article',
    title: post.title,
    excerpt: post.excerpt || plain.slice(0, 160),
    category: post.category || 'Journal',
    format: normalizeArticleFormat(post.format),
    author: post.author || undefined,
    tags: post.tags ?? [],
    publishedAt: String(post.updatedAt),
    updatedAt: String(post.updatedAt),
    readingTimeMinutes: Math.max(1, stats.readingTimeMinutes),
    wordCount: stats.words,
    cover: toSafeMedia(post.thumbnail, post.title, post.category || 'editorial'),
    canonicalPath: `/content/${post.slug}`,
  };
}

export function adaptPostToContentPage(post: PublicPost): PublicContentPageDTO {
  const summary = adaptPostToSummary(post);
  const gallery: PublicMediaDTO[] = (post.gallery ?? [])
    .filter(Boolean)
    .map((url, idx) =>
      toSafeMedia(url, `${post.title} — ${idx + 1}`, post.category || 'editorial')
    );

  const postSeo = (
    post as unknown as {
      seo?: {
        metaTitle?: string;
        metaDescription?: string;
        title?: string;
        description?: string;
      };
    }
  ).seo;

  const metaTitle = postSeo?.metaTitle?.trim() || postSeo?.title?.trim() || post.title;
  const metaDescription =
    postSeo?.metaDescription?.trim() ||
    postSeo?.description?.trim() ||
    post.excerpt;

  return {
    ...summary,
    author: post.author || undefined,
    bodyHtml: post.body,
    gallery,
    blocks: [],
    seo: {
      title: metaTitle,
      description: metaDescription,
    },
  };
}

export function adaptStaticPageToContentPage(
  page: PublicStaticPage
): PublicContentPageDTO {
  const plainText = page.body
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const stats = countStats(plainText);
  const categoryLabel =
    page.template === 'policy'
      ? 'Policy'
      : page.template === 'landing'
        ? 'Landing'
        : page.template === 'contact'
          ? 'Contact'
          : 'Info';

  return {
    id: page.id,
    slug: page.slug,
    contentKind: 'page',
    pageTemplate: page.template,
    showInSitemap: page.showInSitemap,
    title: page.title,
    excerpt: page.seo.description || plainText.slice(0, 180),
    category: categoryLabel,
    format: 'standard',
    tags: [],
    publishedAt: String(page.updatedAt),
    updatedAt: String(page.updatedAt),
    readingTimeMinutes: Math.max(1, stats.readingTimeMinutes),
    wordCount: stats.words,
    canonicalPath: `/content/${page.slug}`,
    bodyHtml: page.body,
    gallery: [],
    blocks: [],
    seo: {
      title: page.seo.title || page.title,
      description: page.seo.description || plainText.slice(0, 160),
    },
  };
}
