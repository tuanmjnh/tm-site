import 'server-only';
import { Types } from 'mongoose';
import { expandStaticSlugAliases } from '@/lib/content/company-tokens';
import {
  PublicPagesResponseSchema,
  PublicPostsResponseSchema,
  PublicRedirectListResponseSchema,
  PublicRedirectLookupResponseSchema,
  assertNoPrivatePublicFields,
  parsePublicContract,
  type PublicPagesResponse,
  type PublicPostsResponse,
  type PublicRedirectListResponse,
  type PublicRedirectLookupResponse,
  type PublicRedirectRule,
} from '@tuanmjnh/tm-admin-contracts/public/v1';
import {
  clampPagination,
  normalizeRedirectFromPath,
  normalizeRedirectToPath,
} from '@tuanmjnh/tm-core';
import { getSiteMongoDb } from '@/server/db/mongo';
import { serializePublicProductModel3D } from '@/server/serializers/product-model3d';
import type { PublicProductModel3DDTO } from '@/lib/api/schemas';
import {
  buildVietnameseAccentInsensitiveRegex,
  tokenizeSearchQuery,
} from '@/lib/search/vietnamese';
import {
  ACTIVE_NOT_DELETED_FILTER,
  PRIVATE_FIELD_EXCLUSION,
  type RawDoc,
  asId,
  asIsoDate,
  asNumber,
  asStringArray,
  asText,
  extractMediaGallery,
  extractPrimaryThumbnail,
  getCollectionCandidates,
  normalizePageTemplate,
  normalizePostFormat,
  normalizeStatusCode,
  readCategoriesFromDb,
  resolveCollection,
} from '@/server/db/repositories/shared';

export type ArticleMongoSort = 'newest' | 'oldest' | 'title';

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildPublishedPostsBaseFilter(): Record<string, unknown>[] {
  return [
    ACTIVE_NOT_DELETED_FILTER,
    {
      $or: [
        { status: { $in: ['published', 'active'] } },
        { isPublished: true },
      ],
    },
  ];
}

function buildFormatFilterClause(rawFormat: string): Record<string, unknown> {
  const lowered = rawFormat.trim().toLowerCase();
  if (lowered === 'guide' || lowered === 'dynamic') {
    const match = { $in: ['guide', 'dynamic', 'GUIDE', 'DYNAMIC'] };
    return {
      $or: [{ format: match }, { postFormat: match }, { type: match }],
    };
  }
  if (lowered === 'standard') {
    const nonStandard = [
      'gallery',
      'video',
      'audio',
      'quote',
      'link',
      'guide',
      'dynamic',
      'GALLERY',
      'VIDEO',
      'AUDIO',
      'QUOTE',
      'LINK',
      'GUIDE',
      'DYNAMIC',
    ];
    return {
      $and: [
        { format: { $nin: nonStandard } },
        { postFormat: { $nin: nonStandard } },
        { type: { $nin: nonStandard } },
      ],
    };
  }
  const exactRe = new RegExp(`^${escapeRegExp(lowered)}$`, 'i');
  return {
    $or: [{ format: exactRe }, { postFormat: exactRe }, { type: exactRe }],
  };
}

function mapRawFormatToUiKey(raw: unknown): string {
  const normalized = normalizePostFormat(raw);
  return normalized === 'dynamic' ? 'guide' : normalized;
}

export async function loadPostsFromMongo(options: {
  locale: 'vi' | 'en';
  slug?: string;
  q?: string;
  format?: string;
  category?: string;
  sort?: ArticleMongoSort;
  page?: number;
  limit?: number;
  maxLimit?: number;
}): Promise<PublicPostsResponse> {
  const db = await getSiteMongoDb();
  const { locale } = options;
  const maxAllowed = Math.min(Math.max(1, options.maxLimit ?? 24), 50);
  const clamped = clampPagination({
    page: options.page,
    limit: options.limit,
    defaultLimit: 12,
    maxLimit: maxAllowed,
  });

  const collName = await resolveCollection(db, ['posts', 'articles']);
  if (!collName) {
    return parsePublicContract(PublicPostsResponseSchema, {
      locale,
      page: clamped.page,
      limit: clamped.limit,
      total: 0,
      items: [],
    });
  }

  const andClauses: Record<string, unknown>[] = buildPublishedPostsBaseFilter();

  if (typeof options.slug === 'string' && options.slug.trim()) {
    const cleanSlug = options.slug.trim();
    andClauses.push({
      $or: [
        { slug: cleanSlug },
        { [`slug.${locale}`]: cleanSlug },
        { 'slug.vi': cleanSlug },
        { 'slug.en': cleanSlug },
        { 'slugIndex.value': cleanSlug },
      ],
    });
  }

  if (
    typeof options.format === 'string' &&
    options.format.trim() &&
    options.format.trim().toLowerCase() !== 'all'
  ) {
    andClauses.push(buildFormatFilterClause(options.format));
  }

  if (
    typeof options.category === 'string' &&
    options.category.trim() &&
    options.category.trim().toLowerCase() !== 'all'
  ) {
    const cleanCat = options.category.trim().slice(0, 120);
    const catRe = new RegExp(`^${escapeRegExp(cleanCat)}$`, 'i');
    andClauses.push({
      $or: [
        { categoryName: catRe },
        { 'categoryName.vi': catRe },
        { 'categoryName.en': catRe },
        { category: catRe },
        { 'category.vi': catRe },
        { 'category.en': catRe },
      ],
    });
  }

  if (typeof options.q === 'string' && options.q.trim()) {
    const tokens = tokenizeSearchQuery(options.q.trim().slice(0, 500)).slice(
      0,
      16
    );
    for (const token of tokens) {
      const safeRegex = buildVietnameseAccentInsensitiveRegex(token);
      andClauses.push({
        $or: [
          { title: safeRegex },
          { 'title.vi': safeRegex },
          { 'title.en': safeRegex },
          { name: safeRegex },
          { 'name.vi': safeRegex },
          { 'name.en': safeRegex },
          { slug: safeRegex },
          { 'slug.vi': safeRegex },
          { 'slug.en': safeRegex },
          { excerpt: safeRegex },
          { 'excerpt.vi': safeRegex },
          { 'excerpt.en': safeRegex },
          { summary: safeRegex },
          { 'summary.vi': safeRegex },
          { 'summary.en': safeRegex },
          { description: safeRegex },
          { 'description.vi': safeRegex },
          { 'description.en': safeRegex },
          { categoryName: safeRegex },
          { 'categoryName.vi': safeRegex },
          { 'categoryName.en': safeRegex },
          { category: safeRegex },
          { 'category.vi': safeRegex },
          { 'category.en': safeRegex },
          { authorName: safeRegex },
          { author: safeRegex },
          { tags: safeRegex },
          { 'seo.keywords': safeRegex },
        ],
      });
    }
  }

  const sortSpec: Record<string, 1 | -1> =
    options.sort === 'oldest'
      ? { publishedAt: 1, updatedAt: 1, createdAt: 1 }
      : options.sort === 'title'
        ? { [`title.${locale}`]: 1, title: 1, publishedAt: -1 }
        : { publishedAt: -1, updatedAt: -1, createdAt: -1 };

  const filter = { $and: andClauses };
  const coll = db.collection(collName);

  const [total, rawDocs] = await Promise.all([
    coll.countDocuments(filter),
    coll
      .find(filter, { projection: PRIVATE_FIELD_EXCLUSION })
      .sort(sortSpec)
      .skip(clamped.skip)
      .limit(clamped.limit)
      .toArray(),
  ]);

  const items = (rawDocs as RawDoc[])
    .map((doc) => {
      const id = asId(doc._id ?? doc.id);
      const title = asText(doc.title ?? doc.name, locale);
      const slug = asText(doc.slug, locale) || id;
      if (!id || !title) return null;

      const gallery = extractMediaGallery(
        [doc.gallery, doc.images, doc.photos, doc.media],
        locale
      );
      const thumbnail = extractPrimaryThumbnail(
        [
          doc.thumbnail,
          doc.thumbnailUrl,
          doc.coverImage,
          doc.featuredImage,
          doc.image,
          doc.imageUrl,
          doc.banner,
        ],
        gallery,
        locale
      );

      return {
        id,
        title,
        slug,
        excerpt: asText(doc.excerpt ?? doc.summary ?? doc.description, locale, ''),
        body: asText(doc.body ?? doc.content, locale, ''),
        thumbnail,
        gallery,
        format: normalizePostFormat(doc.format ?? doc.postFormat ?? doc.type),
        tags: asStringArray(doc.tags),
        category: asText(doc.categoryName ?? doc.category, locale, 'Journal'),
        author: asText(doc.authorName ?? doc.author, locale, 'TM-Site Editorial'),
        updatedAt: asIsoDate(doc.updatedAt ?? doc.publishedAt ?? doc.createdAt),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const parsed = parsePublicContract(PublicPostsResponseSchema, {
    locale,
    page: clamped.page,
    limit: clamped.limit,
    total,
    items,
  });
  assertNoPrivatePublicFields(parsed);
  return parsed;
}

export interface ArticleFacetsFromMongo {
  total: number;
  formats: Record<string, number>;
  categories: Array<{ name: string; count: number }>;
}

/**
 * Full-collection facet aggregation for articles (no 50-record cap).
 */
export async function loadArticleFacetsFromMongo(
  locale: 'vi' | 'en'
): Promise<ArticleFacetsFromMongo> {
  const db = await getSiteMongoDb();
  const collName = await resolveCollection(db, ['posts', 'articles']);
  if (!collName) {
    return { total: 0, formats: {}, categories: [] };
  }

  const matchFilter = { $and: buildPublishedPostsBaseFilter() };
  const coll = db.collection(collName);

  const [facetResult] = (await coll
    .aggregate([
      { $match: matchFilter },
      {
        $facet: {
          total: [{ $count: 'count' }],
          formats: [
            {
              $project: {
                rawFormat: {
                  $ifNull: [
                    '$format',
                    { $ifNull: ['$postFormat', { $ifNull: ['$type', 'standard'] }] },
                  ],
                },
              },
            },
            { $group: { _id: '$rawFormat', count: { $sum: 1 } } },
          ],
          categories: [
            {
              $project: {
                rawCategory: { $ifNull: ['$categoryName', '$category'] },
              },
            },
            { $group: { _id: '$rawCategory', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 40 },
          ],
        },
      },
    ])
    .toArray()) as Array<{
    total?: Array<{ count?: number }>;
    formats?: Array<{ _id: unknown; count?: number }>;
    categories?: Array<{ _id: unknown; count?: number }>;
  }>;

  const total = facetResult?.total?.[0]?.count ?? 0;

  const formats: Record<string, number> = {};
  for (const row of facetResult?.formats ?? []) {
    const key = mapRawFormatToUiKey(row._id);
    formats[key] = (formats[key] ?? 0) + (row.count ?? 0);
  }

  const catMap = new Map<string, number>();
  for (const row of facetResult?.categories ?? []) {
    const label = asText(row._id, locale, 'Journal').trim() || 'Journal';
    catMap.set(label, (catMap.get(label) ?? 0) + (row.count ?? 0));
  }
  const categories = Array.from(catMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return { total, formats, categories };
}

export async function loadPagesFromMongo(options: {
  locale: 'vi' | 'en';
  slug?: string;
}): Promise<PublicPagesResponse> {
  const db = await getSiteMongoDb();
  const { locale } = options;

  const collName = await resolveCollection(db, [
    'static_pages',
    'staticpages',
    'pages',
  ]);
  if (!collName) {
    return parsePublicContract(PublicPagesResponseSchema, {
      locale,
      total: 0,
      items: [],
    });
  }

  const andClauses: Record<string, unknown>[] = [
    ACTIVE_NOT_DELETED_FILTER,
    {
      $or: [
        { status: { $in: ['published', 'active'] } },
        { isPublished: true },
        { status: { $exists: false } },
      ],
    },
  ];

  if (typeof options.slug === 'string' && options.slug.trim()) {
    const slugAliases = expandStaticSlugAliases(options.slug);
    andClauses.push({
      $or: [
        { slug: { $in: slugAliases } },
        { [`slug.${locale}`]: { $in: slugAliases } },
        { 'slug.vi': { $in: slugAliases } },
        { 'slug.en': { $in: slugAliases } },
        { 'slugIndex.value': { $in: slugAliases } },
      ],
    });
  }

  const rawDocs = (await db
    .collection(collName)
    .find({ $and: andClauses }, { projection: PRIVATE_FIELD_EXCLUSION })
    .sort({ updatedAt: -1 })
    .limit(100)
    .toArray()) as RawDoc[];

  const items = rawDocs
    .map((doc) => {
      const id = asId(doc._id ?? doc.id);
      const title = asText(doc.title ?? doc.name, locale);
      const slug = asText(doc.slug, locale) || id;
      if (!id || !title) return null;

      const seoRaw = (doc.seo ?? {}) as RawDoc;
      return {
        id,
        title,
        slug,
        body: asText(doc.body ?? doc.content, locale, ''),
        template: normalizePageTemplate(doc.template),
        showInSitemap:
          doc.showInSitemap === undefined ? true : Boolean(doc.showInSitemap),
        seo: {
          title: asText(
            doc.seoTitle ?? seoRaw.title ?? seoRaw.metaTitle,
            locale,
            title
          ),
          description: asText(
            doc.seoDescription ?? seoRaw.description ?? seoRaw.metaDescription,
            locale,
            ''
          ),
        },
        updatedAt: asIsoDate(doc.updatedAt ?? doc.createdAt),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const parsed = parsePublicContract(PublicPagesResponseSchema, {
    locale,
    total: items.length,
    items,
  });
  assertNoPrivatePublicFields(parsed);
  return parsed;
}

export async function listRedirectsFromMongo(): Promise<PublicRedirectListResponse> {
  const db = await getSiteMongoDb();
  const collName = await resolveCollection(db, [
    'content_redirects',
    'redirects',
    'urlredirects',
    'url_redirects',
  ]);
  if (!collName) {
    return parsePublicContract(PublicRedirectListResponseSchema, {
      total: 0,
      items: [],
    });
  }

  const docs = (await db
    .collection(collName)
    .find(
      {
        ...ACTIVE_NOT_DELETED_FILTER,
        isActive: { $ne: false },
        enabled: { $ne: false },
      },
      { projection: PRIVATE_FIELD_EXCLUSION }
    )
    .limit(500)
    .toArray()) as RawDoc[];

  const items: PublicRedirectRule[] = [];
  for (const doc of docs) {
    const rawFrom =
      typeof doc.fromPath === 'string' ? doc.fromPath : String(doc.from ?? '');
    const rawTo =
      typeof doc.toPath === 'string' ? doc.toPath : String(doc.to ?? '');
    const fromPath = normalizeRedirectFromPath(rawFrom);
    const toPath = normalizeRedirectToPath(rawTo);
    if (!fromPath || !toPath) continue;

    items.push({
      fromPath,
      toPath,
      statusCode: normalizeStatusCode(doc.statusCode ?? doc.code),
      matchType: doc.matchType === 'prefix' ? 'prefix' : 'exact',
    });
  }

  const parsed = parsePublicContract(PublicRedirectListResponseSchema, {
    total: items.length,
    items,
  });
  assertNoPrivatePublicFields(parsed);
  return parsed;
}

export async function lookupRedirectInMongo(
  rawPath: string
): Promise<PublicRedirectLookupResponse> {
  const path = normalizeRedirectFromPath(rawPath) || rawPath;
  const list = await listRedirectsFromMongo();

  const exact = list.items.find(
    (r) => r.matchType === 'exact' && r.fromPath === path
  );
  const prefix =
    exact ??
    list.items.find(
      (r) =>
        r.matchType === 'prefix' &&
        (path === r.fromPath || path.startsWith(`${r.fromPath}/`))
    ) ??
    null;

  const parsed = parsePublicContract(PublicRedirectLookupResponseSchema, {
    matched: Boolean(prefix),
    path,
    redirect: prefix,
  });
  assertNoPrivatePublicFields(parsed);
  return parsed;
}

/**
 * Lightweight full-catalog sitemap query (no 50-record cap).
 * Projects only slug, updatedAt, and sitemap visibility fields.
 */
export async function loadAllSitemapRecordsFromMongo(
  locale: 'vi' | 'en'
): Promise<{
  products: { slug: string; updatedAt?: string }[];
  posts: { slug: string; updatedAt?: string }[];
  pages: { slug: string; updatedAt?: string }[];
}> {
  const db = await getSiteMongoDb();
  const [productsColl, postsColl, pagesColl] = await Promise.all([
    resolveCollection(db, getCollectionCandidates('products')),
    resolveCollection(db, getCollectionCandidates('posts')),
    resolveCollection(db, getCollectionCandidates('static_pages')),
  ]);

  const [rawProducts, rawPosts, rawPages] = await Promise.all([
    productsColl
      ? (db
          .collection(productsColl)
          .find(
            {
              $and: [
                ACTIVE_NOT_DELETED_FILTER,
                {
                  $or: [
                    { status: { $in: ['active', 'published', 'out_of_stock'] } },
                    { status: { $exists: false }, isActive: { $ne: false } },
                  ],
                },
              ],
            },
            { projection: { _id: 1, slug: 1, updatedAt: 1 } }
          )
          .sort({ updatedAt: -1 })
          .limit(5000)
          .toArray() as Promise<RawDoc[]>)
      : Promise.resolve([]),
    postsColl
      ? (db
          .collection(postsColl)
          .find(
            {
              $and: [
                ACTIVE_NOT_DELETED_FILTER,
                {
                  $or: [
                    { status: { $in: ['published', 'active'] } },
                    { isPublished: true },
                  ],
                },
              ],
            },
            { projection: { _id: 1, slug: 1, updatedAt: 1 } }
          )
          .sort({ updatedAt: -1 })
          .limit(2000)
          .toArray() as Promise<RawDoc[]>)
      : Promise.resolve([]),
    pagesColl
      ? (db
          .collection(pagesColl)
          .find(
            {
              $and: [
                ACTIVE_NOT_DELETED_FILTER,
                { showInSitemap: { $ne: false } },
                {
                  $or: [
                    { status: { $in: ['published', 'active'] } },
                    { isPublished: true },
                    { status: { $exists: false } },
                  ],
                },
              ],
            },
            { projection: { _id: 1, slug: 1, updatedAt: 1, showInSitemap: 1 } }
          )
          .sort({ updatedAt: -1 })
          .limit(500)
          .toArray() as Promise<RawDoc[]>)
      : Promise.resolve([]),
  ]);

  const mapRows = (rows: RawDoc[]) =>
    rows
      .map((doc) => {
        const slug = asText(doc.slug, locale) || asId(doc._id);
        if (!slug) return null;
        return {
          slug,
          updatedAt: doc.updatedAt ? asIsoDate(doc.updatedAt) : undefined,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

  return {
    products: mapRows(rawProducts),
    posts: mapRows(rawPosts),
    pages: mapRows(rawPages),
  };
}

/**
 * Loads and sanitizes optional `model3d` metadata directly from `posts`/`articles`
 * or `static_pages`/`pages` for rich 3D editorial rendering on `tm-site`.
 */
export async function loadContentModel3dFromMongo(
  kind: 'post' | 'page',
  id: string,
  fallbackPosterUrl?: string
): Promise<PublicProductModel3DDTO | undefined> {
  if (!id || !Types.ObjectId.isValid(id)) return undefined;
  const db = await getSiteMongoDb();
  const candidates =
    kind === 'post' ? ['posts', 'articles'] : ['static_pages', 'pages'];
  const collName = await resolveCollection(db, candidates);
  if (!collName) return undefined;

  const doc = (await db
    .collection(collName)
    .findOne(
      { _id: new Types.ObjectId(id), ...ACTIVE_NOT_DELETED_FILTER },
      { projection: { model3d: 1 } }
    )) as { model3d?: unknown } | null;

  if (!doc?.model3d) return undefined;
  return serializePublicProductModel3D(doc.model3d, fallbackPosterUrl);
}

