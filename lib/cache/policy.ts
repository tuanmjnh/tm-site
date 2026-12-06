export const CACHE_TAGS = {
  bootstrap: 'tm:bootstrap',
  navigation: 'tm:navigation',
  home: 'tm:home',
  products: 'tm:products',
  product: (slug: string) => `tm:product:${slug}`,
  categories: 'tm:categories',
  category: (slug: string) => `tm:category:${slug}`,
  content: 'tm:content',
  contentItem: (slug: string) => `tm:content:${slug}`,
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
