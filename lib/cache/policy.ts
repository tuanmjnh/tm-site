export const CACHE_TAGS = {
  all: 'tm:all',
  bootstrap: 'tm:bootstrap',
  navigation: 'tm:navigation',
  showcase: 'tm:showcase',
  home: 'tm:home',
  products: 'tm:products',
  product: (slug: string) => `tm:product:${slug}`,
  categories: 'tm:categories',
  category: (slug: string) => `tm:category:${slug}`,
  content: 'tm:content',
  contentItem: (slug: string) => `tm:content:${slug}`,
  redirects: 'tm:redirects',
  sitemap: 'tm:sitemap',
} as const;

export const CACHE_TTL_SECONDS = {
  bootstrap: 300,
  navigation: 300,
  home: 180,
  products: 120,
  productDetail: 120,
  categories: 300,
  content: 300,
  sitemap: 600,
  search: 0,
} as const;

export interface CachePolicyOptions {
  revalidate: number | false;
  tags: string[];
  cache?: RequestCache;
}

export function buildPublicCacheOptions(
  ttl: number,
  tags: string[]
): CachePolicyOptions {
  if (ttl <= 0) {
    return { revalidate: 0, tags, cache: 'no-store' };
  }
  return { revalidate: ttl, tags };
}

const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9-_]{0,140}$/i;

/**
 * Maps TM-Admin cache tags to public Next.js route paths that should be
 * revalidated alongside `revalidateTag` and in-memory tag eviction.
 */
export function resolveRevalidationPathsForTags(
  tags: readonly string[]
): string[] {
  const paths = new Set<string>();

  for (const tag of tags) {
    if (tag === CACHE_TAGS.all) {
      paths.add('/');
      paths.add('/products');
      paths.add('/articles');
      paths.add('/about');
      paths.add('/contact');
      paths.add('/privacy');
      paths.add('/privacy-policy');
      paths.add('/chinh-sach-bao-mat');
      paths.add('/terms');
      paths.add('/terms-of-service');
      paths.add('/dieu-khoan-su-dung');
      paths.add('/sitemap.xml');
      continue;
    }

    if (
      tag === CACHE_TAGS.bootstrap ||
      tag === CACHE_TAGS.navigation ||
      tag === CACHE_TAGS.showcase
    ) {
      paths.add('/');
      paths.add('/about');
      paths.add('/contact');
      continue;
    }

    if (tag === CACHE_TAGS.home) {
      paths.add('/');
      continue;
    }

    if (tag === CACHE_TAGS.products || tag === CACHE_TAGS.categories) {
      paths.add('/');
      paths.add('/products');
      paths.add('/sitemap.xml');
      continue;
    }

    if (tag.startsWith('tm:product:')) {
      const slug = tag.slice('tm:product:'.length);
      if (SAFE_SLUG_RE.test(slug)) {
        paths.add(`/products/${slug}`);
        paths.add('/products');
      }
      continue;
    }

    if (tag.startsWith('tm:category:')) {
      const slug = tag.slice('tm:category:'.length);
      if (SAFE_SLUG_RE.test(slug)) {
        paths.add(`/categories/${slug}`);
        paths.add('/products');
      }
      continue;
    }

    if (tag === CACHE_TAGS.content) {
      paths.add('/articles');
      paths.add('/about');
      paths.add('/privacy');
      paths.add('/privacy-policy');
      paths.add('/chinh-sach-bao-mat');
      paths.add('/terms');
      paths.add('/terms-of-service');
      paths.add('/dieu-khoan-su-dung');
      paths.add('/sitemap.xml');
      continue;
    }

    if (tag.startsWith('tm:content:')) {
      const slug = tag.slice('tm:content:'.length);
      if (SAFE_SLUG_RE.test(slug)) {
        paths.add(`/articles/${slug}`);
        paths.add(`/content/${slug}`);
        paths.add('/articles');
        if (
          slug === 'chinh-sach-bao-mat' ||
          slug === 'privacy' ||
          slug === 'privacy-policy'
        ) {
          paths.add('/privacy');
          paths.add('/privacy-policy');
          paths.add('/chinh-sach-bao-mat');
        }
        if (
          slug === 'dieu-khoan-su-dung' ||
          slug === 'terms' ||
          slug === 'terms-of-service'
        ) {
          paths.add('/terms');
          paths.add('/terms-of-service');
          paths.add('/dieu-khoan-su-dung');
        }
      }
      continue;
    }

    if (tag === CACHE_TAGS.sitemap) {
      paths.add('/sitemap.xml');
    }
  }

  return Array.from(paths);
}
