import 'server-only';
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
import { clampPagination, removeVietnameseAccents } from '@tuanmjnh/tm-core';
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
} from '@/lib/api/schemas';
import {
  CACHE_TAGS,
  CACHE_TTL_SECONDS,
  buildPublicCacheOptions,
} from '@/lib/cache/policy';
import { getServerEnv, type DataSourceMode } from '@/lib/config/env';

export interface LoaderResult<T> {
  data: T;
  source: DataSourceMode;
}

export interface ProductQueryParams {
  q?: string;
  category?: string;
  availability?: string;
  sort?: string;
  page?: number;
  limit?: number;
  locale?: 'vi' | 'en';
}

export interface UniversalSearchResult {
  query: string;
  products: PublicProductCardDTO[];
  articles: PublicContentSummaryDTO[];
  categories: PublicCategoryDTO[];
}

function assertConfiguredOrFixture(): DataSourceMode {
  const env = getServerEnv();
  if (env.dataSourceMode === 'unconfigured') {
    throw new TmApiError(
      'UNCONFIGURED',
      'TM-Site chưa được kết nối tới TM-Admin API (TM_ADMIN_API_URL).',
      503,
      'unconfigured'
    );
  }
  return env.dataSourceMode;
}

async function fetchRawBootstrap(
  locale?: 'vi' | 'en'
): Promise<{ raw: PublicBootstrapResponse; source: DataSourceMode }> {
  const mode = assertConfiguredOrFixture();
  const activeLocale = locale ?? getServerEnv().defaultLocale;

  if (mode === 'fixture') {
    return { raw: getFixtureBootstrapV1(activeLocale), source: 'fixture' };
  }

  const raw = await runContractCall(
    buildPublicCacheOptions(CACHE_TTL_SECONDS.bootstrap, [CACHE_TAGS.bootstrap]),
    (client) => client.getBootstrap({ locale: activeLocale })
  );
  return { raw, source: 'live' };
}

async function fetchRawBranding(
  locale?: 'vi' | 'en'
): Promise<PublicBrandingResponse | null> {
  const mode = assertConfiguredOrFixture();
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  if (mode === 'fixture') {
    return getFixtureBrandingV1(activeLocale);
  }
  try {
    return await runContractCall(
      buildPublicCacheOptions(CACHE_TTL_SECONDS.bootstrap, [CACHE_TAGS.bootstrap]),
      (client) => client.getBranding()
    );
  } catch {
    return null;
  }
}

async function fetchRawProducts(options: {
  locale?: 'vi' | 'en';
  categoryId?: string;
  page?: number;
  limit?: number;
}): Promise<{ raw: PublicProductsResponse; source: DataSourceMode }> {
  const mode = assertConfiguredOrFixture();
  const activeLocale = options.locale ?? getServerEnv().defaultLocale;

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
  page?: number;
  limit?: number;
}): Promise<{ raw: PublicPostsResponse; source: DataSourceMode }> {
  const mode = assertConfiguredOrFixture();
  const activeLocale = options.locale ?? getServerEnv().defaultLocale;

  if (mode === 'fixture') {
    const all = getFixturePostsV1(activeLocale);
    const filtered = options.slug
      ? all.items.filter((p) => p.slug === options.slug)
      : all.items;
    return {
      raw: { ...all, total: filtered.length, items: filtered },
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
        limit: options.limit ?? 20,
      })
  );
  return { raw, source: 'live' };
}

async function fetchRawPages(options: {
  locale?: 'vi' | 'en';
  slug?: string;
}): Promise<{ raw: PublicPagesResponse; source: DataSourceMode }> {
  const mode = assertConfiguredOrFixture();
  const activeLocale = options.locale ?? getServerEnv().defaultLocale;

  if (mode === 'fixture') {
    const all = getFixturePagesV1(activeLocale);
    const filtered = options.slug
      ? all.items.filter((p) => p.slug === options.slug)
      : all.items;
    return {
      raw: { ...all, total: filtered.length, items: filtered },
      source: 'fixture',
    };
  }

  const raw = await runContractCall(
    buildPublicCacheOptions(CACHE_TTL_SECONDS.content, [CACHE_TAGS.content]),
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

export async function loadBootstrap(
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicBootstrapDTO>> {
  const [{ raw, source }, branding] = await Promise.all([
    fetchRawBootstrap(locale),
    fetchRawBranding(locale),
  ]);
  return {
    data: adaptBootstrapResponse(raw, branding),
    source,
  };
}

export async function loadRawBootstrapContract(
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicBootstrapResponse>> {
  const { raw, source } = await fetchRawBootstrap(locale);
  return { data: raw, source };
}

export async function loadNavigation(
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicNavigationDTO>> {
  const { raw, source } = await fetchRawBootstrap(locale);
  return { data: adaptNavigationFromBootstrap(raw), source };
}

export async function loadHome(
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicHomeResponseDTO>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const isEn = activeLocale === 'en';
  const [{ raw: bootstrap, source }, branding, productsRes, postsRes] =
    await Promise.all([
      fetchRawBootstrap(activeLocale),
      fetchRawBranding(activeLocale),
      fetchRawProducts({ locale: activeLocale, page: 1, limit: 24 }),
      fetchRawPosts({ locale: activeLocale, page: 1, limit: 4 }),
    ]);

  const categoriesById = mapCategoriesById(bootstrap.categories);
  const currency = bootstrap.currency.baseCurrency || 'VND';
  const featuredCategories = adaptCategoriesFromBootstrap(
    bootstrap.categories,
    productsRes.raw.items,
    activeLocale
  );
  const featuredProducts = productsRes.raw.items
    .slice(0, 6)
    .map((p) => adaptProductToCard(p, categoriesById, currency));
  const editorialArticles = postsRes.raw.items
    .slice(0, 3)
    .map(adaptPostToSummary);

  const brandName =
    branding?.brand.name ||
    bootstrap.company?.brandName ||
    bootstrap.seo.siteShortName ||
    'TM Studio';

  const heroHeadline = isEn
    ? 'Architectural lighting & precision workspace hardware.'
    : 'Thiết bị kiến trúc tinh gọn cho không gian làm việc chính xác.';

  const heroSubheadline =
    branding?.brand.description ||
    bootstrap.company?.about ||
    (isEn
      ? 'CNC anodized luminaires, monitor risers, acoustic panels, and modular hardware crafted for focused studios.'
      : 'Chiếu sáng chuẩn CRI 97+, hệ bàn nhôm CNC, tiêu âm hình học và phần cứng chính xác cho không gian sáng tạo.');

  return {
    source,
    data: {
      hero: {
        eyebrow: `${brandName} · ${
          isEn ? 'Architectural Hardware Store' : 'Cửa hàng thiết bị kiến trúc'
        }`,
        headline: heroHeadline,
        subheadline: heroSubheadline,
        primaryAction: {
          label: isEn ? 'Shop collection' : 'Khám phá sản phẩm',
          href: '/products',
        },
        secondaryAction: {
          label: isEn ? 'Scan product QR' : 'Quét mã QR',
          href: '/scan',
        },
        visual: {
          url: '/images/hero-studio-lighting.jpg',
          alt: heroHeadline,
          placeholderKind: 'luminaires',
          accentTone: 'cobalt',
        },
        highlights: [
          {
            label: isEn ? 'Color Fidelity' : 'Chuẩn hoàn màu',
            value: 'Ra 97+ / R9 > 92',
          },
          {
            label: isEn ? 'Official Warranty' : 'Bảo hành chính hãng',
            value: isEn ? '24 Months' : '24 tháng theo SKU',
          },
          {
            label: isEn ? 'Free Shipping' : 'Miễn phí vận chuyển',
            value: isEn ? 'Orders ≥ 3M ₫' : 'Đơn từ 3.000.000 ₫',
          },
        ],
      },
      featuredCategories,
      featuredProducts,
      brandStory: {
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
      },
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

  const { raw: productsRaw } = await fetchRawProducts({
    locale: activeLocale,
    categoryId: matchedCategory?.id,
    page: 1,
    limit: 100,
  });

  const allCards = productsRaw.items.map((item) =>
    adaptProductToCard(item, categoriesById, currency)
  );

  const queryNorm = params.q
    ? removeVietnameseAccents(params.q).toLowerCase().trim()
    : '';

  let filtered = allCards.filter((item) => {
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
    if (queryNorm) {
      const haystack = removeVietnameseAccents(
        [
          item.name,
          item.sku ?? '',
          item.barcode ?? '',
          item.slug,
          item.shortDescription ?? '',
          item.category.name,
          item.highlightLabel ?? '',
        ].join(' ')
      ).toLowerCase();
      if (!haystack.includes(queryNorm)) {
        return false;
      }
    }
    return true;
  });

  const appliedSort = params.sort ?? 'featured';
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

  const clamped = clampPagination({
    page: params.page,
    limit: params.limit,
    defaultLimit: 9,
    maxLimit: 24,
  });

  const total = filtered.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / clamped.limit);
  const safePage = totalPages === 0 ? 1 : Math.min(clamped.page, totalPages);
  const start = (safePage - 1) * clamped.limit;
  const pagedItems = filtered.slice(start, start + clamped.limit);

  const countByCatSlug = new Map<string, number>();
  const countByAvail = new Map<string, number>();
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
  }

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
          options: productCategories.map((cat) => ({
            value: cat.slug,
            label: cat.name,
            count: countByCatSlug.get(cat.slug) ?? 0,
          })),
        },
        {
          key: 'availability',
          label: isEn ? 'Availability' : 'Tình trạng',
          options: Object.entries(availabilityLabels)
            .map(([value, label]) => ({
              value,
              label,
              count: countByAvail.get(value) ?? 0,
            }))
            .filter((opt) => opt.count > 0),
        },
      ],
    },
  };
}

export async function loadArticles(
  options?: { format?: ArticleFormat | 'all'; q?: string },
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicContentSummaryDTO[]>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const postsRes = await fetchRawPosts({
    locale: activeLocale,
    page: 1,
    limit: 50,
  });

  const all = postsRes.raw.items.map(adaptPostToSummary);
  const qNorm = options?.q
    ? removeVietnameseAccents(options.q).toLowerCase().trim()
    : '';

  const filtered = all.filter((item) => {
    if (options?.format && options.format !== 'all' && item.format !== options.format) {
      return false;
    }
    if (qNorm) {
      const hay = removeVietnameseAccents(
        [item.title, item.excerpt, item.category, item.tags.join(' ')].join(' ')
      ).toLowerCase();
      if (!hay.includes(qNorm)) return false;
    }
    return true;
  });

  return { data: filtered, source: postsRes.source };
}

export async function loadUniversalSearch(
  rawQuery: string,
  locale?: 'vi' | 'en'
): Promise<LoaderResult<UniversalSearchResult>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const q = rawQuery.trim();
  const [productsRes, articlesRes, categoriesRes] = await Promise.all([
    loadProducts({ q, page: 1, limit: 12 }, activeLocale),
    loadArticles({ q }, activeLocale),
    loadCategories(activeLocale),
  ]);

  const qNorm = removeVietnameseAccents(q).toLowerCase();
  const matchedCategories = qNorm
    ? categoriesRes.data.filter((c) =>
        removeVietnameseAccents(`${c.name} ${c.description ?? ''}`)
          .toLowerCase()
          .includes(qNorm)
      )
    : categoriesRes.data;

  return {
    source: productsRes.source,
    data: {
      query: q,
      products: productsRes.data.items,
      articles: articlesRes.data,
      categories: matchedCategories,
    },
  };
}

export async function loadProductBySlug(
  slug: string,
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicProductDetailDTO | null>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const [{ raw: bootstrap, source }, { raw: productsRaw }] = await Promise.all([
    fetchRawBootstrap(activeLocale),
    fetchRawProducts({ locale: activeLocale, page: 1, limit: 100 }),
  ]);

  const found: PublicProduct | undefined = productsRaw.items.find(
    (p) => p.slug === slug
  );
  if (!found) {
    return { data: null, source };
  }

  const categoriesById = mapCategoriesById(bootstrap.categories);
  const currency = bootstrap.currency.baseCurrency || 'VND';

  return {
    source,
    data: adaptProductToDetail(
      found,
      productsRaw.items,
      categoriesById,
      currency,
      activeLocale
    ),
  };
}

export async function loadCategories(
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicCategoryDTO[]>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const [{ raw: bootstrap, source }, { raw: productsRaw }] = await Promise.all([
    fetchRawBootstrap(activeLocale),
    fetchRawProducts({ locale: activeLocale, page: 1, limit: 100 }),
  ]);
  return {
    source,
    data: adaptCategoriesFromBootstrap(
      bootstrap.categories,
      productsRaw.items,
      activeLocale
    ),
  };
}

export async function loadCategoryBySlug(
  slug: string,
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicCategoryDTO | null>> {
  const { data: categories, source } = await loadCategories(locale);
  const found = categories.find((c) => c.slug === slug) ?? null;
  return { data: found, source };
}

export async function loadContentBySlug(
  slug: string,
  locale?: 'vi' | 'en'
): Promise<LoaderResult<PublicContentPageDTO | null>> {
  const activeLocale = locale ?? getServerEnv().defaultLocale;
  const [postsRes, pagesRes] = await Promise.all([
    fetchRawPosts({ locale: activeLocale, slug }),
    fetchRawPages({ locale: activeLocale, slug }),
  ]);

  const post = postsRes.raw.items.find((p) => p.slug === slug);
  if (post) {
    return {
      data: adaptPostToContentPage(post),
      source: postsRes.source,
    };
  }

  const page = pagesRes.raw.items.find((p) => p.slug === slug);
  if (page) {
    return {
      data: adaptStaticPageToContentPage(page),
      source: pagesRes.source,
    };
  }

  return { data: null, source: postsRes.source };
}

export async function lookupPublicRedirect(
  path: string
): Promise<LoaderResult<PublicRedirectLookupResponse>> {
  const mode = assertConfiguredOrFixture();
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

  const [{ raw: bootstrap, source }, productsRes, postsRes, pagesRes] =
    await Promise.all([
      fetchRawBootstrap(),
      fetchRawProducts({ page: 1, limit: 100 }),
      fetchRawPosts({ page: 1, limit: 50 }),
      fetchRawPages({}),
    ]);

  const entries: PublicSitemapEntryDTO[] = [
    { path: '/', changeFrequency: 'daily', priority: 1.0 },
    { path: '/products', changeFrequency: 'daily', priority: 0.9 },
    { path: '/articles', changeFrequency: 'weekly', priority: 0.85 },
    { path: '/about', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/contact', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/scan', changeFrequency: 'monthly', priority: 0.5 },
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
      .filter((pg) => pg.showInSitemap)
      .map((pg) => ({
        path: `/content/${pg.slug}`,
        lastModified: String(pg.updatedAt),
        changeFrequency: 'monthly' as const,
        priority: 0.65,
      })),
  ];

  return { data: entries, source };
}
