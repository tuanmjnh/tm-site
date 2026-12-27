import 'server-only';
import mongoose from 'mongoose';
import {
  PublicProductSchema,
  PublicProductsResponseSchema,
  assertNoPrivatePublicFields,
  parsePublicContract,
  type PublicProduct,
  type PublicProductsResponse,
} from '@tuanmjnh/tm-admin-contracts/public/v1';
import {
  clampPagination,
  escapeRegExp,
  removeVietnameseAccents,
} from '@tuanmjnh/tm-core';
import type { PublicProductModel3DDTO } from '@/lib/api/schemas';
import { getSiteMongoDb } from '@/server/db/mongo';
import {
  buildVietnameseAccentInsensitiveRegex,
  scoreVietnameseSearchMatch,
} from '@/lib/search/vietnamese';
import { serializePublicProductModel3D } from '@/server/serializers/product-model3d';
import {
  ACTIVE_NOT_DELETED_FILTER,
  PRIVATE_FIELD_EXCLUSION,
  type NativeDb,
  type RawDoc,
  asId,
  asNumber,
  asStringArray,
  asText,
  extractMediaGallery,
  extractMediaUrl,
  extractPrimaryThumbnail,
  readCategoriesFromDb,
  resolveCollection,
} from '@/server/db/repositories/shared';

function buildCategoryFilter(
  categoryIds: string | readonly string[]
): Record<string, unknown> {
  const rawList = Array.isArray(categoryIds) ? categoryIds : [categoryIds];
  const candidates: unknown[] = [];
  const seen = new Set<string>();

  for (const id of rawList) {
    const cleanId = typeof id === 'string' ? id.trim() : '';
    if (!cleanId || seen.has(cleanId)) continue;
    seen.add(cleanId);
    candidates.push(cleanId);
    if (mongoose.Types.ObjectId.isValid(cleanId)) {
      candidates.push(new mongoose.Types.ObjectId(cleanId));
    }
  }

  if (candidates.length === 0) return {};

  return {
    $or: [
      { categoryId: { $in: candidates } },
      { category: { $in: candidates } },
      { categories: { $in: candidates } },
    ],
  };
}

interface ProductMediaSupplement {
  thumbnail: string;
  gallery: string[];
}

function extractDocMedia(
  doc: RawDoc,
  locale: 'vi' | 'en'
): ProductMediaSupplement {
  const rawVariants = Array.isArray(doc.variants)
    ? (doc.variants as RawDoc[])
    : [];
  const variantThumbnails = rawVariants.map(
    (v) => v.thumbnail ?? v.image ?? v.imageUrl
  );
  const variantGalleries = rawVariants.flatMap((v) => [v.gallery, v.images]);
  const model3dPoster =
    doc.model3d && typeof doc.model3d === 'object'
      ? (doc.model3d as RawDoc).posterUrl
      : undefined;

  const gallery = extractMediaGallery(
    [doc.gallery, doc.images, doc.photos, doc.media, ...variantGalleries],
    locale
  );
  const thumbnail = extractPrimaryThumbnail(
    [
      doc.thumbnail,
      doc.thumbnailUrl,
      doc.image,
      doc.imageUrl,
      doc.coverImage,
      doc.mainImage,
      doc.featuredImage,
      ...variantThumbnails,
      model3dPoster,
    ],
    gallery,
    locale
  );

  return { thumbnail, gallery };
}

/**
 * In TM-Admin databases where canonical `products` docs were migrated without
 * `thumbnail` / `gallery`, hydrate missing media from sibling `items` (matched
 * by `_id`) and `catalog_items` (matched by `legacyId`, `_id`, `sku`, or `slug`)
 * in a single batched query per page. Existing non-empty media on `products`
 * ALWAYS takes priority.
 */
async function loadProductMediaSupplements(
  db: NativeDb,
  rawDocs: readonly RawDoc[],
  locale: 'vi' | 'en',
  primaryCollName: string
): Promise<Map<string, ProductMediaSupplement>> {
  const result = new Map<string, ProductMediaSupplement>();
  if (rawDocs.length === 0) return result;

  const missingDocs: Array<{
    id: string;
    skuLower: string;
    slugs: string[];
  }> = [];

  for (const doc of rawDocs) {
    const id = asId(doc._id ?? doc.id);
    if (!id) continue;
    const own = extractDocMedia(doc, locale);
    if (own.thumbnail && own.gallery.length > 0) continue;

    const skuLower = asText(doc.sku, locale).toLowerCase();
    const slugs = Array.from(
      new Set(
        [
          asText(doc.slug, 'vi'),
          asText(doc.slug, 'en'),
          typeof doc.slug === 'string' ? doc.slug.trim() : '',
        ].filter(Boolean)
      )
    );
    missingDocs.push({ id, skuLower, slugs });
  }

  if (missingDocs.length === 0) return result;

  const supplementColls: string[] = [];
  for (const candidate of ['catalog_items', 'items']) {
    if (candidate === primaryCollName) continue;
    const resolved = await resolveCollection(db, [candidate]);
    if (resolved) supplementColls.push(resolved);
  }
  if (supplementColls.length === 0) return result;

  const stringIds = missingDocs.map((m) => m.id);
  const objectIds = stringIds
    .filter((id) => mongoose.Types.ObjectId.isValid(id))
    .map((id) => new mongoose.Types.ObjectId(id));
  const skus = Array.from(
    new Set(missingDocs.map((m) => m.skuLower).filter(Boolean))
  );
  const allSlugs = Array.from(new Set(missingDocs.flatMap((m) => m.slugs)));

  const mediaProjection = {
    _id: 1,
    legacyId: 1,
    sku: 1,
    slug: 1,
    thumbnail: 1,
    thumbnailUrl: 1,
    image: 1,
    imageUrl: 1,
    coverImage: 1,
    mainImage: 1,
    featuredImage: 1,
    gallery: 1,
    images: 1,
    photos: 1,
    media: 1,
    'variants.thumbnail': 1,
    'variants.image': 1,
  };

  const indexById = new Map<string, ProductMediaSupplement>();
  const indexBySku = new Map<string, ProductMediaSupplement>();
  const indexBySlug = new Map<string, ProductMediaSupplement>();

  const mergeEntry = (
    map: Map<string, ProductMediaSupplement>,
    key: string,
    media: ProductMediaSupplement
  ) => {
    if (!key) return;
    if (!media.thumbnail && media.gallery.length === 0) return;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, media);
      return;
    }
    map.set(key, {
      thumbnail: prev.thumbnail || media.thumbnail,
      gallery: prev.gallery.length > 0 ? prev.gallery : media.gallery,
    });
  };

  const fetchedLists = await Promise.all(
    supplementColls.map(async (collName) => {
      const orClauses: Record<string, unknown>[] = [];
      if (objectIds.length > 0) {
        orClauses.push({ _id: { $in: objectIds } });
        orClauses.push({ legacyId: { $in: [...objectIds, ...stringIds] } });
      } else if (stringIds.length > 0) {
        orClauses.push({ legacyId: { $in: stringIds } });
      }
      if (allSlugs.length > 0) {
        orClauses.push({ slug: { $in: allSlugs } });
        orClauses.push({ 'slug.vi': { $in: allSlugs } });
        orClauses.push({ 'slug.en': { $in: allSlugs } });
      }
      if (skus.length > 0) {
        orClauses.push({
          sku: {
            $in: skus.flatMap((s) => [s, s.toUpperCase()]),
          },
        });
      }
      if (orClauses.length === 0) return [] as RawDoc[];

      return (await db
        .collection(collName)
        .find({ $or: orClauses }, { projection: mediaProjection })
        .limit(missingDocs.length * 3)
        .toArray()) as RawDoc[];
    })
  );

  for (const docs of fetchedLists) {
    for (const sDoc of docs) {
      const media = extractDocMedia(sDoc, locale);
      if (!media.thumbnail && media.gallery.length === 0) continue;

      const sId = asId(sDoc._id);
      const legacyId = asId(sDoc.legacyId);
      const sSku = asText(sDoc.sku, locale).toLowerCase();
      const sSlugVi = asText(sDoc.slug, 'vi');
      const sSlugEn = asText(sDoc.slug, 'en');

      if (sId) mergeEntry(indexById, sId, media);
      if (legacyId) mergeEntry(indexById, legacyId, media);
      if (sSku) mergeEntry(indexBySku, sSku, media);
      if (sSlugVi) mergeEntry(indexBySlug, sSlugVi, media);
      if (sSlugEn) mergeEntry(indexBySlug, sSlugEn, media);
    }
  }

  for (const missing of missingDocs) {
    const matched =
      indexById.get(missing.id) ??
      (missing.skuLower ? indexBySku.get(missing.skuLower) : undefined) ??
      missing.slugs.map((s) => indexBySlug.get(s)).find(Boolean);
    if (matched) {
      result.set(missing.id, matched);
    }
  }

  return result;
}

function mapProductDoc(
  doc: RawDoc,
  locale: 'vi' | 'en',
  catNameById: Map<string, string>,
  supplement?: ProductMediaSupplement
): PublicProduct | null {
  const id = asId(doc._id ?? doc.id);
  const name = asText(doc.name ?? doc.title, locale);
  const slug = asText(doc.slug, locale) || id;
  if (!id || !name) return null;

  const rawCategoryId = asId(
    doc.categoryId ??
      (Array.isArray(doc.categories) ? doc.categories[0] : doc.category)
  );
  const stock = Math.max(0, asNumber(doc.stock ?? doc.quantity, 0));
  const rawStatus = String(doc.status ?? 'active').toLowerCase();
  const status: 'active' | 'out_of_stock' =
    rawStatus === 'out_of_stock' || (doc.inStock === false && stock <= 0)
      ? 'out_of_stock'
      : 'active';
  const inStock =
    doc.inStock !== undefined ? Boolean(doc.inStock) : status === 'active';

  const price = Math.max(
    0,
    asNumber(doc.salePrice ?? doc.price ?? doc.sellingPrice, 0)
  );
  const compareAtPrice = Math.max(
    0,
    asNumber(doc.compareAtPrice ?? (doc.salePrice ? doc.price : 0), 0)
  );

  const ownMedia = extractDocMedia(doc, locale);
  const gallery =
    ownMedia.gallery.length > 0
      ? ownMedia.gallery
      : supplement?.gallery ?? [];
  const thumbnail =
    ownMedia.thumbnail || supplement?.thumbnail || gallery[0] || '';

  const rawAttrs = Array.isArray(doc.attributes)
    ? (doc.attributes as RawDoc[])
    : [];
  const attributes = rawAttrs
    .map((a) => ({
      k: asText(a.k ?? a.key ?? a.label ?? a.name, locale),
      v: asText(a.v ?? a.value, locale),
      g: asText(a.g ?? a.group, locale) || undefined,
    }))
    .filter((a) => Boolean(a.k) && Boolean(a.v));

  const rawOptions = Array.isArray(doc.options)
    ? (doc.options as RawDoc[])
    : [];
  const optionsList = rawOptions
    .map((o) => ({
      title: asText(o.title ?? o.name, locale),
      code: asText(o.code ?? o.key, locale),
      values: asStringArray(o.values),
    }))
    .filter((o) => Boolean(o.title));

  const rawVariants = Array.isArray(doc.variants)
    ? (doc.variants as RawDoc[])
    : [];
  const variants = rawVariants.map((v, idx) => {
    const vStock = Math.max(0, asNumber(v.stock ?? v.quantity, stock));
    const vAttrsRaw = Array.isArray(v.attributes)
      ? (v.attributes as RawDoc[])
      : [];
    return {
      sku: asText(v.sku, locale, `${asText(doc.sku, locale, id)}-V${idx + 1}`),
      barcode: asText(v.barcode, locale, ''),
      label: asText(v.label ?? v.name ?? v.title, locale, `Option ${idx + 1}`),
      attributes: vAttrsRaw
        .map((va) => ({
          k: asText(va.k ?? va.key ?? va.name, locale),
          v: asText(va.v ?? va.value, locale),
        }))
        .filter((va) => Boolean(va.k) && Boolean(va.v)),
      price: Math.max(0, asNumber(v.price ?? v.salePrice, price)),
      compareAtPrice: Math.max(0, asNumber(v.compareAtPrice, 0)),
      inStock:
        v.inStock !== undefined ? Boolean(v.inStock) : vStock > 0 || inStock,
      stock: vStock,
      thumbnail:
        extractMediaUrl(v.thumbnail ?? v.image ?? v.imageUrl, locale) ||
        thumbnail,
    };
  });

  const seoRaw = (doc.seo ?? {}) as RawDoc;
  return {
    id,
    sku: asText(doc.sku, locale, ''),
    barcode: asText(doc.barcode, locale, ''),
    uom: asText(doc.uom ?? doc.unit, locale, 'pcs'),
    productType:
      doc.productType === 'variable' || variants.length > 0
        ? 'variable'
        : 'simple',
    name,
    slug,
    description: asText(doc.description ?? doc.content, locale, ''),
    categoryId: rawCategoryId || 'uncategorized',
    categoryName:
      asText(doc.categoryName, locale) ||
      catNameById.get(rawCategoryId) ||
      '',
    price,
    compareAtPrice,
    inStock,
    stock,
    status,
    thumbnail,
    gallery,
    tags: asStringArray(doc.tags),
    attributes,
    options: optionsList,
    variants,
    seo: {
      metaTitle: asText(seoRaw.metaTitle ?? seoRaw.title, locale, name),
      metaDescription: asText(
        seoRaw.metaDescription ?? seoRaw.description ?? doc.shortDescription,
        locale,
        ''
      ),
      keywords: asStringArray(seoRaw.keywords),
    },
  };
}

export async function loadProductsFromMongo(options: {
  locale: 'vi' | 'en';
  categoryId?: string;
  categoryIds?: string[];
  q?: string;
  availability?: string;
  minPrice?: number;
  maxPrice?: number;
  attrs?: Array<{ key: string; value: string }>;
  sort?: string;
  page?: number;
  limit?: number;
}): Promise<PublicProductsResponse> {
  const db = await getSiteMongoDb();
  const { locale } = options;
  const clamped = clampPagination({
    page: options.page,
    limit: options.limit,
    defaultLimit: 50,
    maxLimit: 50,
  });

  const collName = await resolveCollection(db, ['products']);
  if (!collName) {
    return parsePublicContract(PublicProductsResponseSchema, {
      locale,
      page: clamped.page,
      limit: clamped.limit,
      total: 0,
      items: [],
    });
  }

  const andClauses: Record<string, unknown>[] = [
    ACTIVE_NOT_DELETED_FILTER,
    {
      $or: [
        { status: { $in: ['active', 'published', 'out_of_stock'] } },
        { status: { $exists: false }, isActive: { $ne: false } },
      ],
    },
  ];

  const categoryFilterIds =
    Array.isArray(options.categoryIds) && options.categoryIds.length > 0
      ? options.categoryIds
      : typeof options.categoryId === 'string' && options.categoryId.trim()
        ? [options.categoryId]
        : [];

  if (categoryFilterIds.length > 0) {
    andClauses.push(buildCategoryFilter(categoryFilterIds));
  }

  if (options.availability === 'in_stock') {
    andClauses.push({ status: { $in: ['active', 'published'] }, price: { $gt: 0 } });
  } else if (options.availability === 'out_of_stock') {
    andClauses.push({ status: 'out_of_stock', price: { $gt: 0 } });
  } else if (options.availability === 'contact_for_price') {
    andClauses.push({ $or: [{ price: { $lte: 0 } }, { price: { $exists: false } }] });
  }

  if (
    typeof options.minPrice === 'number' ||
    typeof options.maxPrice === 'number'
  ) {
    const priceCond: Record<string, number> = {};
    if (typeof options.minPrice === 'number' && Number.isFinite(options.minPrice)) {
      priceCond.$gte = Math.max(0, options.minPrice);
    }
    if (typeof options.maxPrice === 'number' && Number.isFinite(options.maxPrice)) {
      priceCond.$lte = Math.max(0, options.maxPrice);
    }
    if (Object.keys(priceCond).length > 0) {
      // When filtering by price range, require an actual listed price (> 0)
      if (priceCond.$gte === undefined || priceCond.$gte <= 0) {
        priceCond.$gt = 0;
        delete priceCond.$gte;
      }
      andClauses.push({ price: priceCond });
    }
  }

  if (Array.isArray(options.attrs) && options.attrs.length > 0) {
    for (const pair of options.attrs.slice(0, 8)) {
      const k = pair.key.trim();
      const v = pair.value.trim();
      if (!k || !v) continue;
      const keyRe = new RegExp(`^${escapeRegExp(k)}$`, 'i');
      const valRe = new RegExp(`^${escapeRegExp(v)}$`, 'i');
      andClauses.push({
        $or: [
          {
            attributes: {
              $elemMatch: {
                $and: [
                  {
                    $or: [
                      { k: keyRe },
                      { 'k.vi': keyRe },
                      { 'k.en': keyRe },
                      { key: keyRe },
                      { label: keyRe },
                      { name: keyRe },
                    ],
                  },
                  {
                    $or: [
                      { v: valRe },
                      { 'v.vi': valRe },
                      { 'v.en': valRe },
                      { value: valRe },
                    ],
                  },
                ],
              },
            },
          },
          {
            options: {
              $elemMatch: {
                $and: [
                  {
                    $or: [
                      { title: keyRe },
                      { name: keyRe },
                      { code: keyRe },
                    ],
                  },
                  { values: valRe },
                ],
              },
            },
          },
          {
            'variants.attributes': {
              $elemMatch: {
                $and: [
                  {
                    $or: [
                      { k: keyRe },
                      { key: keyRe },
                      { name: keyRe },
                    ],
                  },
                  {
                    $or: [{ v: valRe }, { value: valRe }],
                  },
                ],
              },
            },
          },
        ],
      });
    }
  }

  if (typeof options.q === 'string' && options.q.trim()) {
    const tokens = removeVietnameseAccents(options.q.trim().slice(0, 500))
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 16);

    for (const token of tokens) {
      const safeRegex = buildVietnameseAccentInsensitiveRegex(token);
      andClauses.push({
        $or: [
          { name: safeRegex },
          { 'name.vi': safeRegex },
          { 'name.en': safeRegex },
          { sku: safeRegex },
          { barcode: safeRegex },
          { slug: safeRegex },
          { 'slug.vi': safeRegex },
          { 'slug.en': safeRegex },
          { categoryName: safeRegex },
          { 'categoryName.vi': safeRegex },
          { 'categoryName.en': safeRegex },
          { tags: safeRegex },
          { 'seo.keywords': safeRegex },
          { shortDescription: safeRegex },
          { 'shortDescription.vi': safeRegex },
          { 'shortDescription.en': safeRegex },
          { description: safeRegex },
          { 'description.vi': safeRegex },
          { 'description.en': safeRegex },
          // Product attributes (specs)
          { 'attributes.k': safeRegex },
          { 'attributes.k.vi': safeRegex },
          { 'attributes.k.en': safeRegex },
          { 'attributes.key': safeRegex },
          { 'attributes.label': safeRegex },
          { 'attributes.name': safeRegex },
          { 'attributes.v': safeRegex },
          { 'attributes.v.vi': safeRegex },
          { 'attributes.v.en': safeRegex },
          { 'attributes.value': safeRegex },
          { 'attributes.g': safeRegex },
          { 'attributes.group': safeRegex },
          // Product options
          { 'options.title': safeRegex },
          { 'options.name': safeRegex },
          { 'options.code': safeRegex },
          { 'options.values': safeRegex },
          // Product variants & variant attributes
          { 'variants.sku': safeRegex },
          { 'variants.barcode': safeRegex },
          { 'variants.label': safeRegex },
          { 'variants.label.vi': safeRegex },
          { 'variants.label.en': safeRegex },
          { 'variants.name': safeRegex },
          { 'variants.title': safeRegex },
          { 'variants.attributes.k': safeRegex },
          { 'variants.attributes.key': safeRegex },
          { 'variants.attributes.name': safeRegex },
          { 'variants.attributes.v': safeRegex },
          { 'variants.attributes.value': safeRegex },
        ],
      });
    }
  }

  const filter = { $and: andClauses };
  const coll = db.collection(collName);

  // Prioritize 'active' products ahead of 'out_of_stock' by default
  let sortSpec: Record<string, 1 | -1> = {
    status: 1,
    isFeatured: -1,
    sortOrder: 1,
    updatedAt: -1,
  };
  if (options.sort === 'price_asc') {
    sortSpec = { price: 1, status: 1 };
  } else if (options.sort === 'price_desc') {
    sortSpec = { price: -1, status: 1 };
  }

  const [total, rawDocs, categories] = await Promise.all([
    coll.countDocuments(filter),
    coll
      .find(filter, { projection: { ...PRIVATE_FIELD_EXCLUSION, model3d: 0 } })
      .sort(sortSpec)
      .skip(clamped.skip)
      .limit(clamped.limit)
      .toArray(),
    readCategoriesFromDb(db, locale),
  ]);

  const catNameById = new Map<string, string>(
    categories.map((c) => [c.id, c.name])
  );
  const mediaSupplements = await loadProductMediaSupplements(
    db,
    rawDocs as RawDoc[],
    locale,
    collName
  );

  const items: PublicProduct[] = [];
  for (const doc of rawDocs as RawDoc[]) {
    const id = asId(doc._id ?? doc.id);
    const mapped = mapProductDoc(
      doc,
      locale,
      catNameById,
      mediaSupplements.get(id)
    );
    if (mapped) items.push(mapped);
  }

  if (
    typeof options.q === 'string' &&
    options.q.trim() &&
    options.sort !== 'price_asc' &&
    options.sort !== 'price_desc' &&
    items.length > 1
  ) {
    const rawQ = options.q.trim();
    const scoreById = new Map<string, number>();
    for (const item of items) {
      const hay = `${item.name} ${item.sku} ${item.categoryName} ${item.tags.join(' ')}`;
      scoreById.set(item.id, scoreVietnameseSearchMatch(hay, rawQ));
    }
    items.sort((a, b) => (scoreById.get(b.id) ?? 0) - (scoreById.get(a.id) ?? 0));
  }

  const parsed = parsePublicContract(PublicProductsResponseSchema, {
    locale,
    page: clamped.page,
    limit: clamped.limit,
    total,
    items,
  });
  assertNoPrivatePublicFields(parsed);
  return parsed;
}

export interface ProductAttributeFacet {
  key: string;
  label: string;
  options: Array<{ value: string; label: string; count: number }>;
}

export async function loadProductFacetsFromMongo(options?: {
  categoryIds?: string[];
  locale?: 'vi' | 'en';
}): Promise<{
  byCategoryId: Record<string, number>;
  byAvailability: Record<string, number>;
  priceRange: { min: number; max: number } | null;
  attributeFacets: ProductAttributeFacet[];
}> {
  const db = await getSiteMongoDb();
  const collName = await resolveCollection(db, ['products']);
  if (!collName) {
    return {
      byCategoryId: {},
      byAvailability: {},
      priceRange: null,
      attributeFacets: [],
    };
  }

  const locale = options?.locale ?? 'vi';
  const baseMatch = {
    $and: [
      ACTIVE_NOT_DELETED_FILTER,
      {
        $or: [
          { status: { $in: ['active', 'published', 'out_of_stock'] } },
          { status: { $exists: false }, isActive: { $ne: false } },
        ],
      },
    ],
  };

  const scopedClauses: Record<string, unknown>[] = [...baseMatch.$and];
  if (Array.isArray(options?.categoryIds) && options.categoryIds.length > 0) {
    scopedClauses.push(buildCategoryFilter(options.categoryIds));
  }
  const scopedMatch = { $and: scopedClauses };

  const coll = db.collection(collName);

  const [catAgg, availAgg, priceAgg, attrDocs] = await Promise.all([
    coll
      .aggregate([
        { $match: baseMatch },
        { $group: { _id: '$categoryId', count: { $sum: 1 } } },
      ])
      .toArray(),
    coll
      .aggregate([
        { $match: scopedMatch },
        {
          $project: {
            avail: {
              $cond: [
                { $lte: [{ $ifNull: ['$price', 0] }, 0] },
                'contact_for_price',
                {
                  $cond: [
                    { $eq: ['$status', 'out_of_stock'] },
                    'out_of_stock',
                    'in_stock',
                  ],
                },
              ],
            },
          },
        },
        { $group: { _id: '$avail', count: { $sum: 1 } } },
      ])
      .toArray(),
    coll
      .aggregate([
        { $match: { $and: [...scopedClauses, { price: { $gt: 0 } }] } },
        {
          $group: {
            _id: null,
            min: { $min: '$price' },
            max: { $max: '$price' },
          },
        },
      ])
      .toArray(),
    coll
      .find(scopedMatch, {
        projection: { _id: 1, attributes: 1, options: 1 },
      })
      .limit(500)
      .toArray(),
  ]);

  const byCategoryId: Record<string, number> = {};
  for (const row of catAgg) {
    const id = asId(row._id);
    if (id) byCategoryId[id] = asNumber(row.count, 0);
  }

  const byAvailability: Record<string, number> = {};
  for (const row of availAgg) {
    const key = typeof row._id === 'string' ? row._id : '';
    if (key) byAvailability[key] = asNumber(row.count, 0);
  }

  let priceRange: { min: number; max: number } | null = null;
  if (priceAgg.length > 0) {
    const minVal = asNumber(priceAgg[0].min, 0);
    const maxVal = asNumber(priceAgg[0].max, 0);
    if (maxVal > 0 && maxVal >= minVal) {
      priceRange = { min: minVal, max: maxVal };
    }
  }

  // Aggregate top technical attribute & option facets across scoped products
  const attrMap = new Map<
    string,
    { label: string; values: Map<string, { label: string; productIds: Set<string> }> }
  >();

  const recordAttr = (productId: string, rawKey: string, rawVal: string) => {
    const k = rawKey.trim();
    const v = rawVal.trim();
    if (!k || !v || k.length > 60 || v.length > 80) return;
    const normK = k.toLowerCase();
    const normV = v.toLowerCase();
    let group = attrMap.get(normK);
    if (!group) {
      group = { label: k, values: new Map() };
      attrMap.set(normK, group);
    }
    let bucket = group.values.get(normV);
    if (!bucket) {
      bucket = { label: v, productIds: new Set() };
      group.values.set(normV, bucket);
    }
    bucket.productIds.add(productId);
  };

  for (const rawDoc of attrDocs as RawDoc[]) {
    const pid = asId(rawDoc._id);
    if (!pid) continue;

    if (Array.isArray(rawDoc.attributes)) {
      for (const attr of rawDoc.attributes) {
        if (!attr || typeof attr !== 'object') continue;
        const a = attr as RawDoc;
        const k =
          asText(a.k, locale) ||
          asText(a.key, locale) ||
          asText(a.label, locale) ||
          asText(a.name, locale);
        const v =
          asText(a.v, locale) ||
          asText(a.value, locale);
        if (k && v) recordAttr(pid, k, v);
      }
    }

    if (Array.isArray(rawDoc.options)) {
      for (const opt of rawDoc.options) {
        if (!opt || typeof opt !== 'object') continue;
        const o = opt as RawDoc;
        const k =
          asText(o.title, locale) ||
          asText(o.name, locale) ||
          asText(o.code, locale);
        if (k && Array.isArray(o.values)) {
          for (const val of o.values) {
            const v = asText(val, locale);
            if (v) recordAttr(pid, k, v);
          }
        }
      }
    }
  }

  const attributeFacets: ProductAttributeFacet[] = Array.from(attrMap.values())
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
        key: group.label,
        label: group.label,
        options,
        totalCoverage,
      };
    })
    .filter((group) => group.options.length >= 2)
    .sort((a, b) => b.totalCoverage - a.totalCoverage || a.label.localeCompare(b.label))
    .slice(0, 5)
    .map(({ key, label, options }) => ({ key, label, options }));

  return { byCategoryId, byAvailability, priceRange, attributeFacets };
}

/**
 * Lightweight query returning only IDs of active products that have a configured `model3d.url`.
 * Used to render a subtle "3D" indicator on listing cards WITHOUT projecting or downloading 3D assets.
 */
export async function loadModel3dProductIdsFromMongo(): Promise<string[]> {
  const db = await getSiteMongoDb();
  const collName = await resolveCollection(db, ['products']);
  if (!collName) return [];

  const docs = await db
    .collection(collName)
    .find(
      {
        $and: [
          ACTIVE_NOT_DELETED_FILTER,
          { 'model3d.url': { $type: 'string', $ne: '' } },
        ],
      },
      { projection: { _id: 1, id: 1 } }
    )
    .limit(2000)
    .toArray();

  const ids: string[] = [];
  for (const doc of docs as RawDoc[]) {
    const id = asId(doc._id ?? doc.id);
    if (id) ids.push(id);
  }
  return ids;
}

export async function loadProductBySlugFromMongo(
  slug: string,
  locale: 'vi' | 'en'
): Promise<{
  product: PublicProduct | null;
  related: PublicProduct[];
  model3d?: PublicProductModel3DDTO;
}> {
  const db = await getSiteMongoDb();
  const collName = await resolveCollection(db, ['products']);
  const cleanSlug = slug.trim();
  if (!collName || !cleanSlug) {
    return { product: null, related: [] };
  }

  const slugClauses: Record<string, unknown>[] = [
    { slug: cleanSlug },
    { [`slug.${locale}`]: cleanSlug },
    { 'slug.vi': cleanSlug },
    { 'slug.en': cleanSlug },
    { 'slugIndex.value': cleanSlug },
  ];
  if (mongoose.Types.ObjectId.isValid(cleanSlug)) {
    slugClauses.push({ _id: new mongoose.Types.ObjectId(cleanSlug) });
  }

  const coll = db.collection(collName);
  const [rawDoc, categories] = await Promise.all([
    coll.findOne(
      {
        $and: [
          ACTIVE_NOT_DELETED_FILTER,
          {
            $or: [
              { status: { $in: ['active', 'published', 'out_of_stock'] } },
              { status: { $exists: false }, isActive: { $ne: false } },
            ],
          },
          { $or: slugClauses },
        ],
      },
      { projection: PRIVATE_FIELD_EXCLUSION }
    ),
    readCategoriesFromDb(db, locale),
  ]);

  if (!rawDoc) return { product: null, related: [] };

  const catNameById = new Map<string, string>(
    categories.map((c) => [c.id, c.name])
  );

  // Fetch up to 6 related items from same category first (excluding model3d on listing cards)
  const rawCategoryId = asId(
    (rawDoc as RawDoc).categoryId ??
      (Array.isArray((rawDoc as RawDoc).categories)
        ? ((rawDoc as RawDoc).categories as unknown[])[0]
        : (rawDoc as RawDoc).category)
  );

  const relatedRaw = (await coll
    .find(
      {
        $and: [
          ACTIVE_NOT_DELETED_FILTER,
          { _id: { $ne: rawDoc._id } },
          {
            $or: [
              { status: { $in: ['active', 'published', 'out_of_stock'] } },
              { status: { $exists: false }, isActive: { $ne: false } },
            ],
          },
          ...(rawCategoryId && rawCategoryId !== 'uncategorized'
            ? [buildCategoryFilter(rawCategoryId)]
            : []),
        ],
      },
      { projection: { ...PRIVATE_FIELD_EXCLUSION, model3d: 0 } }
    )
    .sort({ status: 1, updatedAt: -1 })
    .limit(6)
    .toArray()) as RawDoc[];

  const mediaSupplements = await loadProductMediaSupplements(
    db,
    [rawDoc as RawDoc, ...relatedRaw],
    locale,
    collName
  );

  const mainId = asId((rawDoc as RawDoc)._id ?? (rawDoc as RawDoc).id);
  const mapped = mapProductDoc(
    rawDoc as RawDoc,
    locale,
    catNameById,
    mediaSupplements.get(mainId)
  );
  if (!mapped) return { product: null, related: [] };

  const validatedProduct = parsePublicContract(PublicProductSchema, mapped);
  assertNoPrivatePublicFields(validatedProduct);

  const model3d = serializePublicProductModel3D(
    (rawDoc as RawDoc).model3d,
    validatedProduct.thumbnail
  );

  const related = relatedRaw
    .map((d) =>
      mapProductDoc(
        d,
        locale,
        catNameById,
        mediaSupplements.get(asId(d._id ?? d.id))
      )
    )
    .filter((p): p is PublicProduct => p !== null)
    .map((p) => {
      const parsed = parsePublicContract(PublicProductSchema, p);
      assertNoPrivatePublicFields(parsed);
      return parsed;
    });

  return { product: validatedProduct, related, ...(model3d ? { model3d } : {}) };
}

/**
 * Loads category thumbnails keyed by category ID and slug from `categories`,
 * `catalog_categories`, and `item_categories` so category cards display their
 * curated images even when the canonical `categories` collection omits media fields.
 */
export async function loadCategoryThumbnailsFromMongo(
  locale: 'vi' | 'en'
): Promise<Record<string, string>> {
  const db = await getSiteMongoDb();
  const colls: string[] = [];
  for (const candidate of [
    'categories',
    'catalog_categories',
    'item_categories',
  ]) {
    const resolved = await resolveCollection(db, [candidate]);
    if (resolved) colls.push(resolved);
  }
  if (colls.length === 0) return {};

  const projection = {
    _id: 1,
    legacyId: 1,
    slug: 1,
    key: 1,
    thumbnail: 1,
    thumbnailUrl: 1,
    image: 1,
    imageUrl: 1,
    banner: 1,
    gallery: 1,
  };

  const results = await Promise.all(
    colls.map(
      (collName) =>
        db
          .collection(collName)
          .find(ACTIVE_NOT_DELETED_FILTER, { projection })
          .limit(300)
          .toArray() as Promise<RawDoc[]>
    )
  );

  const map: Record<string, string> = {};
  const assign = (key: string, url: string) => {
    if (key && url && !map[key]) {
      map[key] = url;
    }
  };

  for (const docs of results) {
    for (const doc of docs) {
      const gallery = extractMediaGallery([doc.gallery], locale);
      const url = extractPrimaryThumbnail(
        [
          doc.thumbnail,
          doc.thumbnailUrl,
          doc.image,
          doc.imageUrl,
          doc.banner,
        ],
        gallery,
        locale
      );
      if (!url) continue;

      const id = asId(doc._id);
      const legacyId = asId(doc.legacyId);
      const slugVi = asText(doc.slug, 'vi');
      const slugEn = asText(doc.slug, 'en');
      const keyStr = typeof doc.key === 'string' ? doc.key.trim() : '';

      assign(id, url);
      assign(legacyId, url);
      assign(slugVi, url);
      assign(slugEn, url);
      assign(keyStr, url);
    }
  }

  return map;
}
