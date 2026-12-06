import { formatSeoTitle } from '@tuanmjnh/tm-core';
import type { Metadata } from 'next';
import type {
  BreadcrumbItemDTO,
  PublicBootstrapDTO,
  PublicContentPageDTO,
  PublicProductDetailDTO,
} from '@/lib/api/schemas';

export function buildCanonicalUrl(baseUrl: string, pathname: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${cleanBase}${cleanPath === '/' ? '' : cleanPath}`;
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
  type?: 'website' | 'article';
}): Metadata {
  const canonicalUrl = buildCanonicalUrl(options.baseUrl, options.canonicalPath);
  const fullTitle = formatSeoTitle(
    options.title,
    options.titleTemplate,
    options.brandName
  );

  return {
    title: fullTitle,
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
      ...(options.ogImage ? { images: [{ url: options.ogImage }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: options.description,
    },
  };
}

export function buildOrganizationJsonLd(
  baseUrl: string,
  bootstrap: PublicBootstrapDTO
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: bootstrap.brand.legalName ?? bootstrap.brand.name,
    url: baseUrl,
    description: bootstrap.brand.description,
    contactPoint: {
      '@type': 'ContactPoint',
      email: bootstrap.contact.email,
      telephone: bootstrap.contact.phone,
      contactType: 'customer support',
    },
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
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    url,
    description: product.shortDescription ?? product.seo?.description,
    ...(product.sku ? { sku: product.sku } : {}),
    ...(product.brand
      ? { brand: { '@type': 'Brand', name: product.brand.name } }
      : {}),
    category: product.category.name,
  };

  if (product.price) {
    schema.offers = {
      '@type': 'Offer',
      url,
      priceCurrency: product.price.currency,
      price: product.price.amount,
      ...(product.availability && SCHEMA_AVAILABILITY[product.availability]
        ? { availability: SCHEMA_AVAILABILITY[product.availability] }
        : {}),
    };
  }

  return schema;
}

export function buildArticleJsonLd(
  baseUrl: string,
  article: PublicContentPageDTO,
  brandName: string
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.excerpt,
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
