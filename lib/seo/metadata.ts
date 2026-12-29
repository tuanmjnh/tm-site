import { formatSeoTitle } from '@tuanmjnh/tm-core';
import type { Metadata } from 'next';
import type {
  BreadcrumbItemDTO,
  PublicBootstrapDTO,
  PublicContentPageDTO,
  PublicProductDetailDTO,
} from '@/lib/api/schemas';
import { buildExternalGoogleMapsUrl } from '../maps/validate-embed-url.ts';

export function buildCanonicalUrl(baseUrl: string, pathname: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${cleanBase}${cleanPath === '/' ? '' : cleanPath}`;
}

export function resolveAbsoluteMediaUrl(
  baseUrl: string,
  url?: string
): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return buildCanonicalUrl(baseUrl, trimmed);
  }
  return undefined;
}

function titleAlreadyIncludesBrand(
  title: string,
  brandName?: string
): boolean {
  const trimmed = title.trim();
  if (!trimmed) return false;

  const hasSeparator = /\s[|\-–—]\s/.test(trimmed);
  if (!hasSeparator) return false;

  const segments = trimmed.split(/\s[|\-–—]\s/).map((s) => s.trim().toLowerCase());
  const head = segments[0] ?? '';
  const tail = segments[segments.length - 1] ?? '';
  if (!tail) return false;

  const normalizedBrand = brandName?.trim().toLowerCase() || '';
  if (
    normalizedBrand &&
    (tail === normalizedBrand ||
      tail.includes(normalizedBrand) ||
      head === normalizedBrand)
  ) {
    return true;
  }

  // Also prevent double-appending when CMS title already includes a trailing brand segment
  // like " | TM Admin" or " — TM-Site"
  if (
    /[|—]/.test(trimmed) &&
    (tail.includes('tm admin') ||
      tail.includes('tm-admin') ||
      tail.includes('tm-site') ||
      tail.includes('tm site'))
  ) {
    return true;
  }

  return false;
}

export function resolveSmartSeoTitle(
  title: string,
  titleTemplate?: string,
  brandName?: string
): string {
  const cleanTitle = title.trim();
  if (!cleanTitle) return brandName?.trim() || 'TM-Site';
  if (titleAlreadyIncludesBrand(cleanTitle, brandName)) {
    return cleanTitle;
  }
  return formatSeoTitle(cleanTitle, titleTemplate, brandName);
}

export function buildPageMetadata(options: {
  baseUrl: string;
  brandName: string;
  titleTemplate?: string;
  title: string;
  description: string;
  canonicalPath: string;
  noindex?: boolean;
  ogImage?: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
  secondaryOgImage?: string;
  type?: 'website' | 'article';
}): Metadata {
  const canonicalUrl = buildCanonicalUrl(options.baseUrl, options.canonicalPath);
  const fullTitle = resolveSmartSeoTitle(
    options.title,
    options.titleTemplate,
    options.brandName
  );
  const resolvedOgImage = resolveAbsoluteMediaUrl(
    options.baseUrl,
    options.ogImage
  );
  const resolvedSecondaryOgImage = resolveAbsoluteMediaUrl(
    options.baseUrl,
    options.secondaryOgImage
  );

  const ogImages: {
    url: string;
    width?: number;
    height?: number;
    alt?: string;
  }[] = [];
  if (resolvedOgImage) {
    ogImages.push({
      url: resolvedOgImage,
      ...(options.ogImageWidth ? { width: options.ogImageWidth } : {}),
      ...(options.ogImageHeight ? { height: options.ogImageHeight } : {}),
      alt: fullTitle,
    });
  }
  if (
    resolvedSecondaryOgImage &&
    resolvedSecondaryOgImage !== resolvedOgImage
  ) {
    ogImages.push({
      url: resolvedSecondaryOgImage,
      alt: fullTitle,
    });
  }

  return {
    title: { absolute: fullTitle },
    description: options.description,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: options.noindex
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      type: options.type ?? 'website',
      siteName: options.brandName,
      title: fullTitle,
      description: options.description,
      url: canonicalUrl,
      ...(ogImages.length > 0 ? { images: ogImages } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: options.description,
      ...(resolvedOgImage ? { images: [resolvedOgImage] } : {}),
    },
  };
}

export function buildOrganizationJsonLd(
  baseUrl: string,
  bootstrap: PublicBootstrapDTO
) {
  const logoUrl = resolveAbsoluteMediaUrl(baseUrl, bootstrap.brand.logoUrl);
  const primaryLocation =
    bootstrap.contact.locations.find((l) => l.isDefault) ??
    bootstrap.contact.locations[0];
  const streetAddress = primaryLocation?.address || bootstrap.contact.address;

  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: bootstrap.brand.legalName ?? bootstrap.brand.name,
    url: baseUrl,
    description: bootstrap.brand.description,
    ...(logoUrl ? { logo: logoUrl } : {}),
    ...(streetAddress
      ? {
          address: {
            '@type': 'PostalAddress',
            streetAddress,
            addressCountry: 'VN',
          },
        }
      : {}),
    contactPoint: {
      '@type': 'ContactPoint',
      email: bootstrap.contact.email,
      telephone: bootstrap.contact.phone,
      contactType: 'customer support',
    },
  };
}

/**
 * Emits Schema.org `LocalBusiness` / `Store` structured data for company showrooms
 * and branch locations (including `PostalAddress` and verified `hasMap` link).
 */
export function buildLocalBusinessJsonLd(
  baseUrl: string,
  bootstrap: PublicBootstrapDTO
) {
  const logoUrl = resolveAbsoluteMediaUrl(baseUrl, bootstrap.brand.logoUrl);
  const locations =
    bootstrap.contact.locations.length > 0
      ? bootstrap.contact.locations
      : [
          {
            id: 'primary',
            label: bootstrap.brand.name,
            address: bootstrap.contact.address,
            phone: bootstrap.contact.phone,
            email: bootstrap.contact.email,
            externalMapUrl: buildExternalGoogleMapsUrl(bootstrap.contact.address),
            isDefault: true,
            sortOrder: 0,
          },
        ];

  const nodes = locations.map((loc) => ({
    '@type': 'Store',
    name:
      loc.placeName ||
      (loc.label && !loc.label.toLowerCase().includes(bootstrap.brand.name.toLowerCase())
        ? `${bootstrap.brand.name} — ${loc.label}`
        : loc.label || bootstrap.brand.name),
    url: buildCanonicalUrl(baseUrl, '/contact'),
    ...(logoUrl ? { image: logoUrl } : {}),
    telephone: loc.phone || bootstrap.contact.phone,
    email: loc.email || bootstrap.contact.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: loc.address,
      addressCountry: 'VN',
    },
    ...(loc.coordinates
      ? {
          geo: {
            '@type': 'GeoCoordinates',
            latitude: loc.coordinates.lat,
            longitude: loc.coordinates.lng,
          },
        }
      : {}),
    ...(loc.externalMapUrl ? { hasMap: loc.externalMapUrl } : {}),
    ...(bootstrap.contact.hours ? { openingHours: bootstrap.contact.hours } : {}),
  }));

  if (nodes.length === 1) {
    return {
      '@context': 'https://schema.org',
      ...nodes[0],
    };
  }

  return {
    '@context': 'https://schema.org',
    '@graph': nodes,
  };
}

export function buildWebsiteJsonLd(
  baseUrl: string,
  bootstrap: PublicBootstrapDTO
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: bootstrap.brand.name,
    url: baseUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${baseUrl.replace(/\/+$/, '')}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildBreadcrumbJsonLd(
  baseUrl: string,
  items: BreadcrumbItemDTO[]
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.label,
      item: buildCanonicalUrl(baseUrl, item.href),
    })),
  };
}

const SCHEMA_AVAILABILITY: Record<string, string> = {
  in_stock: 'https://schema.org/InStock',
  low_stock: 'https://schema.org/LimitedAvailability',
  out_of_stock: 'https://schema.org/OutOfStock',
  preorder: 'https://schema.org/PreOrder',
};

export function buildProductJsonLd(
  baseUrl: string,
  product: PublicProductDetailDTO
) {
  const url = buildCanonicalUrl(baseUrl, product.canonicalPath);

  // Collect clean, deduplicated absolute image URLs (never 3D binaries)
  const rawImages = [
    product.thumbnail?.url,
    ...product.gallery.map((g) => g.url),
  ];
  const images = Array.from(
    new Set(
      rawImages
        .map((imgUrl) => resolveAbsoluteMediaUrl(baseUrl, imgUrl))
        .filter((imgUrl): imgUrl is string => Boolean(imgUrl))
    )
  );

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    url,
    description: product.shortDescription ?? product.seo?.description,
    ...(images.length > 0 ? { image: images } : {}),
    ...(product.sku ? { sku: product.sku } : {}),
    ...(product.barcode && /^\d{8,14}$/.test(product.barcode.trim())
      ? { gtin: product.barcode.trim() }
      : {}),
    ...(product.brand
      ? { brand: { '@type': 'Brand', name: product.brand.name } }
      : {}),
    category: product.category.name,
  };

  // Use AggregateOffer when variants span multiple distinct prices; otherwise single Offer
  const variantPrices = product.variants
    .map((v) => v.price?.amount)
    .filter((n): n is number => typeof n === 'number' && n > 0);
  const uniqueVariantPrices = Array.from(new Set(variantPrices));

  if (uniqueVariantPrices.length > 1) {
    const lowPrice = Math.min(...uniqueVariantPrices);
    const highPrice = Math.max(...uniqueVariantPrices);
    const currency =
      product.variants.find((v) => v.price?.currency)?.price?.currency ??
      product.price?.currency ??
      'VND';
    const anyInStock = product.variants.some(
      (v) => v.availability === 'in_stock' || v.availability === 'low_stock'
    );
    schema.offers = {
      '@type': 'AggregateOffer',
      url,
      priceCurrency: currency,
      lowPrice,
      highPrice,
      offerCount: product.variants.length,
      availability: anyInStock
        ? 'https://schema.org/InStock'
        : SCHEMA_AVAILABILITY[product.availability ?? ''] ??
          'https://schema.org/OutOfStock',
    };
  } else if (product.price) {
    const rawInStock = (product as unknown as { inStock?: boolean }).inStock;
    const mappedAvailability =
      (product.availability && SCHEMA_AVAILABILITY[product.availability]) ||
      (typeof rawInStock === 'boolean'
        ? rawInStock
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock'
        : undefined);
    schema.offers = {
      '@type': 'Offer',
      url,
      priceCurrency: product.price.currency,
      price: product.price.amount,
      itemCondition: 'https://schema.org/NewCondition',
      ...(mappedAvailability ? { availability: mappedAvailability } : {}),
    };
  }

  return schema;
}

export function buildArticleJsonLd(
  baseUrl: string,
  article: PublicContentPageDTO,
  brandName: string
) {
  const coverUrl = resolveAbsoluteMediaUrl(baseUrl, article.cover?.url);
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.excerpt,
    ...(coverUrl ? { image: [coverUrl] } : {}),
    datePublished: article.publishedAt,
    ...(article.updatedAt ? { dateModified: article.updatedAt } : {}),
    url: buildCanonicalUrl(baseUrl, article.canonicalPath),
    author: {
      '@type': 'Organization',
      name: article.author ?? brandName,
    },
    publisher: {
      '@type': 'Organization',
      name: brandName,
    },
  };
}
