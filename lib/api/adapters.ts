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
} from '@/lib/api/schemas';
import { buildExternalGoogleMapsUrl } from '@/lib/maps/validate-embed-url';
import { mergeDetailGalleryUrls } from '@/lib/media/extract-media';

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
  }
): PublicBootstrapDTO {
  const isEn = raw.locale === 'en';
  const brandName =
    branding?.brand.name ||
    raw.company?.brandName ||
    raw.seo.siteShortName ||
    'TM-Site';

  const legalName = raw.company?.companyName || brandName;
  const tagline =
    branding?.brand.tagline ||
    raw.company?.about?.slice(0, 120) ||
    (isEn
      ? 'Architectural lighting & workspace hardware'
      : 'Thiết bị kiến trúc & không gian làm việc');

  const description =
    branding?.brand.description ||
    raw.company?.about ||
    (isEn
      ? 'Official online storefront synchronized with TM-Admin.'
      : 'Cửa hàng trực tuyến chính hãng đồng bộ dữ liệu công khai TM-Admin.');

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
      ogImageUrl: '/tenants/default/pwa-512.png',
    },
    locale: isEn ? 'en' : 'vi',
    supportedLocales: ['vi', 'en'],
    currency: raw.currency.baseCurrency || 'VND',
    announcement: {
      id: 'tm-site-free-shipping-promo',
      message: isEn
        ? 'Complimentary nationwide shipping over 3,000,000 ₫ · Use code TMSITE10 for 10% off.'
        : 'Miễn phí vận chuyển toàn quốc cho đơn từ 3.000.000 ₫ · Nhập mã TMSITE10 giảm ngay 10%.',
      href: '/products',
      actionLabel: isEn ? 'Shop now' : 'Mua sắm ngay',
    },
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

function collectContentLinks(
  nodes: readonly NavLinkDTO[],
  out: NavLinkDTO[],
  seen: Set<string>,
  maxCount: number
) {
  for (const node of nodes) {
    if (out.length >= maxCount) return;
    if (node.href.startsWith('/content/') && !seen.has(node.href)) {
      seen.add(node.href);
      out.push({
        id: node.id,
        label: node.label,
        href: node.href,
        linkType: node.linkType,
        openInNewTab: node.openInNewTab,
      });
    }
    if (node.children && node.children.length > 0) {
      collectContentLinks(node.children, out, seen, maxCount);
    }
  }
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

  // Collect dynamic policy/content links from TM-Admin footer menu instead of hardcoding slugs that may 404
  const seenLegalHrefs = new Set<string>();
  const dynamicLegalLinks: NavLinkDTO[] = [];
  collectContentLinks(footerTree, dynamicLegalLinks, seenLegalHrefs, 3);

  const fallbackLegalLinks: NavLinkDTO[] = [
    {
      label: isEn ? 'Track Order' : 'Tra cứu đơn hàng',
      href: '/orders/lookup',
      linkType: 'internal',
    },
    { label: isEn ? 'About' : 'Giới thiệu', href: '/about', linkType: 'internal' },
    { label: isEn ? 'Contact' : 'Liên hệ', href: '/contact', linkType: 'internal' },
  ];

  const legalLinks: NavLinkDTO[] = [...dynamicLegalLinks];
  for (const item of fallbackLegalLinks) {
    if (!seenLegalHrefs.has(item.href) && legalLinks.length < 5) {
      seenLegalHrefs.add(item.href);
      legalLinks.push(item);
    }
  }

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

  return {
    id: product.id,
    slug: product.slug,
    sku: product.sku || undefined,
    barcode: product.barcode || undefined,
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
    price: mapPrice(product.price, product.compareAtPrice, currency),
    category: {
      id: product.categoryId,
      slug: categorySlug,
      name: categoryName,
    },
    availability: mapAvailability(
      product.inStock,
      product.status,
      product.price
    ),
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

  const gallerySources = mergeDetailGalleryUrls(
    product.thumbnail,
    product.gallery
  );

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
    variants: product.variants.map((variant, idx) => ({
      id: variant.sku || `${product.id}-v-${idx}`,
      sku: variant.sku || undefined,
      label: variant.label || variant.sku,
      optionName:
        variant.attributes[0]?.k ||
        product.options[0]?.title ||
        (isEn ? 'Edition' : 'Phiên bản'),
      price: mapPrice(variant.price, variant.compareAtPrice, currency),
      availability: mapAvailability(
        variant.inStock,
        variant.inStock ? 'active' : 'out_of_stock',
        variant.price
      ),
    })),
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
  const stats = countStats(post.body.replace(/<[^>]+>/g, ' '));
  return {
    id: post.id,
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    category: post.category || 'Journal',
    format: normalizeArticleFormat(post.format),
    tags: post.tags ?? [],
    publishedAt: String(post.updatedAt),
    updatedAt: String(post.updatedAt),
    readingTimeMinutes: Math.max(1, stats.readingTimeMinutes),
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

  return {
    ...summary,
    author: post.author || undefined,
    bodyHtml: post.body,
    gallery,
    blocks: [],
    seo: {
      title: post.title,
      description: post.excerpt,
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
  return {
    id: page.id,
    slug: page.slug,
    title: page.title,
    excerpt: page.seo.description || plainText.slice(0, 160),
    category: page.template === 'policy' ? 'Policy' : 'Info',
    format: 'standard',
    tags: [],
    publishedAt: String(page.updatedAt),
    updatedAt: String(page.updatedAt),
    readingTimeMinutes: Math.max(1, stats.readingTimeMinutes),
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
