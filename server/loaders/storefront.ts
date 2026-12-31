import 'server-only';
import { cache } from 'react';
import {
  type PublicBootstrapResponse,
  type PublicBrandingResponse,
  type PublicCategory as ContractPublicCategory,
  type PublicCreateInquiryInput,
  type PublicCreateInquiryResponse,
  type PublicPagesResponse,
  type PublicPostsResponse,
  type PublicProduct,
  type PublicProductsResponse,
  type PublicRedirectListResponse,
  type PublicRedirectLookupResponse,
} from '@tuanmjnh/tm-admin-contracts/public/v1';
import { clampPagination } from '@tuanmjnh/tm-core';
import {
  matchesVietnameseSearch,
  normalizeVietnameseSearchText,
  scoreVietnameseSearchMatch,
} from '@/lib/search/vietnamese';
import {
  expandStaticSlugAliases,
  resolveCompanyTokens,
  type CompanyAddressInput,
  type CompanyTokenSource,
} from '@/lib/content/company-tokens';
import { sanitizeRichHtml } from '@/lib/sanitize/html';
import {
  adaptBootstrapResponse,
  adaptCategoriesFromBootstrap,
  adaptNavigationFromBootstrap,
  adaptPostToContentPage,
  adaptPostToSummary,
  adaptProductToCard,
  adaptProductToDetail,
  adaptStaticPageToContentPage,
} from '@/lib/api/adapters';
import { runContractCall } from '@/lib/api/client';
import { TmApiError } from '@/lib/api/errors';
import {
  getFixtureBootstrapV1,
  getFixtureBrandingV1,
  getFixturePagesV1,
  getFixturePostsV1,
  getFixtureProductsV1,
  getFixtureRedirectsV1,
} from '@/lib/api/fixtures';
import type {
  ArticleFormat,
  PublicBootstrapDTO,
  PublicCategoryDTO,
  PublicContentPageDTO,
  PublicContentSummaryDTO,
  PublicHomeResponseDTO,
  PublicNavigationDTO,
  PublicProductCardDTO,
  PublicProductDetailDTO,
  PublicProductListResponseDTO,
  PublicSitemapEntryDTO,
  SearchArticleCategoryDTO,
  SearchQuickPageDTO,
  UniversalSearchResultDTO,
} from '@/lib/api/schemas';
import {
  CACHE_TAGS,
  CACHE_TTL_SECONDS,
  buildPublicCacheOptions,
} from '@/lib/cache/policy';
import { withServerTtlCache } from '@/lib/cache/server-memory-cache';
import { resolvePublicTenantBranding } from '@/lib/branding/tenant-assets';
import { getServerEnv, type DataSourceMode } from '@/lib/config/env';
import {
  createPublicOrderInMongo,
  listRedirectsFromMongo,
  loadAllSitemapRecordsFromMongo,
  loadArticleFacetsFromMongo,
  loadBootstrapFromMongo,
  loadBrandingFromMongo,
  loadCategoryThumbnailsFromMongo,
  loadCompanyShowcaseFromMongo,
  loadContentModel3dFromMongo,
  loadModel3dProductIdsFromMongo,
  loadPagesFromMongo,
  loadPostsFromMongo,
  loadProductBySlugFromMongo,
  loadProductFacetsFromMongo,
  loadProductsFromMongo,
  loadStorefrontCommerceAndAnnouncementFromMongo,
  lookupRedirectInMongo,
  previewPublicOrderInMongo,
  submitInquiryToMongo,
  type ArticleFacetsFromMongo,
  type ArticleMongoSort,
  type CompanyShowcaseData,
  type CreatePublicOrderInput,
  type CreatedPublicOrder,
  type OrderPreviewResult,
  type StorefrontCommerceAndAnnouncement,
} from '@/server/db/tm-admin-repository';
import {
  localizeBrandDescription,
  localizeBrandTagline,
} from '@/lib/storefront/display-labels';
import { serializePublicProductModel3D } from '@/server/serializers/product-model3d';

export interface LoaderResult<T> {
  data: T;
  source: DataSourceMode;
}

export interface ProductQueryParams {
  q?: string;
  category?: string;
  availability?: string;
  minPrice?: number;
  maxPrice?: number;
  attrs?: Array<{ key: string; value: string }>;
  sort?: string;
  page?: number;
  limit?: number;
  locale?: 'vi' | 'en';
}

export type UniversalSearchResult = UniversalSearchResultDTO;

function normalizeSearchText(input: string): string {
  return normalizeVietnameseSearchText(input);
}

function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function matchesSearchQuery(haystack: string, rawQuery: string): boolean {
  return matchesVietnameseSearch(haystack, rawQuery);
}

const ARTICLE_FORMAT_META: Record<
  ArticleFormat,
  { vi: string; en: string; keywords: string }
> = {
  standard: {
    vi: 'Phân tích chuyên sâu',
    en: 'Editorial Essay',
    keywords: 'phan tich chuyen sau bai viet tieu chuan tin tuc standard essay blog',
  },
  gallery: {
    vi: 'Bộ sưu tập ảnh',
    en: 'Photo Lookbook',
    keywords: 'bo suu tap anh hinh anh thu vien gallery photo lookbook',
  },
  video: {
    vi: 'Video kỹ thuật',
    en: 'Technical Video',
    keywords: 'video clip ky thuat phim quay review',
  },
  audio: {
    vi: 'Âm thanh / Podcast',
    en: 'Audio Briefing',
    keywords: 'am thanh podcast audio radio trao doi',
  },
  guide: {
    vi: 'Hướng dẫn từng bước',
    en: 'Step-by-Step Guide',
    keywords: 'huong dan tung buoc quy trinh lap dat su dung guide tutorial how to',
  },
  quote: {
    vi: 'Góc nhìn thiết kế',
    en: 'Design Perspective',
    keywords: 'goc nhin thiet ke trich dan quan diem quote perspective',
  },
  link: {
    vi: 'Tài liệu liên kết',
    en: 'External Reference',
    keywords: 'tai lieu lien ket tham chieu link reference resource',
  },
};

function assertConfiguredOrFixture(): DataSourceMode {
  const env = getServerEnv();
  if (env.dataSourceMode === 'unconfigured') {
    throw new TmApiError(
      'UNCONFIGURED',
      'TM-Site chưa được kết nối tới TM-Admin (MONGODB_URI hoặc TM_ADMIN_API_URL).',
      503,
      'unconfigured'
    );
  }
  return env.dataSourceMode;
}

const BOOTSTRAP_TTL_MS = 45_000;
const CONTENT_TTL_MS = 20_000;

const fetchRawBootstrap = cache(
  async (
    locale?: 'vi' | 'en'
  ): Promise<{ raw: PublicBootstrapResponse; source: DataSourceMode }> => {
    const mode = assertConfiguredOrFixture();
    const activeLocale = locale ?? getServerEnv().defaultLocale;

    if (mode === 'mongo') {
      const raw = await withServerTtlCache(
        `mongo:bootstrap:${activeLocale}`,
        BOOTSTRAP_TTL_MS,
        () => loadBootstrapFromMongo(activeLocale),
        {
          tags: [CACHE_TAGS.bootstrap, CACHE_TAGS.navigation],
          staleWhileRevalidateMs: BOOTSTRAP_TTL_MS * 2,
        }
      );
      return { raw, source: 'mongo' };
    }

    if (mode === 'fixture') {
      return { raw: getFixtureBootstrapV1(activeLocale), source: 'fixture' };
    }

    const raw = await runContractCall(
      buildPublicCacheOptions(CACHE_TTL_SECONDS.bootstrap, [
        CACHE_TAGS.bootstrap,
      ]),
      (client) => client.getBootstrap({ locale: activeLocale })
    );
    return { raw, source: 'live' };
  }
);

const fetchRawBranding = cache(
  async (locale?: 'vi' | 'en'): Promise<PublicBrandingResponse | null> => {
    const mode = assertConfiguredOrFixture();
    const activeLocale = locale ?? getServerEnv().defaultLocale;
    if (mode === 'mongo') {
      try {
        return await withServerTtlCache(
          `mongo:branding:${activeLocale}`,
          BOOTSTRAP_TTL_MS,
          () => loadBrandingFromMongo(activeLocale),
          {
            tags: [CACHE_TAGS.bootstrap],
            staleWhileRevalidateMs: BOOTSTRAP_TTL_MS * 2,
          }
        );
      } catch {
        return null;
      }
    }
    if (mode === 'fixture') {
      return getFixtureBrandingV1(activeLocale);
    }
    try {
      return await runContractCall(
        buildPublicCacheOptions(CACHE_TTL_SECONDS.bootstrap, [
          CACHE_TAGS.bootstrap,
        ]),
        (client) => client.getBranding()
      );
    } catch {
      return null;
    }
  }
);

const fetchMongoProductFacets = cache(
  async (categoryScopeKey = 'all', categoryIds?: string[], locale: 'vi' | 'en' = 'vi') =>
    withServerTtlCache(
      `mongo:product-facets:${locale}:${categoryScopeKey}`,
      CONTENT_TTL_MS,
      () => loadProductFacetsFromMongo({ categoryIds, locale }),
      {
        tags: [CACHE_TAGS.products, CACHE_TAGS.categories],
        staleWhileRevalidateMs: CONTENT_TTL_MS * 2,
      }
    )
);

const fetchMongoModel3dIds = cache(async (): Promise<Set<string>> => {
  try {
    const ids = await withServerTtlCache(
      'mongo:product-model3d-ids',
      BOOTSTRAP_TTL_MS,
      () => loadModel3dProductIdsFromMongo(),
      {
        tags: [CACHE_TAGS.products],
        staleWhileRevalidateMs: BOOTSTRAP_TTL_MS * 2,
      }
    );
    return new Set(ids);
  } catch {
    return new Set<string>();
  }
});

const fetchMongoCategoryThumbnails = cache(
  async (locale: 'vi' | 'en'): Promise<Record<string, string>> => {
    try {
      return await withServerTtlCache(
        `mongo:category-thumbnails:${locale}`,
        BOOTSTRAP_TTL_MS,
        () => loadCategoryThumbnailsFromMongo(locale),
        {
          tags: [CACHE_TAGS.categories],
          staleWhileRevalidateMs: BOOTSTRAP_TTL_MS * 2,
        }
      );
    } catch {
      return {};
    }
  }
);

async function fetchRawProducts(options: {
  locale?: 'vi' | 'en';
  categoryId?: string;
  page?: number;
  limit?: number;
}): Promise<{ raw: PublicProductsResponse; source: DataSourceMode }> {
  const mode = assertConfiguredOrFixture();
  const activeLocale = options.locale ?? getServerEnv().defaultLocale;

  if (mode === 'mongo') {
    const page = options.page ?? 1;
    const limit = options.limit ?? 50;
    const raw = await withServerTtlCache(
      `mongo:products:${activeLocale}:${options.categoryId ?? 'all'}:${page}:${limit}`,
      CONTENT_TTL_MS,
      () =>
        loadProductsFromMongo({
          locale: activeLocale,
          categoryId: options.categoryId,
          page,
          limit,
        }),
      {
        tags: [CACHE_TAGS.products, CACHE_TAGS.categories, CACHE_TAGS.home],
        staleWhileRevalidateMs: CONTENT_TTL_MS * 2,
      }
    );
    return { raw, source: 'mongo' };
  }

  if (mode === 'fixture') {
    const all = getFixtureProductsV1(activeLocale);
    const filtered = options.categoryId
      ? all.items.filter((item) => item.categoryId === options.categoryId)
      : all.items;
    return {
      raw: {
        ...all,
        total: filtered.length,
        items: filtered,
      },
      source: 'fixture',
    };
  }

  const raw = await runContractCall(
    buildPublicCacheOptions(CACHE_TTL_SECONDS.products, [CACHE_TAGS.products]),
    (client) =>
      client.getProducts({
        locale: activeLocale,
        categoryId: options.categoryId,
        page: options.page ?? 1,
        limit: options.limit ?? 50,
      })
  );
  return { raw, source: 'live' };
}

async function fetchRawPosts(options: {
  locale?: 'vi' | 'en';
  slug?: string;
  q?: string;
  format?: string;
  category?: string;
  sort?: ArticleMongoSort;
  page?: number;
  limit?: number;
  maxLimit?: number;
}): Promise<{ raw: PublicPostsResponse; source: DataSourceMode }> {
  const mode = assertConfiguredOrFixture();
  const activeLocale = options.locale ?? getServerEnv().defaultLocale;

  if (mode === 'mongo') {
    const page = options.page ?? 1;
    const limit = options.limit ?? 12;
    const qKey = options.q?.trim().toLowerCase() ?? '';
    const formatKey = options.format?.trim().toLowerCase() ?? 'all';
    const catKey = options.category?.trim().toLowerCase() ?? 'all';
    const sortKey = options.sort ?? 'newest';
    const cacheKey = `mongo:posts:${activeLocale}:${options.slug ?? 'all'}:${formatKey}:${catKey}:${sortKey}:${page}:${limit}:${qKey}`;
    const raw = await withServerTtlCache(
      cacheKey,
      CONTENT_TTL_MS,
      () =>
        loadPostsFromMongo({
          locale: activeLocale,
          slug: options.slug,
          q: options.q,
          format: options.format,
          category: options.category,
          sort: options.sort,
          page,
          limit,
          maxLimit: options.maxLimit,
        }),
      {
        tags: options.slug
          ? [CACHE_TAGS.content, CACHE_TAGS.contentItem(options.slug)]
          : [CACHE_TAGS.content, CACHE_TAGS.home],
        staleWhileRevalidateMs: CONTENT_TTL_MS * 2,
      }
    );
    return { raw, source: 'mongo' };
  }

  if (mode === 'fixture') {
    const all = getFixturePostsV1(activeLocale);
    let filtered = options.slug
      ? all.items.filter((p) => p.slug === options.slug)
      : all.items;

    if (options.format && options.format !== 'all') {
      const targetFmt = options.format.toLowerCase();
      filtered = filtered.filter((p) => {
        const pf = String(p.format ?? 'standard').toLowerCase();
        if (targetFmt === 'guide') return pf === 'guide' || pf === 'dynamic';
        return pf === targetFmt;
      });
    }
    if (options.category && options.category !== 'all') {
      const targetCat = options.category.trim().toLowerCase();
      filtered = filtered.filter(
        (p) => (p.category ?? '').trim().toLowerCase() === targetCat
      );
    }
    if (options.q?.trim()) {
      const q = options.q.trim();
      filtered = filtered.filter((p) =>
        matchesVietnameseSearch(
          `${p.title} ${p.excerpt} ${p.category} ${p.author ?? ''} ${(p.tags ?? []).join(' ')}`,
          q
        )
      );
    }
    if (options.sort === 'oldest') {
      filtered = [...filtered].sort(
        (a, b) => Date.parse(String(a.updatedAt)) - Date.parse(String(b.updatedAt))
      );
    } else if (options.sort === 'title') {
      filtered = [...filtered].sort((a, b) => a.title.localeCompare(b.title));
    }

    const page = Math.max(1, options.page ?? 1);
    const limit = Math.min(options.maxLimit ?? 24, Math.max(1, options.limit ?? 12));
    const start = (page - 1) * limit;
    const paged = options.slug ? filtered : filtered.slice(start, start + limit);

    return {
      raw: {
        ...all,
        page,
        limit,
        total: filtered.length,
        items: paged,
      },
      source: 'fixture',
    };
  }

  const raw = await runContractCall(
    buildPublicCacheOptions(CACHE_TTL_SECONDS.content, [CACHE_TAGS.content]),
    (client) =>
      client.getPosts({
        locale: activeLocale,
        slug: options.slug,
        page: options.page ?? 1,
        limit: options.limit ?? 12,
      })
  );
  return { raw, source: 'live' };
}

async function fetchRawPages(options: {
  locale?: 'vi' | 'en';
  slug?: string;
}): Promise<{ raw: PublicPagesResponse; source: DataSourceMode }> {
  const env = getServerEnv();
  const mode = assertConfiguredOrFixture();
  const activeLocale = options.locale ?? env.defaultLocale;

  // Priority 1: TM-Admin Public Pages API (Single Source of Truth when TM_ADMIN_API_URL is set)
  if (env.adminApiUrl) {
    try {
      const slugAliases = options.slug
        ? expandStaticSlugAliases(options.slug)
        : [undefined];
      for (const candidateSlug of slugAliases) {
        const raw = await runContractCall(
          buildPublicCacheOptions(
            60,
            candidateSlug
              ? [CACHE_TAGS.content, CACHE_TAGS.contentItem(candidateSlug)]
              : [CACHE_TAGS.content]
          ),
          (client) =>
            client.getPages({
              locale: activeLocale,
              slug: candidateSlug,
            }),
          undefined,
          { suppressLog: mode === 'mongo' || mode === 'fixture' }
        );
        if (raw.items.length > 0 || !options.slug) {
          return { raw, source: 'live' };
        }
      }
    } catch {
      // Fall through cleanly to MongoDB / fixture when API is temporarily unavailable
    }
  }

  if (mode === 'mongo') {
    const raw = await withServerTtlCache(
      `mongo:pages:${activeLocale}:${options.slug ?? 'all'}`,
      BOOTSTRAP_TTL_MS,
      () =>
        loadPagesFromMongo({
          locale: activeLocale,
          slug: options.slug,
        }),
      {
        tags: options.slug
          ? [CACHE_TAGS.content, CACHE_TAGS.contentItem(options.slug)]
          : [CACHE_TAGS.content],
        staleWhileRevalidateMs: BOOTSTRAP_TTL_MS * 2,
      }
    );
    return { raw, source: 'mongo' };
  }

  if (mode === 'fixture') {
    const all = getFixturePagesV1(activeLocale);
    const aliasSet = options.slug
      ? new Set(expandStaticSlugAliases(options.slug).map((s) => s.toLowerCase()))
      : null;
    const filtered = aliasSet
      ? all.items.filter((p) => aliasSet.has(p.slug.toLowerCase()))
      : all.items;
    return {
      raw: { ...all, total: filtered.length, items: filtered },
      source: 'fixture',
    };
  }

  const raw = await runContractCall(
    buildPublicCacheOptions(60, [CACHE_TAGS.content]),
    (client) =>
      client.getPages({
        locale: activeLocale,
        slug: options.slug,
      })
  );
  return { raw, source: 'live' };
}

function mapCategoriesById(
  categories: readonly ContractPublicCategory[]
): Map<string, ContractPublicCategory> {
  const map = new Map<string, ContractPublicCategory>();
  for (const cat of categories) {
    map.set(cat.id, cat);
  }
  return map;
}

/**
 * Collects a category ID together with all descendant category IDs in the tree
 * so parent category pages & rolled-up counts include child category products.
 */
function collectDescendantCategoryIds(
  categories: readonly ContractPublicCategory[],
  rootId: string
): string[] {
  const childrenByParent = new Map<string, string[]>();
  for (const cat of categories) {
    if (cat.parentId) {
      const list = childrenByParent.get(cat.parentId) ?? [];
      list.push(cat.id);
      childrenByParent.set(cat.parentId, list);
    }
  }

  const visited = new Set<string>();
  const stack = [rootId];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (visited.has(current)) continue;
    visited.add(current);
    const children = childrenByParent.get(current);
    if (children) {
      for (const childId of children) {
        if (!visited.has(childId)) stack.push(childId);
      }
    }
  }
  return Array.from(visited);
}

function buildRolledUpCategoryCounts(
  categories: readonly ContractPublicCategory[],
  directCounts: Record<string, number>
): Map<string, number> {
  const rolled = new Map<string, number>();
  for (const cat of categories) {
    if (cat.type !== 'product') continue;
    const ids = collectDescendantCategoryIds(categories, cat.id);
    let total = 0;
    for (const id of ids) {
      total += directCounts[id] ?? 0;
    }
    rolled.set(cat.id, total);
  }
  return rolled;
}

export const loadCompanyShowcase = cache(
  async (
    locale?: 'vi' | 'en'
  ): Promise<LoaderResult<CompanyShowcaseData | null>> => {
    const mode = assertConfiguredOrFixture();
    const activeLocale = locale ?? getServerEnv().defaultLocale;
    if (mode === 'mongo') {
      try {
        const data = await withServerTtlCache(
          `mongo:showcase:${activeLocale}`,
          BOOTSTRAP_TTL_MS,
          () => loadCompanyShowcaseFromMongo(activeLocale),
          {
            tags: [CACHE_TAGS.bootstrap, CACHE_TAGS.showcase],
            staleWhileRevalidateMs: BOOTSTRAP_TTL_MS * 2,
          }
        );
        return { data, source: 'mongo' };
      } catch {
        return { data: null, source: 'mongo' };
      }
    }
    return { data: null, source: mode };
  }
);

const loadStorefrontCommerceAndAnnouncement = cache(
  async (
    locale: 'vi' | 'en'
  ): Promise<StorefrontCommerceAndAnnouncement | null> => {
    const mode = assertConfiguredOrFixture();
    if (mode !== 'mongo') return null;
    try {
      return await withServerTtlCache(
        `mongo:commerce-announcement:${locale}`,
        BOOTSTRAP_TTL_MS,
        () => loadStorefrontCommerceAndAnnouncementFromMongo(locale),
        {
          tags: [CACHE_TAGS.bootstrap],
          staleWhileRevalidateMs: BOOTSTRAP_TTL_MS * 2,
        }
      );
    } catch {
      return null;
    }
  }
);

export const loadBootstrap = cache(
  async (locale?: 'vi' | 'en'): Promise<LoaderResult<PublicBootstrapDTO>> => {
    const activeLocale = locale ?? getServerEnv().defaultLocale;
    const tenantBranding = resolvePublicTenantBranding(
      getServerEnv().tenantCode
    );
    const [{ raw, source }, branding, showcaseRes, commerceExtras] =
      await Promise.all([
        fetchRawBootstrap(activeLocale),
        fetchRawBranding(activeLocale),
        loadCompanyShowcase(activeLocale),
        loadStorefrontCommerceAndAnnouncement(activeLocale),
      ]);
    return {
      data: adaptBootstrapResponse(raw, branding, {
        openingHours: showcaseRes.data?.openingHours,
        defaultLogoUrl: tenantBranding.assets.logo,
        locations: showcaseRes.data?.locations,
        announcement: commerceExtras?.announcement,
        commerce: commerceExtras?.commerce,
        seo: showcaseRes.data?.seo,
      }),
      source,
    };
  }
);

export async function loadRawBootstrapContract(
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicBootstrapResponse>> {
  const { raw, source } = await fetchRawBootstrap(locale);
  return { data: raw, source };
}

export const loadNavigation = cache(
  async (locale?: 'vi' | 'en'): Promise<LoaderResult<PublicNavigationDTO>> => {
    const { raw, source } = await fetchRawBootstrap(locale);
    return { data: adaptNavigationFromBootstrap(raw), source };
  }
);

export async function loadHome(
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicHomeResponseDTO>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const isEn = activeLocale === 'en';
  const mode = assertConfiguredOrFixture();

  const [
    { raw: bootstrap, source },
    branding,
    productsRes,
    postsRes,
    mongoFacets,
    showcaseRes,
    model3dIds,
    categoryThumbnails,
  ] = await Promise.all([
    fetchRawBootstrap(activeLocale),
    fetchRawBranding(activeLocale),
    fetchRawProducts({ locale: activeLocale, page: 1, limit: 24 }),
    fetchRawPosts({ locale: activeLocale, page: 1, limit: 4 }),
    mode === 'mongo' ? fetchMongoProductFacets() : Promise.resolve(null),
    loadCompanyShowcase(activeLocale),
    mode === 'mongo' ? fetchMongoModel3dIds() : Promise.resolve(new Set<string>()),
    mode === 'mongo' ? fetchMongoCategoryThumbnails(activeLocale) : Promise.resolve(undefined),
  ]);

  const categoriesById = mapCategoriesById(bootstrap.categories);
  const currency = bootstrap.currency.baseCurrency || 'VND';
  const rolledCategoryCounts = mongoFacets
    ? buildRolledUpCategoryCounts(bootstrap.categories, mongoFacets.byCategoryId)
    : undefined;

  const featuredCategories = adaptCategoriesFromBootstrap(
    bootstrap.categories,
    productsRes.raw.items,
    activeLocale,
    rolledCategoryCounts,
    categoryThumbnails
  );
  const featuredProducts = productsRes.raw.items
    .slice(0, 6)
    .map((p) =>
      adaptProductToCard(p, categoriesById, currency, undefined, model3dIds.has(p.id))
    );
  const editorialArticles = postsRes.raw.items
    .slice(0, 3)
    .map(adaptPostToSummary);

  const brandName =
    branding?.brand.name ||
    bootstrap.company?.brandName ||
    bootstrap.seo.siteShortName ||
    'TM-Site';

  const isLiveBrand = source === 'mongo' || source === 'live';
  const showcase = showcaseRes.data;
  const heroHeadline = isLiveBrand
    ? showcase?.slogan ||
      (branding?.brand.tagline
        ? localizeBrandTagline(branding.brand.tagline, activeLocale)
        : undefined) ||
      (isEn
        ? `${brandName} — Curated official catalog.`
        : `${brandName} — Bộ sưu tập chính hãng.`)
    : isEn
      ? 'Architectural lighting & precision workspace hardware.'
      : 'Thiết bị kiến trúc tinh gọn cho không gian làm việc chính xác.';

  const heroSubheadline =
    (branding?.brand.description
      ? localizeBrandDescription(branding.brand.description, activeLocale)
      : undefined) ||
    bootstrap.company?.about ||
    (isEn
      ? 'Explore verified products synchronized directly from TM-Admin with transparent pricing, QR traceability, and nationwide delivery.'
      : 'Khám phá danh mục sản phẩm chính hãng đồng bộ trực tiếp từ TM-Admin với giá bán minh bạch, định danh QR và giao hàng toàn quốc.');

  const heroVisualUrl = isLiveBrand ? showcase?.bannerUrl : undefined;

  const highlights: Array<{ label: string; value: string }> = [];

  const brandStory = isLiveBrand
    ? {
        heading: isEn
          ? `${brandName} — Official digital storefront & direct consultation.`
          : `${brandName} — Không gian trải nghiệm & đặt hàng trực tuyến chính hãng.`,
        summary:
          bootstrap.company?.about ||
          (isEn
            ? 'Direct catalog synchronization with real-time stock status, SKU verification via QR code, and dedicated customer support.'
            : 'Đồng bộ trực tiếp danh mục sản phẩm, tình trạng tồn kho thực tế, tra cứu định danh QR và tư vấn dự án trực tiếp.'),
        pillars: [
          {
            index: '01',
            title: isEn ? 'Verified Official Catalog' : 'Sản phẩm chính hãng minh bạch',
            description: isEn
              ? 'Specifications, variants, and pricing are synced directly from our official management system.'
              : 'Thông số kỹ thuật, phiên bản và giá niêm yết được đồng bộ trực tiếp từ hệ thống quản trị chính thức.',
          },
          {
            index: '02',
            title: isEn ? 'Dedicated Consultation' : 'Tư vấn & bảo hành chu đáo',
            description: isEn
              ? 'Direct showroom support, custom project quotations, and transparent order tracking.'
              : 'Hỗ trợ tư vấn trực tiếp tại showroom, báo giá công trình và tra cứu tiến độ đơn hàng minh bạch.',
          },
          {
            index: '03',
            title: isEn ? 'Seamless Multi-Device Shopping' : 'Mua sắm & tra cứu QR đa thiết bị',
            description: isEn
              ? 'Scan product QR codes in-store, place orders online, and track delivery status in real time.'
              : 'Quét mã QR tra cứu nhanh sản phẩm tại showroom, đặt hàng trực tuyến và theo dõi đơn hàng mọi lúc.',
          },
        ],
      }
    : {
        heading: isEn
          ? 'Precision engineering in every daily studio touchpoint.'
          : 'Kỹ thuật chính xác trong từng chi tiết sử dụng hằng ngày.',
        summary: isEn
          ? 'Designed in Ho Chi Minh City and backed by 24-month SKU-tracked warranty, open specifications, and dedicated project support.'
          : 'Thiết kế và kiểm định tại TP. Hồ Chí Minh với bảo hành 24 tháng theo mã SKU, minh bạch thông số quang học – cơ khí và hỗ trợ dự án trực tiếp.',
        pillars: [
          {
            index: '01',
            title: isEn ? 'CNC Anodized Durability' : 'Hoàn thiện nhôm CNC bền bỉ',
            description: isEn
              ? 'Extruded 6061 & 6063-T5 aluminum frames assembled with serviceable metric fasteners.'
              : 'Thân nhôm định hình 6061 & 6063-T5 anod mờ, lắp ráp bằng ốc lục giác tiêu chuẩn dễ bảo trì.',
          },
          {
            index: '02',
            title: isEn ? 'Studio-Grade Optics' : 'Quang học & âm học kiểm chuẩn',
            description: isEn
              ? 'Full-spectrum Ra 97+ illumination (UGR < 16) paired with ISO 354 NRC 0.85 acoustic panels.'
              : 'Nguồn sáng toàn phổ Ra 97+ (UGR < 16) kết hợp vật liệu tiêu âm đạt chứng nhận ISO 354 NRC 0.85.',
          },
          {
            index: '03',
            title: isEn ? 'Seamless Multi-Device Shopping' : 'Mua sắm & đồng bộ đa thiết bị',
            description: isEn
              ? 'Sign in with Google to sync cart, saved items, order history, and scan product QR labels instantly.'
              : 'Đăng nhập Google đồng bộ giỏ hàng, lịch sử đơn hàng, yêu thích và quét mã QR tra cứu sản phẩm tức thì.',
          },
        ],
      };

  return {
    source,
    data: {
      hero: {
        eyebrow: `${brandName} · ${
          isLiveBrand
            ? isEn
              ? 'Official Storefront'
              : 'Cửa hàng chính hãng'
            : isEn
              ? 'Architectural Hardware Store'
              : 'Cửa hàng thiết bị kiến trúc'
        }`,
        headline: heroHeadline,
        subheadline: heroSubheadline,
        primaryAction: {
          label: isEn ? 'Shop collection' : 'Khám phá sản phẩm',
          href: '/products',
        },
        secondaryAction: {
          label: isEn ? 'Contact consultation' : 'Liên hệ tư vấn',
          href: '/contact',
        },
        visual: {
          url: heroVisualUrl,
          alt: heroHeadline,
          placeholderKind: isLiveBrand ? 'workspace' : 'luminaires',
          accentTone: isLiveBrand ? 'slate' : 'cobalt',
        },
        highlights,
      },
      featuredCategories,
      featuredProducts,
      brandStory,
      editorialArticles,
    },
  };
}

export async function loadProducts(
  params: ProductQueryParams,
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicProductListResponseDTO>> {
  const activeLocale = locale ?? params.locale ?? getServerEnv().defaultLocale;
  const isEn = activeLocale === 'en';
  const { raw: bootstrap, source } = await fetchRawBootstrap(activeLocale);
  const categoriesById = mapCategoriesById(bootstrap.categories);
  const currency = bootstrap.currency.baseCurrency || 'VND';

  const productCategories = bootstrap.categories.filter(
    (c) => c.type === 'product'
  );
  const matchedCategory = params.category
    ? productCategories.find(
        (c) => c.slug === params.category || c.id === params.category
      )
    : undefined;

  const clamped = clampPagination({
    page: params.page,
    limit: params.limit,
    defaultLimit: 9,
    maxLimit: 24,
  });

  const appliedSort = params.sort ?? 'featured';
  const activeAttrs = Array.isArray(params.attrs) ? params.attrs : [];
  const hasMinPrice = typeof params.minPrice === 'number' && Number.isFinite(params.minPrice);
  const hasMaxPrice = typeof params.maxPrice === 'number' && Number.isFinite(params.maxPrice);

  if (source === 'mongo') {
    const matchedCategoryIds = matchedCategory
      ? collectDescendantCategoryIds(productCategories, matchedCategory.id)
      : undefined;

    const attrCacheKey =
      activeAttrs.length > 0
        ? activeAttrs.map((a) => `${a.key}=${a.value}`).join('|')
        : 'none';
    const priceCacheKey = `${hasMinPrice ? params.minPrice : ''}-${hasMaxPrice ? params.maxPrice : ''}`;

    const fetchProductsList = () =>
      loadProductsFromMongo({
        locale: activeLocale,
        categoryIds: matchedCategoryIds,
        q: params.q,
        availability: params.availability,
        minPrice: params.minPrice,
        maxPrice: params.maxPrice,
        attrs: activeAttrs,
        sort: appliedSort,
        page: clamped.page,
        limit: clamped.limit,
      });

    const [productsRaw, mongoFacets, model3dIds] = await Promise.all([
      params.q || activeAttrs.length > 0 || hasMinPrice || hasMaxPrice
        ? fetchProductsList()
        : withServerTtlCache(
            `mongo:catalog:${activeLocale}:${matchedCategory?.id ?? 'all'}:${params.availability ?? 'all'}:${priceCacheKey}:${attrCacheKey}:${appliedSort}:${clamped.page}:${clamped.limit}`,
            CONTENT_TTL_MS,
            fetchProductsList,
            {
              tags: matchedCategory
                ? [
                    CACHE_TAGS.products,
                    CACHE_TAGS.categories,
                    CACHE_TAGS.category(matchedCategory.slug),
                  ]
                : [CACHE_TAGS.products, CACHE_TAGS.categories],
              staleWhileRevalidateMs: CONTENT_TTL_MS * 2,
            }
          ),
      fetchMongoProductFacets(
        matchedCategory?.id ?? 'all',
        matchedCategoryIds,
        activeLocale
      ),
      fetchMongoModel3dIds(),
    ]);

    const rolledCounts = buildRolledUpCategoryCounts(
      productCategories,
      mongoFacets.byCategoryId
    );
    const pagedItems = productsRaw.items.map((item) =>
      adaptProductToCard(
        item,
        categoriesById,
        currency,
        params.q,
        model3dIds.has(item.id)
      )
    );
    const total = productsRaw.total;
    const totalPages = total === 0 ? 0 : Math.ceil(total / clamped.limit);
    const safePage = totalPages === 0 ? 1 : Math.min(clamped.page, totalPages);

    const availabilityLabels: Record<string, string> = isEn
      ? {
          in_stock: 'In stock',
          out_of_stock: 'Out of stock',
          contact_for_price: 'Request quote',
        }
      : {
          in_stock: 'Còn hàng',
          out_of_stock: 'Tạm hết hàng',
          contact_for_price: 'Liên hệ báo giá',
        };

    const attributeFacetGroups = mongoFacets.attributeFacets.map((group) => ({
      key: `attr:${group.key}`,
      label: group.label,
      kind: 'attribute' as const,
      options: group.options,
    }));

    return {
      source,
      data: {
        items: pagedItems,
        total,
        page: safePage,
        limit: clamped.limit,
        totalPages,
        appliedSort,
        priceRange: mongoFacets.priceRange
          ? {
              min: mongoFacets.priceRange.min,
              max: mongoFacets.priceRange.max,
              currency,
            }
          : undefined,
        availableSorts: isEn
          ? [
              { value: 'featured', label: 'Featured' },
              { value: 'price_asc', label: 'Price: Low to High' },
              { value: 'price_desc', label: 'Price: High to Low' },
            ]
          : [
              { value: 'featured', label: 'Nổi bật' },
              { value: 'price_asc', label: 'Giá tăng dần' },
              { value: 'price_desc', label: 'Giá giảm dần' },
            ],
        facets: [
          {
            key: 'category',
            label: isEn ? 'Category' : 'Danh mục',
            kind: 'standard' as const,
            options: productCategories
              .map((cat) => ({
                value: cat.slug,
                label: cat.name,
                count: rolledCounts.get(cat.id) ?? 0,
              }))
              .filter((opt) => opt.count > 0)
              .slice(0, 20),
          },
          {
            key: 'availability',
            label: isEn ? 'Availability' : 'Tình trạng',
            kind: 'standard' as const,
            options: Object.entries(availabilityLabels)
              .map(([value, label]) => ({
                value,
                label,
                count: mongoFacets.byAvailability[value] ?? 0,
              }))
              .filter((opt) => opt.count > 0),
          },
          ...attributeFacetGroups,
        ],
      },
    };
  }

  const { raw: productsRaw } = await fetchRawProducts({
    locale: activeLocale,
    categoryId: matchedCategory?.id,
    page: 1,
    limit: 50,
  });

  const allRawWithCards = productsRaw.items.map((rawItem) => ({
    raw: rawItem,
    card: adaptProductToCard(rawItem, categoriesById, currency, params.q),
  }));
  const allCards = allRawWithCards.map((entry) => entry.card);

  const queryText = params.q?.trim() ?? '';

  let filtered = allRawWithCards
    .filter(({ raw: rawItem, card: item }) => {
      if (
        params.category &&
        !matchedCategory &&
        item.category.slug !== params.category
      ) {
        return false;
      }
      if (params.availability && item.availability !== params.availability) {
        return false;
      }
      if (hasMinPrice || hasMaxPrice) {
        const amount = item.price?.amount ?? 0;
        if (amount <= 0) return false;
        if (hasMinPrice && amount < (params.minPrice ?? 0)) return false;
        if (hasMaxPrice && amount > (params.maxPrice ?? Number.MAX_SAFE_INTEGER)) {
          return false;
        }
      }
      if (activeAttrs.length > 0) {
        const matchesAllAttrs = activeAttrs.every(({ key, value }) => {
          const targetKey = key.trim().toLowerCase();
          const targetVal = value.trim().toLowerCase();
          const inAttrs = rawItem.attributes.some(
            (a) =>
              a.k.trim().toLowerCase() === targetKey &&
              a.v.trim().toLowerCase() === targetVal
          );
          if (inAttrs) return true;
          const inOptions = rawItem.options.some(
            (o) =>
              (o.title.trim().toLowerCase() === targetKey ||
                o.code.trim().toLowerCase() === targetKey) &&
              o.values.some((ov) => ov.trim().toLowerCase() === targetVal)
          );
          if (inOptions) return true;
          return rawItem.variants.some((v) =>
            v.attributes.some(
              (va) =>
                va.k.trim().toLowerCase() === targetKey &&
                va.v.trim().toLowerCase() === targetVal
            )
          );
        });
        if (!matchesAllAttrs) return false;
      }
      if (queryText) {
        const attrText = rawItem.attributes
          .map((a) => `${a.g ?? ''} ${a.k} ${a.v}`)
          .join(' ');
        const optionText = rawItem.options
          .map((o) => `${o.title} ${o.code} ${o.values.join(' ')}`)
          .join(' ');
        const variantText = rawItem.variants
          .map(
            (v) =>
              `${v.sku} ${v.barcode} ${v.label} ${v.attributes
                .map((va) => `${va.k} ${va.v}`)
                .join(' ')}`
          )
          .join(' ');
        const haystack = [
          item.name,
          item.sku ?? '',
          item.barcode ?? '',
          item.slug,
          item.shortDescription ?? '',
          stripHtmlTags(rawItem.description ?? ''),
          item.category.name,
          item.highlightLabel ?? '',
          rawItem.tags.join(' '),
          rawItem.seo.keywords.join(' '),
          attrText,
          optionText,
          variantText,
        ].join(' ');
        if (!matchesSearchQuery(haystack, queryText)) {
          return false;
        }
      }
      return true;
    })
    .map((entry) => entry.card);

  if (appliedSort === 'price_asc') {
    filtered = [...filtered].sort(
      (a, b) =>
        (a.price?.amount ?? Number.MAX_SAFE_INTEGER) -
        (b.price?.amount ?? Number.MAX_SAFE_INTEGER)
    );
  } else if (appliedSort === 'price_desc') {
    filtered = [...filtered].sort(
      (a, b) => (b.price?.amount ?? -1) - (a.price?.amount ?? -1)
    );
  }

  const total = filtered.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / clamped.limit);
  const safePage = totalPages === 0 ? 1 : Math.min(clamped.page, totalPages);
  const start = (safePage - 1) * clamped.limit;
  const pagedItems = filtered.slice(start, start + clamped.limit);

  const countByCatSlug = new Map<string, number>();
  const countByAvail = new Map<string, number>();
  let minObservedPrice = Number.POSITIVE_INFINITY;
  let maxObservedPrice = 0;

  for (const card of allCards) {
    countByCatSlug.set(
      card.category.slug,
      (countByCatSlug.get(card.category.slug) ?? 0) + 1
    );
    if (card.availability) {
      countByAvail.set(
        card.availability,
        (countByAvail.get(card.availability) ?? 0) + 1
      );
    }
    const amt = card.price?.amount ?? 0;
    if (amt > 0) {
      if (amt < minObservedPrice) minObservedPrice = amt;
      if (amt > maxObservedPrice) maxObservedPrice = amt;
    }
  }

  // Build technical attribute facets for fixture / live mode
  const fixtureAttrMap = new Map<
    string,
    { label: string; values: Map<string, { label: string; productIds: Set<string> }> }
  >();
  const recordFixtureAttr = (pid: string, rawKey: string, rawVal: string) => {
    const k = rawKey.trim();
    const v = rawVal.trim();
    if (!k || !v || k.length > 60 || v.length > 80) return;
    const nk = k.toLowerCase();
    const nv = v.toLowerCase();
    let group = fixtureAttrMap.get(nk);
    if (!group) {
      group = { label: k, values: new Map() };
      fixtureAttrMap.set(nk, group);
    }
    let bucket = group.values.get(nv);
    if (!bucket) {
      bucket = { label: v, productIds: new Set() };
      group.values.set(nv, bucket);
    }
    bucket.productIds.add(pid);
  };

  for (const { raw: rawItem } of allRawWithCards) {
    for (const a of rawItem.attributes) {
      recordFixtureAttr(rawItem.id, a.k, a.v);
    }
    for (const o of rawItem.options) {
      for (const v of o.values) {
        recordFixtureAttr(rawItem.id, o.title, v);
      }
    }
  }

  const fixtureAttributeFacets = Array.from(fixtureAttrMap.values())
    .map((group) => {
      const options = Array.from(group.values.values())
        .map((entry) => ({
          value: entry.label,
          label: entry.label,
          count: entry.productIds.size,
        }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
        .slice(0, 10);
      const totalCoverage = options.reduce((sum, opt) => sum + opt.count, 0);
      return {
        key: `attr:${group.label}`,
        label: group.label,
        kind: 'attribute' as const,
        options,
        totalCoverage,
      };
    })
    .filter((group) => group.options.length >= 2)
    .sort((a, b) => b.totalCoverage - a.totalCoverage || a.label.localeCompare(b.label))
    .slice(0, 5)
    .map(({ key, label, kind, options }) => ({ key, label, kind, options }));

  const availabilityLabels: Record<string, string> = isEn
    ? {
        in_stock: 'In stock',
        out_of_stock: 'Out of stock',
        contact_for_price: 'Request quote',
      }
    : {
        in_stock: 'Còn hàng',
        out_of_stock: 'Tạm hết hàng',
        contact_for_price: 'Liên hệ báo giá',
      };

  return {
    source,
    data: {
      items: pagedItems,
      total,
      page: safePage,
      limit: clamped.limit,
      totalPages,
      appliedSort,
      priceRange:
        maxObservedPrice > 0 && Number.isFinite(minObservedPrice)
          ? {
              min: minObservedPrice,
              max: maxObservedPrice,
              currency,
            }
          : undefined,
      availableSorts: isEn
        ? [
            { value: 'featured', label: 'Featured' },
            { value: 'price_asc', label: 'Price: Low to High' },
            { value: 'price_desc', label: 'Price: High to Low' },
          ]
        : [
            { value: 'featured', label: 'Nổi bật' },
            { value: 'price_asc', label: 'Giá tăng dần' },
            { value: 'price_desc', label: 'Giá giảm dần' },
          ],
      facets: [
        {
          key: 'category',
          label: isEn ? 'Category' : 'Danh mục',
          kind: 'standard' as const,
          options: productCategories.map((cat) => ({
            value: cat.slug,
            label: cat.name,
            count: countByCatSlug.get(cat.slug) ?? 0,
          })),
        },
        {
          key: 'availability',
          label: isEn ? 'Availability' : 'Tình trạng',
          kind: 'standard' as const,
          options: Object.entries(availabilityLabels)
            .map(([value, label]) => ({
              value,
              label,
              count: countByAvail.get(value) ?? 0,
            }))
            .filter((opt) => opt.count > 0),
        },
        ...fixtureAttributeFacets,
      ],
    },
  };
}

export interface ArticleFacetsDTO {
  total: number;
  formats: Record<string, number>;
  categories: Array<{ name: string; count: number }>;
}

export interface ArticleListPageDTO {
  items: PublicContentSummaryDTO[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  facets: ArticleFacetsDTO;
}

export async function loadArticleFacets(
  locale?: 'vi' | 'en'
): Promise<LoaderResult<ArticleFacetsDTO>> {
  const mode = assertConfiguredOrFixture();
  const activeLocale = locale ?? getServerEnv().defaultLocale;

  if (mode === 'mongo') {
    const facets: ArticleFacetsFromMongo = await withServerTtlCache(
      `mongo:post-facets:${activeLocale}`,
      CONTENT_TTL_MS,
      () => loadArticleFacetsFromMongo(activeLocale),
      {
        tags: [CACHE_TAGS.content],
        staleWhileRevalidateMs: CONTENT_TTL_MS * 2,
      }
    );
    return { data: facets, source: 'mongo' };
  }

  const fallbackPosts = await fetchRawPosts({
    locale: activeLocale,
    page: 1,
    limit: 50,
    maxLimit: 50,
  });
  const summaries = fallbackPosts.raw.items.map(adaptPostToSummary);
  const formats: Record<string, number> = {};
  const catMap = new Map<string, number>();
  for (const item of summaries) {
    formats[item.format] = (formats[item.format] ?? 0) + 1;
    const cat = item.category?.trim() || 'Journal';
    catMap.set(cat, (catMap.get(cat) ?? 0) + 1);
  }
  const categories = Array.from(catMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return {
    data: {
      total: fallbackPosts.raw.total,
      formats,
      categories,
    },
    source: fallbackPosts.source,
  };
}

export async function loadArticlesPage(
  options?: {
    format?: ArticleFormat | 'all';
    category?: string;
    q?: string;
    sort?: ArticleMongoSort;
    page?: number;
    limit?: number;
    includeFacets?: boolean;
  },
  locale?: 'vi' | 'en'
): Promise<LoaderResult<ArticleListPageDTO>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const page = Math.max(1, Math.trunc(options?.page ?? 1));
  const limit = Math.min(24, Math.max(1, Math.trunc(options?.limit ?? 12)));
  const q = options?.q?.trim().slice(0, 500) || undefined;
  const format =
    options?.format && options.format !== 'all' ? options.format : undefined;
  const category =
    options?.category && options.category !== 'all'
      ? options.category.trim().slice(0, 120)
      : undefined;
  const sort: ArticleMongoSort =
    options?.sort === 'oldest' || options?.sort === 'title'
      ? options.sort
      : 'newest';

  const shouldIncludeFacets = options?.includeFacets !== false;
  const [postsRes, facetsRes] = await Promise.all([
    fetchRawPosts({
      locale: activeLocale,
      q,
      format,
      category,
      sort,
      page,
      limit,
      maxLimit: 24,
    }),
    shouldIncludeFacets
      ? loadArticleFacets(activeLocale)
      : Promise.resolve(null),
  ]);

  const items = postsRes.raw.items.map(adaptPostToSummary);
  const total = postsRes.raw.total;
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    data: {
      items,
      page,
      limit,
      total,
      totalPages,
      facets: facetsRes?.data ?? { total, formats: {}, categories: [] },
    },
    source: postsRes.source,
  };
}

export async function loadArticles(
  options?: { format?: ArticleFormat | 'all'; q?: string; limit?: number },
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicContentSummaryDTO[]>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const postsRes = await fetchRawPosts({
    locale: activeLocale,
    format: options?.format,
    q: options?.q,
    page: 1,
    limit: Math.min(24, Math.max(1, options?.limit ?? 12)),
    maxLimit: 24,
  });

  return {
    data: postsRes.raw.items.map(adaptPostToSummary),
    source: postsRes.source,
  };
}

export async function loadUniversalSearch(
  rawQuery: string,
  locale?: 'vi' | 'en'
): Promise<LoaderResult<UniversalSearchResult>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const isEn = activeLocale === 'en';
  const q = rawQuery.trim();
  const hasQuery = q.length > 0;

  const [
    bootstrapRes,
    showcaseRes,
    productsRes,
    articlesPageRes,
    articleFacetsRes,
    categoriesRes,
    rawPagesRes,
    rawBootstrapRes,
  ] = await Promise.all([
    loadBootstrap(activeLocale),
    loadCompanyShowcase(activeLocale),
    hasQuery
      ? loadProducts({ q, page: 1, limit: 12 }, activeLocale)
      : loadProducts({ page: 1, limit: 6 }, activeLocale),
    loadArticlesPage(
      { q: hasQuery ? q : undefined, page: 1, limit: hasQuery ? 12 : 4, includeFacets: false },
      activeLocale
    ),
    loadArticleFacets(activeLocale),
    loadCategories(activeLocale),
    fetchRawPages({ locale: activeLocale }).catch(() => ({
      raw: { items: [], total: 0 },
      source: 'fixture' as const,
    })),
    fetchRawBootstrap(activeLocale),
  ]);

  const bootstrap = bootstrapRes.data;
  const showcase = showcaseRes.data;
  const searchedArticles = articlesPageRes.data.items;

  // 1. Matched articles ranked by exact-accent priority (already filtered across full MongoDB)
  const matchedArticles = hasQuery
    ? [...searchedArticles].sort((a, b) => {
        const score = (item: PublicContentSummaryDTO) => {
          const fmtMeta = ARTICLE_FORMAT_META[item.format];
          const hay = [
            item.title,
            item.excerpt,
            item.category,
            item.tags.join(' '),
            fmtMeta?.vi ?? '',
            fmtMeta?.en ?? '',
            fmtMeta?.keywords ?? '',
          ].join(' ');
          return scoreVietnameseSearchMatch(hay, q);
        };
        return score(b) - score(a);
      })
    : searchedArticles.slice(0, 4);

  // 2. Matched product categories (also match broad keywords like "danh muc", "san pham")
  const matchedCategories = hasQuery
    ? categoriesRes.data
        .map((c) => {
          const hay = [
            c.name,
            c.slug,
            c.description ?? '',
            'danh muc san pham nhom hang catalog category products',
          ].join(' ');
          return { item: c, score: scoreVietnameseSearchMatch(hay, q) };
        })
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((entry) => entry.item)
    : categoriesRes.data.slice(0, 8);

  // 3. Full-collection article categories & article formats (no 50-record cap)
  const formatCounts = new Map<ArticleFormat, number>();
  for (const [fmtKey, count] of Object.entries(articleFacetsRes.data.formats)) {
    formatCounts.set(fmtKey as ArticleFormat, count);
  }
  const articleCatCounts = new Map<string, number>();
  for (const cat of articleFacetsRes.data.categories) {
    if (cat.name.trim()) {
      articleCatCounts.set(cat.name.trim(), cat.count);
    }
  }

  // Also include post categories declared in bootstrap (even if not yet in latest 50 posts)
  for (const cat of rawBootstrapRes.raw.categories) {
    if (cat.type === 'post' && cat.name.trim()) {
      if (!articleCatCounts.has(cat.name.trim())) {
        articleCatCounts.set(cat.name.trim(), 0);
      }
    }
  }

  const allArticleCategories: Array<{
    item: SearchArticleCategoryDTO;
    searchable: string;
  }> = [];

  // Add distinct article categories first
  for (const [catName, count] of Array.from(articleCatCounts.entries()).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
  )) {
    allArticleCategories.push({
      item: {
        id: `art-cat:${catName}`,
        kind: 'category',
        label: catName,
        href: `/articles?category=${encodeURIComponent(catName)}`,
        count,
      },
      searchable: `${catName} chuyen muc tin tuc bai viet loai tin news journal articles category topic`,
    });
  }

  // Add article formats
  const formatOrder: ArticleFormat[] = [
    'standard',
    'guide',
    'gallery',
    'video',
    'audio',
    'quote',
    'link',
  ];
  for (const fmt of formatOrder) {
    const count = formatCounts.get(fmt) ?? 0;
    const meta = ARTICLE_FORMAT_META[fmt];
    // For empty query (quick browse), only show formats that have articles
    if (!hasQuery && count === 0) continue;
    allArticleCategories.push({
      item: {
        id: `art-fmt:${fmt}`,
        kind: 'format',
        label: isEn ? meta.en : meta.vi,
        href: `/articles?format=${fmt}`,
        count,
        format: fmt,
      },
      searchable: `${meta.vi} ${meta.en} ${meta.keywords} loai tin dinh dang bai viet tin tuc`,
    });
  }

  const matchedArticleCategories = hasQuery
    ? allArticleCategories
        .filter((entry) => matchesSearchQuery(entry.searchable, q))
        .map((entry) => entry.item)
    : allArticleCategories.slice(0, 8).map((entry) => entry.item);

  // 4. Pages: Contact, About, core storefront hubs, and dynamic CMS static pages
  const builtInPages: Array<{
    item: SearchQuickPageDTO;
    searchable: string;
    showInQuickAccess?: boolean;
  }> = [
    {
      item: {
        id: 'page:contact',
        kind: 'contact',
        title: isEn ? 'Contact & Showroom' : 'Liên hệ & Showroom',
        subtitle: isEn
          ? `${bootstrap.contact.address} · ${bootstrap.contact.hours}`
          : `${bootstrap.contact.address} · ${bootstrap.contact.hours}`,
        href: '/contact',
        badge: isEn ? 'Contact' : 'Liên hệ',
        meta: {
          phone: bootstrap.contact.phone,
          email: bootstrap.contact.email,
          address: bootstrap.contact.address,
          hours: bootstrap.contact.hours,
        },
      },
      searchable: [
        'lien he contact showroom dia chi address hotline so dien thoai phone email gio mo cua hours tu van bao gia ho tro support cua hang chi nhanh ban do google maps',
        bootstrap.brand.name,
        bootstrap.contact.phone,
        bootstrap.contact.email,
        bootstrap.contact.address,
        bootstrap.contact.hours,
        ...bootstrap.contact.locations.map(
          (loc) => `${loc.label} ${loc.address} ${loc.phone ?? ''}`
        ),
      ].join(' '),
      showInQuickAccess: true,
    },
    {
      item: {
        id: 'page:about',
        kind: 'about',
        title: isEn
          ? `About ${bootstrap.brand.name}`
          : `Giới thiệu ${bootstrap.brand.name}`,
        subtitle:
          showcase?.slogan ||
          bootstrap.brand.tagline ||
          bootstrap.brand.description,
        href: '/about',
        badge: isEn ? 'About' : 'Giới thiệu',
      },
      searchable: [
        'gioi thieu about ve chung toi cong ty thuong hieu ho so doanh nghiep lich su showroom su menh tam nhin company profile brand story',
        bootstrap.brand.name,
        bootstrap.brand.legalName ?? '',
        bootstrap.brand.tagline,
        bootstrap.brand.description,
        showcase?.slogan ?? '',
      ].join(' '),
      showInQuickAccess: true,
    },
    {
      item: {
        id: 'page:products',
        kind: 'utility',
        title: isEn ? 'All Products Catalog' : 'Danh mục sản phẩm',
        subtitle: isEn
          ? 'Browse all products, filter by category, availability, and price.'
          : 'Xem toàn bộ sản phẩm, lọc theo danh mục, tình trạng kho và mức giá.',
        href: '/products',
        badge: isEn ? 'Catalog' : 'Sản phẩm',
      },
      searchable:
        'san pham cua hang danh muc bang gia mua sam catalog products shop store',
      showInQuickAccess: true,
    },
    {
      item: {
        id: 'page:articles',
        kind: 'utility',
        title: isEn ? 'Journal & News' : 'Tin tức & Bài viết',
        subtitle: isEn
          ? 'Browse essays, guides, photo galleries, videos, and studio briefings.'
          : 'Khám phá bài phân tích, hướng dẫn, bộ sưu tập ảnh, video và các loại tin tức.',
        href: '/articles',
        badge: isEn ? 'Journal' : 'Tin tức',
      },
      searchable:
        'tin tuc bai viet tap chi loai tin chuyen muc blog news journal articles guides',
      showInQuickAccess: true,
    },
    {
      item: {
        id: 'page:orders',
        kind: 'utility',
        title: isEn ? 'Order Lookup & Tracking' : 'Tra cứu đơn hàng',
        subtitle: isEn
          ? 'Check live fulfillment and shipping status by order code and phone.'
          : 'Kiểm tra trạng thái xử lý và giao nhận theo mã đơn hàng & số điện thoại.',
        href: '/orders/lookup',
        badge: isEn ? 'Orders' : 'Đơn hàng',
      },
      searchable:
        'tra cuu don hang kiem tra don van chuyen giao hang order lookup tracking status shipping',
      showInQuickAccess: true,
    },
    {
      item: {
        id: 'page:scan',
        kind: 'utility',
        title: isEn ? 'QR Code Lookup' : 'Quét mã QR sản phẩm',
        subtitle: isEn
          ? 'Scan product SKU labels, warranty QR codes, or promo vouchers.'
          : 'Quét mã QR trên sản phẩm, tem bảo hành hoặc áp dụng mã ưu đãi.',
        href: '/scan',
        badge: 'QR',
      },
      searchable:
        'quet ma qr barcode sku bao hanh voucher ma uu dai scan qr lookup',
      showInQuickAccess: false,
    },
    {
      item: {
        id: 'page:cart',
        kind: 'utility',
        title: isEn ? 'Shopping Cart' : 'Giỏ hàng của bạn',
        subtitle: isEn
          ? 'Review selected items, promo codes, and proceed to checkout.'
          : 'Xem các sản phẩm đã chọn, nhập mã ưu đãi và thanh toán.',
        href: '/cart',
        badge: isEn ? 'Cart' : 'Giỏ hàng',
      },
      searchable: 'gio hang thanh toan checkout cart mua hang',
      showInQuickAccess: false,
    },
    {
      item: {
        id: 'page:account',
        kind: 'utility',
        title: isEn ? 'Customer Account' : 'Tài khoản khách hàng',
        subtitle: isEn
          ? 'Manage saved shipping address, order history, and wishlist.'
          : 'Quản lý địa chỉ giao hàng, lịch sử đơn hàng và sản phẩm yêu thích.',
        href: '/account',
        badge: isEn ? 'Account' : 'Tài khoản',
      },
      searchable:
        'tai khoan dang nhap google ho so yeu thich account login profile wishlist',
      showInQuickAccess: false,
    },
  ];

  // Dynamic CMS static pages (warranty, shipping policy, terms, FAQ, etc.)
  const cmsStaticPages: Array<{
    item: SearchQuickPageDTO;
    searchable: string;
    showInQuickAccess?: boolean;
  }> = [];

  for (const pg of rawPagesRes.raw.items) {
    if (!pg.slug || pg.slug === 'gioi-thieu') continue;
    const excerptText =
      pg.seo?.description?.trim() || stripHtmlTags(pg.body ?? '').slice(0, 140);
    cmsStaticPages.push({
      item: {
        id: `cms-page:${pg.id || pg.slug}`,
        kind: 'page',
        title: pg.title,
        subtitle:
          excerptText ||
          (isEn ? 'Official information page' : 'Trang thông tin chính thức'),
        href: `/content/${pg.slug}`,
        badge: isEn ? 'Page' : 'Trang thông tin',
      },
      searchable: [
        pg.title,
        pg.slug,
        pg.seo?.title ?? '',
        pg.seo?.description ?? '',
        stripHtmlTags(pg.body ?? '').slice(0, 800),
        'chinh sach trang thong tin bao hanh doi tra van chuyen dieu khoan policy page',
      ].join(' '),
      showInQuickAccess: false,
    });
  }

  const allPages = [...builtInPages, ...cmsStaticPages];
  const matchedPages = hasQuery
    ? allPages
        .filter((entry) => matchesSearchQuery(entry.searchable, q))
        .map((entry) => entry.item)
    : allPages
        .filter((entry) => entry.showInQuickAccess)
        .map((entry) => entry.item);

  return {
    source: productsRes.source,
    data: {
      query: q,
      products: hasQuery ? productsRes.data.items : [],
      articles: matchedArticles,
      categories: matchedCategories,
      articleCategories: matchedArticleCategories,
      pages: matchedPages,
    },
  };
}

export async function loadProductBySlug(
  slug: string,
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicProductDetailDTO | null>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const { raw: bootstrap, source } = await fetchRawBootstrap(activeLocale);
  const categoriesById = mapCategoriesById(bootstrap.categories);
  const currency = bootstrap.currency.baseCurrency || 'VND';

  if (source === 'mongo') {
    const { product, related, model3d } = await withServerTtlCache(
      `mongo:product:${activeLocale}:${slug}`,
      CONTENT_TTL_MS,
      () => loadProductBySlugFromMongo(slug, activeLocale),
      {
        tags: [CACHE_TAGS.products, CACHE_TAGS.product(slug)],
        staleWhileRevalidateMs: CONTENT_TTL_MS * 2,
      }
    );
    if (!product) return { data: null, source };
    return {
      source,
      data: adaptProductToDetail(
        product,
        related,
        categoriesById,
        currency,
        activeLocale,
        model3d
      ),
    };
  }

  const { raw: productsRaw } = await fetchRawProducts({
    locale: activeLocale,
    page: 1,
    limit: 50,
  });

  const found: PublicProduct | undefined = productsRaw.items.find(
    (p) => p.slug === slug
  );
  if (!found) {
    return { data: null, source };
  }

  const rawModel3d = (found as unknown as { model3d?: unknown }).model3d;
  const normalizedModel3d = serializePublicProductModel3D(
    rawModel3d,
    found.thumbnail ?? undefined,
    getServerEnv().adminApiUrl
  );

  return {
    source,
    data: adaptProductToDetail(
      found,
      productsRaw.items,
      categoriesById,
      currency,
      activeLocale,
      normalizedModel3d
    ),
  };
}

export async function loadCategories(
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicCategoryDTO[]>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const mode = assertConfiguredOrFixture();
  const [
    { raw: bootstrap, source },
    { raw: productsRaw },
    mongoFacets,
    categoryThumbnails,
  ] = await Promise.all([
    fetchRawBootstrap(activeLocale),
    fetchRawProducts({ locale: activeLocale, page: 1, limit: 50 }),
    mode === 'mongo' ? fetchMongoProductFacets() : Promise.resolve(null),
    mode === 'mongo'
      ? fetchMongoCategoryThumbnails(activeLocale)
      : Promise.resolve(undefined),
  ]);

  const rolledCounts = mongoFacets
    ? buildRolledUpCategoryCounts(bootstrap.categories, mongoFacets.byCategoryId)
    : undefined;

  return {
    source,
    data: adaptCategoriesFromBootstrap(
      bootstrap.categories,
      productsRaw.items,
      activeLocale,
      rolledCounts,
      categoryThumbnails
    ),
  };
}

export async function loadCategoryBySlug(
  slug: string,
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicCategoryDTO | null>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const isEn = activeLocale === 'en';
  const mode = assertConfiguredOrFixture();
  const [{ raw: bootstrap, source }, mongoFacets, categoryThumbnails] =
    await Promise.all([
      fetchRawBootstrap(activeLocale),
      mode === 'mongo' ? fetchMongoProductFacets() : Promise.resolve(null),
      mode === 'mongo'
        ? fetchMongoCategoryThumbnails(activeLocale)
        : Promise.resolve(undefined),
    ]);

  const productCategories = bootstrap.categories.filter(
    (c) => c.type === 'product'
  );
  const found =
    productCategories.find((c) => c.slug === slug || c.id === slug) ?? null;

  if (!found) {
    return { data: null, source };
  }

  const rolledCounts = mongoFacets
    ? buildRolledUpCategoryCounts(productCategories, mongoFacets.byCategoryId)
    : undefined;
  const thumbUrl =
    categoryThumbnails?.[found.id] || categoryThumbnails?.[found.slug];

  return {
    source,
    data: {
      id: found.id,
      slug: found.slug,
      name: found.name,
      description: isEn
        ? `Explore curated products in ${found.name}.`
        : `Khám phá các sản phẩm nổi bật thuộc nhóm ${found.name.toLowerCase()}.`,
      productCount: rolledCounts?.get(found.id),
      featured: !found.parentId,
      ...(thumbUrl
        ? {
            image: {
              url: thumbUrl,
              alt: found.name,
              placeholderKind: 'workspace',
              accentTone: 'slate',
            },
          }
        : {}),
    },
  };
}

function extractRawCompanyFields(raw: PublicBootstrapResponse | null): {
  brandName?: string;
  companyName?: string;
  taxCode?: string;
  email?: string;
  hotline?: string;
  phone?: string;
  address?: string;
  website?: string;
  addresses?: CompanyAddressInput[];
} {
  if (!raw || typeof raw !== 'object') return {};
  const record = raw as unknown as Record<string, unknown>;
  const company =
    record.company && typeof record.company === 'object'
      ? (record.company as Record<string, unknown>)
      : record.site && typeof record.site === 'object'
        ? (record.site as Record<string, unknown>)
        : null;
  if (!company) return {};

  const str = (v: unknown): string | undefined =>
    typeof v === 'string' && v.trim() ? v.trim() : undefined;

  const addresses = Array.isArray(company.addresses)
    ? company.addresses
        .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
        .map((entry) => ({
          fullAddress: str(entry.fullAddress),
          address: str(entry.address),
          isDefault: Boolean(entry.isDefault),
          isActive: entry.isActive === undefined ? true : Boolean(entry.isActive),
        }))
    : undefined;

  return {
    brandName: str(company.brandName) ?? str(company.shortName),
    companyName: str(company.companyName) ?? str(company.legalName) ?? str(company.name),
    taxCode: str(company.taxCode) ?? str(company.mst),
    email: str(company.email),
    hotline: str(company.hotline),
    phone: str(company.phone),
    address: str(company.address),
    website: str(company.website),
    addresses,
  };
}

export const loadCompanyTokenSource = cache(
  async (locale?: 'vi' | 'en'): Promise<CompanyTokenSource> => {
    const activeLocale = locale ?? getServerEnv().defaultLocale;
    const [bootRes, showcaseRes, rawBootRes] = await Promise.all([
      loadBootstrap(activeLocale).catch(() => null),
      loadCompanyShowcase(activeLocale).catch(() => null),
      fetchRawBootstrap(activeLocale).catch(() => null),
    ]);

    const rawCompany = extractRawCompanyFields(rawBootRes?.raw ?? null);
    const boot = bootRes?.data;
    const showcase = showcaseRes?.data;

    const locationAddresses: CompanyAddressInput[] = (boot?.contact.locations ?? []).map(
      (loc) => ({
        fullAddress: loc.address,
        address: loc.address,
        isDefault: loc.isDefault,
        isActive: true,
      })
    );

    const addresses =
      rawCompany.addresses && rawCompany.addresses.length > 0
        ? rawCompany.addresses
        : locationAddresses;

    return {
      brandName: rawCompany.brandName || boot?.brand.name || '',
      companyName:
        rawCompany.companyName || boot?.brand.legalName || boot?.brand.name || '',
      legalName: boot?.brand.legalName || rawCompany.companyName || '',
      taxCode: rawCompany.taxCode ?? showcase?.taxCode ?? '',
      email: rawCompany.email || boot?.contact.email || '',
      hotline: rawCompany.hotline || '',
      phone: rawCompany.phone || boot?.contact.phone || '',
      address: rawCompany.address || boot?.contact.address || '',
      addresses,
      website: rawCompany.website || showcase?.website || '',
    };
  }
);

function applyCompanyTokensToContentPage(
  page: PublicContentPageDTO,
  company: CompanyTokenSource
): PublicContentPageDTO {
  const resolveText = (val: string | undefined) =>
    val ? resolveCompanyTokens(val, company, { escapeHtml: false }) : '';
  const resolveHtml = (val: string | undefined) =>
    val
      ? resolveCompanyTokens(sanitizeRichHtml(val), company, {
          escapeHtml: true,
        })
      : '';

  const resolvedTitle = resolveText(page.title);
  const resolvedExcerpt = resolveText(page.excerpt);
  const resolvedSeoTitle = resolveText(page.seo?.title || resolvedTitle);
  const resolvedSeoDesc = resolveText(page.seo?.description || resolvedExcerpt);

  return {
    ...page,
    title: resolvedTitle,
    excerpt: resolvedExcerpt,
    bodyHtml: page.bodyHtml ? resolveHtml(page.bodyHtml) : page.bodyHtml,
    blocks: (page.blocks ?? []).map((block) => {
      if (
        block &&
        typeof block === 'object' &&
        'type' in block &&
        (block as { type?: unknown }).type === 'rich_text' &&
        'html' in block &&
        typeof (block as { html?: unknown }).html === 'string'
      ) {
        const richBlock = block as Record<string, unknown> & { html: string };
        return { ...richBlock, html: resolveHtml(richBlock.html) };
      }
      return block;
    }),
    seo: {
      title: resolvedSeoTitle || resolvedTitle,
      description: resolvedSeoDesc || resolvedExcerpt,
    },
  };
}

export async function loadStaticPages(
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicContentPageDTO[]>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const [pagesRes, companyTokens] = await Promise.all([
    fetchRawPages({ locale: activeLocale }),
    loadCompanyTokenSource(activeLocale),
  ]);
  return {
    data: pagesRes.raw.items
      .map(adaptStaticPageToContentPage)
      .map((page) => applyCompanyTokensToContentPage(page, companyTokens)),
    source: pagesRes.source,
  };
}

export async function loadContentBySlug(
  slug: string,
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicContentPageDTO | null>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const slugAliases = new Set(
    expandStaticSlugAliases(slug).map((s) => s.toLowerCase())
  );

  const [postsRes, pagesRes, companyTokens] = await Promise.all([
    fetchRawPosts({ locale: activeLocale, slug }),
    fetchRawPages({ locale: activeLocale, slug }),
    loadCompanyTokenSource(activeLocale),
  ]);

  const post = postsRes.raw.items.find((p) =>
    slugAliases.has(p.slug.toLowerCase())
  );
  if (post) {
    const adapted = applyCompanyTokensToContentPage(
      adaptPostToContentPage(post),
      companyTokens
    );
    const rawModel3d = (post as { model3d?: unknown }).model3d;
    const model3d = rawModel3d
      ? serializePublicProductModel3D(rawModel3d, adapted.cover?.url)
      : postsRes.source === 'mongo'
        ? await loadContentModel3dFromMongo('post', post.id, adapted.cover?.url)
        : undefined;
    return {
      data: model3d ? { ...adapted, model3d } : adapted,
      source: postsRes.source,
    };
  }

  const page =
    pagesRes.raw.items.find((p) => slugAliases.has(p.slug.toLowerCase())) ??
    (pagesRes.raw.items.length === 1 ? pagesRes.raw.items[0] : undefined);
  if (page) {
    const adapted = applyCompanyTokensToContentPage(
      adaptStaticPageToContentPage(page),
      companyTokens
    );
    const rawModel3d = (page as { model3d?: unknown }).model3d;
    const model3d = rawModel3d
      ? serializePublicProductModel3D(rawModel3d, adapted.cover?.url)
      : pagesRes.source === 'mongo'
        ? await loadContentModel3dFromMongo('page', page.id, adapted.cover?.url)
        : undefined;
    return {
      data: model3d ? { ...adapted, model3d } : adapted,
      source: pagesRes.source,
    };
  }

  return { data: null, source: postsRes.source };
}

export async function lookupPublicRedirect(
  path: string
): Promise<LoaderResult<PublicRedirectLookupResponse>> {
  const mode = assertConfiguredOrFixture();
  if (mode === 'mongo') {
    const data = await lookupRedirectInMongo(path);
    return { source: 'mongo', data };
  }
  if (mode === 'fixture') {
    const list = getFixtureRedirectsV1();
    const found = list.items.find((r) => r.fromPath === path) ?? null;
    return {
      source: 'fixture',
      data: { matched: Boolean(found), path, redirect: found },
    };
  }

  const data = await runContractCall(
    buildPublicCacheOptions(CACHE_TTL_SECONDS.navigation, [
      CACHE_TAGS.navigation,
    ]),
    (client) => client.lookupRedirect(path)
  );
  return { data, source: 'live' };
}

export async function listPublicRedirects(): Promise<
  LoaderResult<PublicRedirectListResponse>
> {
  const mode = assertConfiguredOrFixture();
  if (mode === 'mongo') {
    const data = await listRedirectsFromMongo();
    return { source: 'mongo', data };
  }
  if (mode === 'fixture') {
    return { source: 'fixture', data: getFixtureRedirectsV1() };
  }

  const data = await runContractCall(
    buildPublicCacheOptions(CACHE_TTL_SECONDS.navigation, [
      CACHE_TAGS.navigation,
    ]),
    (client) => client.listRedirects()
  );
  return { data, source: 'live' };
}

export async function submitPublicInquiry(
  input: PublicCreateInquiryInput,
  requestId: string
): Promise<LoaderResult<PublicCreateInquiryResponse>> {
  const mode = assertConfiguredOrFixture();

  if (mode === 'mongo') {
    const data = await submitInquiryToMongo(input, requestId);
    return { source: 'mongo', data };
  }

  if (mode === 'fixture') {
    return {
      source: 'fixture',
      data: {
        ok: true,
        ticketCode: `TM-${requestId.slice(0, 6).toUpperCase()}`,
        status: 'new',
        createdAt: new Date().toISOString(),
      },
    };
  }

  const data = await runContractCall(
    buildPublicCacheOptions(0, []),
    (client) => client.submitInquiry(input),
    requestId
  );
  return { data, source: 'live' };
}

function computeFixtureOrderPreview(
  items: CreatePublicOrderInput['items'],
  promoCode?: string
): OrderPreviewResult {
  const fixtureCatalog = getFixtureProductsV1('vi').items;
  const resolvedItems: OrderPreviewResult['items'] = [];

  for (const line of items) {
    const product = fixtureCatalog.find((p) => p.id === line.productId);
    if (!product) {
      throw new Error(`PRODUCT_NOT_FOUND:${line.productId}`);
    }
    const quantity = Math.max(1, Math.min(99, Math.floor(line.quantity)));
    const matchedVariant = line.sku
      ? product.variants.find((v) => v.sku === line.sku)
      : undefined;
    const unitPrice = matchedVariant?.price ?? product.price;
    if (unitPrice <= 0) {
      throw new Error(`PRODUCT_QUOTE_ONLY:${line.productId}`);
    }
    resolvedItems.push({
      productId: product.id,
      name: product.name,
      productName: product.name,
      sku: matchedVariant?.sku ?? product.sku,
      variantLabel: matchedVariant?.label ?? line.variantLabel ?? '',
      quantity,
      unitPrice,
      lineTotal: unitPrice * quantity,
      stockStatus: 'in_stock',
    });
  }

  if (resolvedItems.length === 0) {
    throw new Error('EMPTY_ORDER_ITEMS');
  }

  const subtotal = resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const appliedPromo = '';
  const discountAmount = 0;
  const shippingFee = 0;
  const total = Math.max(0, subtotal - discountAmount + shippingFee);
  const itemCount = resolvedItems.reduce((sum, item) => sum + item.quantity, 0);

  return {
    subtotal,
    discountAmount,
    shippingFee,
    total,
    currency: 'VND',
    appliedPromo,
    promoSource: 'none',
    itemCount,
    hasStockIssue: false,
    items: resolvedItems,
  };
}

export async function previewPublicOrder(
  items: CreatePublicOrderInput['items'],
  promoCode: string | undefined,
  requestId: string
): Promise<LoaderResult<OrderPreviewResult>> {
  const mode = assertConfiguredOrFixture();

  if (mode === 'mongo') {
    const data = await previewPublicOrderInMongo(items, promoCode, requestId);
    return { source: 'mongo', data };
  }

  if (mode === 'fixture') {
    return {
      source: 'fixture',
      data: computeFixtureOrderPreview(items, promoCode),
    };
  }

  throw new TmApiError(
    'UNCONFIGURED',
    'Order pricing preview requires a TM-Admin database connection (MONGODB_URI).',
    503,
    'unconfigured'
  );
}

export async function createPublicOrder(
  input: CreatePublicOrderInput,
  requestId: string
): Promise<LoaderResult<CreatedPublicOrder>> {
  const mode = assertConfiguredOrFixture();

  if (mode === 'mongo') {
    const data = await createPublicOrderInMongo(input, requestId);
    return { source: 'mongo', data };
  }

  if (mode !== 'fixture') {
    throw new TmApiError(
      'UNCONFIGURED',
      'Order creation requires a TM-Admin database connection (MONGODB_URI).',
      503,
      'unconfigured'
    );
  }

  // Authoritative fixture calculation ONLY in explicit non-production fixture mode
  const preview = computeFixtureOrderPreview(input.items, input.promoCode);
  const now = new Date();
  const orderCode = `TM-${now.getUTCFullYear().toString().slice(-2)}${String(
    now.getUTCMonth() + 1
  ).padStart(2, '0')}-${requestId.slice(0, 6).toUpperCase()}`;

  return {
    source: 'fixture',
    data: {
      id: `ord_${orderCode}`,
      orderCode,
      status: 'pending',
      paymentStatus: 'unpaid',
      paymentMethod: input.paymentMethod,
      customerName: input.customerName.trim().slice(0, 120),
      customerEmail: input.customerEmail.trim().slice(0, 160),
      customerPhone: input.customerPhone.trim().slice(0, 30),
      shippingAddress: input.shippingAddress.trim().slice(0, 240),
      shippingCity: input.shippingCity.trim().slice(0, 80),
      note: (input.note ?? '').trim().slice(0, 500),
      promoCode: preview.appliedPromo,
      subtotal: preview.subtotal,
      shippingFee: preview.shippingFee,
      discountAmount: preview.discountAmount,
      total: preview.total,
      currency: preview.currency,
      itemCount: preview.itemCount,
      createdAtIso: now.toISOString(),
      items: preview.items.map((it) => ({
        productId: it.productId,
        name: it.name,
        sku: it.sku,
        variantLabel: it.variantLabel,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
      })),
    },
  };
}

export async function loadSitemapEntries(): Promise<
  LoaderResult<PublicSitemapEntryDTO[]>
> {
  const env = getServerEnv();
  if (env.dataSourceMode === 'unconfigured') {
    return {
      source: 'unconfigured',
      data: [{ path: '/', changeFrequency: 'daily', priority: 1.0 }],
    };
  }

  if (env.dataSourceMode === 'mongo') {
    const [{ raw: bootstrap, source }, sitemapRecords] = await Promise.all([
      fetchRawBootstrap(env.defaultLocale),
      loadAllSitemapRecordsFromMongo(env.defaultLocale),
    ]);

    const entries: PublicSitemapEntryDTO[] = [
      { path: '/', changeFrequency: 'daily', priority: 1.0 },
      { path: '/products', changeFrequency: 'daily', priority: 0.9 },
      { path: '/articles', changeFrequency: 'weekly', priority: 0.85 },
      { path: '/about', changeFrequency: 'monthly', priority: 0.7 },
      { path: '/contact', changeFrequency: 'monthly', priority: 0.6 },
      ...bootstrap.categories
        .filter((c) => c.type === 'product')
        .map((c) => ({
          path: `/categories/${c.slug}`,
          changeFrequency: 'weekly' as const,
          priority: 0.8,
        })),
      ...sitemapRecords.products.map((p) => ({
        path: `/products/${p.slug}`,
        ...(p.updatedAt ? { lastModified: p.updatedAt } : {}),
        changeFrequency: 'weekly' as const,
        priority: 0.85,
      })),
      ...sitemapRecords.posts.map((post) => ({
        path: `/content/${post.slug}`,
        ...(post.updatedAt ? { lastModified: post.updatedAt } : {}),
        changeFrequency: 'monthly' as const,
        priority: 0.75,
      })),
      ...sitemapRecords.pages.map((pg) => ({
        path: `/content/${pg.slug}`,
        ...(pg.updatedAt ? { lastModified: pg.updatedAt } : {}),
        changeFrequency: 'monthly' as const,
        priority: 0.65,
      })),
    ];

    return { data: entries, source };
  }

  const [{ raw: bootstrap, source }, productsRes, postsRes, pagesRes] =
    await Promise.all([
      fetchRawBootstrap(),
      fetchRawProducts({ page: 1, limit: 50 }),
      fetchRawPosts({ page: 1, limit: 50 }),
      fetchRawPages({}),
    ]);

  const entries: PublicSitemapEntryDTO[] = [
    { path: '/', changeFrequency: 'daily', priority: 1.0 },
    { path: '/products', changeFrequency: 'daily', priority: 0.9 },
    { path: '/articles', changeFrequency: 'weekly', priority: 0.85 },
    { path: '/about', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/contact', changeFrequency: 'monthly', priority: 0.6 },
    ...bootstrap.categories
      .filter((c) => c.type === 'product')
      .map((c) => ({
        path: `/categories/${c.slug}`,
        changeFrequency: 'weekly' as const,
        priority: 0.8,
      })),
    ...productsRes.raw.items.map((p) => ({
      path: `/products/${p.slug}`,
      changeFrequency: 'weekly' as const,
      priority: 0.85,
    })),
    ...postsRes.raw.items.map((post) => ({
      path: `/content/${post.slug}`,
      lastModified: String(post.updatedAt),
      changeFrequency: 'monthly' as const,
      priority: 0.75,
    })),
    ...pagesRes.raw.items
      .filter((pg) => pg.showInSitemap !== false)
      .map((pg) => ({
        path: `/content/${pg.slug}`,
        lastModified: String(pg.updatedAt),
        changeFrequency: 'monthly' as const,
        priority: 0.65,
      })),
  ];

  return { data: entries, source };
}
