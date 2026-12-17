import 'server-only';
import type {
  PublicCategory,
  PublicMenuItem,
  PublicPostFormat,
} from '@tuanmjnh/tm-admin-contracts/public/v1';
import { resolveLocalized, sanitizePublicHref } from '@tuanmjnh/tm-core';
import { getSiteMongoDb } from '@/server/db/mongo';
import {
  extractMediaGallery,
  extractMediaUrl,
  extractPrimaryThumbnail,
  sanitizeMediaUrl,
} from '@/lib/media/extract-media';
import {
  PRIVATE_FIELD_EXCLUSION,
  getCollectionCandidates,
} from '@/server/db/collection-contracts';

export {
  PRIVATE_FIELD_EXCLUSION,
  extractMediaGallery,
  extractMediaUrl,
  extractPrimaryThumbnail,
  getCollectionCandidates,
  sanitizeMediaUrl,
};

export type NativeDb = Awaited<ReturnType<typeof getSiteMongoDb>>;
export type RawDoc = Record<string, unknown>;

const COLLECTION_CACHE_TTL_MS = 60_000;
const collectionNamesCache = new Map<
  string,
  { names: Set<string>; expiresAt: number }
>();

export const ACTIVE_NOT_DELETED_FILTER = {
  $and: [
    { $or: [{ deletedAt: { $exists: false } }, { deletedAt: null }] },
    { isDeleted: { $ne: true } },
  ],
};

async function getExistingCollectionNames(db: NativeDb): Promise<Set<string>> {
  const key = db.databaseName;
  const cached = collectionNamesCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.names;
  }

  const list = await db.listCollections({}, { nameOnly: true }).toArray();
  const names = new Set(list.map((c) => c.name));
  collectionNamesCache.set(key, {
    names,
    expiresAt: Date.now() + COLLECTION_CACHE_TTL_MS,
  });
  return names;
}

export async function resolveCollection(
  db: NativeDb,
  candidates: readonly string[]
): Promise<string | null> {
  const existing = await getExistingCollectionNames(db);
  for (const name of candidates) {
    if (existing.has(name)) return name;
  }
  return null;
}

export function asId(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'object' && 'toString' in value) {
    return String((value as { toString(): string }).toString());
  }
  return '';
}

export function asText(
  value: unknown,
  locale: 'vi' | 'en',
  fallback = ''
): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value.trim() || fallback;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (value instanceof Map) {
    const record: Record<string, string> = {};
    for (const [k, v] of value.entries()) {
      if (typeof k === 'string' && typeof v === 'string') {
        record[k] = v;
      }
    }
    return resolveLocalized(record, locale, 'vi', fallback);
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    const record: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'string') {
        record[k] = v;
      }
    }
    if (Object.keys(record).length > 0) {
      return resolveLocalized(record, locale, 'vi', fallback);
    }
  }
  return fallback;
}

export function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function asIsoDate(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

export function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const entry of value) {
    if (typeof entry === 'string' && entry.trim()) {
      out.push(entry.trim());
    } else if (entry && typeof entry === 'object') {
      const url = extractMediaUrl(entry);
      if (url) out.push(url);
    }
  }
  return out;
}

/**
 * Returns a safe non-empty media URL (`http(s)://...` or `/path/...`),
 * rejecting empty strings, bare `'/'`, `'#'`, and raw inline `<svg>` markup.
 */
export function asSafeMediaUrl(value: unknown): string {
  return sanitizeMediaUrl(value);
}

export function asSafeNavHref(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('<')) return '';
  const safe = sanitizePublicHref(trimmed);
  if (!safe || safe === '#') return '';
  return safe;
}

export function resolveAddressText(value: unknown, locale: 'vi' | 'en'): string {
  if (Array.isArray(value)) {
    const entries = value.filter(
      (item): item is RawDoc => Boolean(item) && typeof item === 'object'
    );
    const preferred =
      entries.find((e) => Boolean(e.isDefault)) ?? entries[0] ?? null;
    if (preferred) {
      return asText(preferred.address ?? preferred.fullAddress, locale, '');
    }
    return '';
  }
  return asText(value, locale, '');
}

export function normalizePostFormat(raw: unknown): PublicPostFormat {
  const s = String(raw ?? 'standard').toLowerCase();
  if (
    s === 'gallery' ||
    s === 'video' ||
    s === 'audio' ||
    s === 'quote' ||
    s === 'link' ||
    s === 'dynamic'
  ) {
    return s;
  }
  if (s === 'guide') return 'dynamic';
  return 'standard';
}

export function normalizePageTemplate(
  raw: unknown
): 'standard' | 'landing' | 'policy' | 'contact' {
  const s = String(raw ?? 'standard').toLowerCase();
  if (s === 'landing' || s === 'policy' || s === 'contact') return s;
  return 'standard';
}

export function normalizeMenuLocation(raw: unknown): 'header' | 'footer' | 'quick' {
  const s = String(raw ?? 'header').toLowerCase();
  if (s.includes('footer')) return 'footer';
  if (s.includes('quick') || s.includes('mobile') || s.includes('bottom')) {
    return 'quick';
  }
  return 'header';
}

export function normalizeLinkType(raw: unknown): 'internal' | 'category' | 'external' {
  const s = String(raw ?? 'internal').toLowerCase();
  if (s.includes('category')) return 'category';
  if (s === 'external') return 'external';
  return 'internal';
}

export function resolveSiteMenuLink(link: unknown): {
  href: string;
  linkType: 'internal' | 'category' | 'external';
} {
  if (typeof link === 'string') {
    return { href: asSafeNavHref(link) || '/', linkType: 'internal' };
  }
  if (!link || typeof link !== 'object') {
    return { href: '/', linkType: 'internal' };
  }

  const obj = link as RawDoc;
  const rawType = String(obj.type ?? 'internal').toLowerCase();
  const target = typeof obj.target === 'string' ? obj.target.trim() : '';

  if (rawType === 'product-category' && target) {
    return { href: `/categories/${encodeURIComponent(target)}`, linkType: 'category' };
  }
  if (rawType === 'category' && target) {
    return { href: '/articles', linkType: 'category' };
  }
  if (rawType === 'content' && target) {
    const slug = target.replace(/^\/?pages\//i, '').replace(/^\/+/, '');
    if (slug === 'gioi-thieu' || slug === 'about' || slug === 'about-us') {
      return { href: '/about', linkType: 'internal' };
    }
    if (slug === 'lien-he' || slug === 'contact' || slug === 'contact-us') {
      return { href: '/contact', linkType: 'internal' };
    }
    return { href: `/content/${encodeURIComponent(slug)}`, linkType: 'internal' };
  }
  if (rawType === 'url' && target) {
    if (target === '/tin-tuc' || target === '/blog' || target === '/news') {
      return { href: '/articles', linkType: 'internal' };
    }
    if (target === '/san-pham' || target === '/shop' || target === '/catalog') {
      return { href: '/products', linkType: 'internal' };
    }
    const safe = asSafeNavHref(target);
    return {
      href: safe || '/',
      linkType: /^https?:\/\//i.test(safe) ? 'external' : 'internal',
    };
  }

  const safe = asSafeNavHref(target || String(obj.href ?? obj.url ?? '/'));
  return {
    href: safe || '/',
    linkType: normalizeLinkType(rawType),
  };
}

export function normalizeDateFormat(
  raw: unknown
): 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY' | 'DD MMM YYYY' {
  const s = String(raw ?? '');
  if (
    s === 'DD/MM/YYYY' ||
    s === 'YYYY-MM-DD' ||
    s === 'MM/DD/YYYY' ||
    s === 'DD MMM YYYY'
  ) {
    return s;
  }
  return 'DD/MM/YYYY';
}

export function normalizeNumberFormat(
  raw: unknown,
  locale: 'vi' | 'en'
): 'vi-VN' | 'en-US' | 'de-DE' | 'ja-JP' {
  const s = String(raw ?? '');
  if (s === 'vi-VN' || s === 'en-US' || s === 'de-DE' || s === 'ja-JP') {
    return s;
  }
  return locale === 'en' ? 'en-US' : 'vi-VN';
}

export function normalizeUrlStrategy(
  raw: unknown
): 'prefix_except_default' | 'prefix_all' | 'query' {
  const s = String(raw ?? '');
  if (s === 'prefix_all' || s === 'query' || s === 'prefix_except_default') {
    return s;
  }
  return 'prefix_except_default';
}

export function normalizeStatusCode(raw: unknown): 301 | 302 | 307 | 308 {
  const n = asNumber(raw, 301);
  if (n === 301 || n === 302 || n === 307 || n === 308) return n;
  return 301;
}

export function extractSettingValue(docs: RawDoc[], keys: string[]): unknown {
  for (const doc of docs) {
    const docKey = typeof doc.key === 'string' ? doc.key : '';
    if (docKey && keys.includes(docKey)) {
      return doc.value ?? doc.data ?? doc;
    }
    for (const k of keys) {
      if (doc[k] !== undefined && doc[k] !== null) {
        return doc[k];
      }
    }
  }
  return undefined;
}

export async function readAllSettingDocs(db: NativeDb): Promise<RawDoc[]> {
  const collName = await resolveCollection(db, [
    'settings',
    'sitesettings',
    'site_settings',
    'systemsettings',
    'configs',
  ]);
  if (!collName) return [];
  return db
    .collection(collName)
    .find({}, { projection: PRIVATE_FIELD_EXCLUSION })
    .limit(100)
    .toArray();
}

export async function readCompanyDoc(db: NativeDb): Promise<RawDoc | null> {
  const collName = await resolveCollection(db, [
    'companies',
    'companyinfos',
    'company_info',
    'company',
  ]);
  if (!collName) return null;
  const doc = await db
    .collection(collName)
    .findOne({}, { projection: PRIVATE_FIELD_EXCLUSION });
  return (doc as RawDoc | null) ?? null;
}

export interface ActiveWebsitePromotion {
  id: string;
  code: string;
  name: string;
  discountType: 'percent' | 'fixed' | 'free_shipping';
  discountValue: number;
  minOrderValue: number;
  maxDiscount: number;
}

export function isPromoDocCurrentlyValid(promoDoc: RawDoc, now = Date.now()): boolean {
  const rawStart = promoDoc.startsAt ?? promoDoc.startDate;
  const rawEnd = promoDoc.endsAt ?? promoDoc.endDate;
  const startMs = rawStart ? new Date(String(rawStart)).getTime() : null;
  const endMs = rawEnd ? new Date(String(rawEnd)).getTime() : null;

  const withinWindow =
    (!startMs || Number.isNaN(startMs) || now >= startMs) &&
    (!endMs || Number.isNaN(endMs) || now <= endMs);
  if (!withinWindow) return false;

  const maxUses = Math.max(0, asNumber(promoDoc.maxUses, 0));
  const usedCount = Math.max(0, asNumber(promoDoc.usedCount, 0));
  return maxUses === 0 || usedCount < maxUses;
}

export async function readActiveWebsitePromotions(
  db: NativeDb,
  locale: 'vi' | 'en'
): Promise<ActiveWebsitePromotion[]> {
  const promoCollName = await resolveCollection(
    db,
    getCollectionCandidates('promotions')
  );
  if (!promoCollName) return [];

  const docs = (await db
    .collection(promoCollName)
    .find(
      {
        ...ACTIVE_NOT_DELETED_FILTER,
        status: 'active',
        channel: { $in: ['website', 'all'] },
      },
      { projection: PRIVATE_FIELD_EXCLUSION }
    )
    .sort({ updatedAt: -1, createdAt: -1 })
    .limit(20)
    .toArray()) as RawDoc[];

  const now = Date.now();
  const out: ActiveWebsitePromotion[] = [];
  for (const doc of docs) {
    if (!isPromoDocCurrentlyValid(doc, now)) continue;
    const rawType = String(doc.discountType ?? 'percent').toLowerCase();
    const discountType: ActiveWebsitePromotion['discountType'] =
      rawType === 'free_shipping'
        ? 'free_shipping'
        : rawType === 'fixed'
          ? 'fixed'
          : 'percent';
    const code = asText(doc.code, locale).toUpperCase();
    const name = asText(doc.name ?? doc.title, locale, code);
    if (!code && !name) continue;
    out.push({
      id: asId(doc._id ?? doc.id) || code || `promo-${out.length}`,
      code,
      name,
      discountType,
      discountValue: Math.max(0, asNumber(doc.discountValue, 0)),
      minOrderValue: Math.max(0, asNumber(doc.minOrderValue, 0)),
      maxDiscount: Math.max(0, asNumber(doc.maxDiscount, 0)),
    });
  }
  return out;
}

export interface StorefrontCommerceConfig {
  freeShippingThreshold: number | null;
  standardShippingFee: number;
}

export async function resolveStorefrontCommerceConfig(
  db: NativeDb,
  preloaded?: {
    settingDocs?: RawDoc[];
    activePromotions?: ActiveWebsitePromotion[];
  }
): Promise<StorefrontCommerceConfig> {
  const settingDocs = preloaded?.settingDocs ?? (await readAllSettingDocs(db));
  const siteSetting = (extractSettingValue(settingDocs, ['site']) ?? {}) as RawDoc;
  const shippingSetting = (extractSettingValue(settingDocs, [
    'shipping',
    'delivery',
    'commerce',
    'checkout',
    'storefront',
  ]) ??
    siteSetting.shipping ??
    siteSetting.commerce ??
    {}) as RawDoc;

  const rawFee =
    shippingSetting.standardShippingFee ??
    shippingSetting.shippingFee ??
    shippingSetting.defaultShippingFee ??
    shippingSetting.flatRate;
  const standardShippingFee = Math.max(0, asNumber(rawFee, 0));

  const freeShippingEnabled =
    shippingSetting.freeShippingEnabled !== false &&
    shippingSetting.freeShipping !== false;
  const rawThreshold =
    shippingSetting.freeShippingThreshold ??
    shippingSetting.freeShippingMinOrder ??
    shippingSetting.freeShipThreshold;
  const numericThreshold = asNumber(rawThreshold, 0);

  let freeShippingThreshold: number | null =
    freeShippingEnabled && numericThreshold > 0 ? numericThreshold : null;

  if (freeShippingThreshold === null && freeShippingEnabled) {
    const promos =
      preloaded?.activePromotions ??
      (await readActiveWebsitePromotions(db, 'vi'));
    const freeShipPromo = promos.find(
      (p) => p.discountType === 'free_shipping' && p.minOrderValue > 0
    );
    if (freeShipPromo) {
      freeShippingThreshold = freeShipPromo.minOrderValue;
    }
  }

  return {
    freeShippingThreshold,
    standardShippingFee,
  };
}

export function resolveCategoryEntry(
  doc: RawDoc,
  locale: 'vi' | 'en'
): { name: string; slug: string } {
  let name = asText(doc.name ?? doc.title, locale);
  let slug = asText(doc.slug, locale);

  // Support TM-Admin localized `locales: [{ locale, name, slug }]` format
  if ((!name || !slug) && Array.isArray(doc.locales)) {
    const rows = doc.locales.filter(
      (r): r is RawDoc => Boolean(r) && typeof r === 'object'
    );
    const preferred =
      rows.find((r) => r.locale === locale) ??
      rows.find((r) => r.locale === 'vi') ??
      rows[0];
    if (preferred) {
      if (!name) name = asText(preferred.name ?? preferred.title, locale);
      if (!slug) slug = asText(preferred.slug, locale);
    }
  }

  if (!slug && typeof doc.key === 'string') {
    slug = doc.key.trim();
  }

  return { name, slug };
}

export async function readCategoriesFromDb(
  db: NativeDb,
  locale: 'vi' | 'en'
): Promise<PublicCategory[]> {
  const collName = await resolveCollection(db, ['categories']);
  if (!collName) return [];

  const docs = await db
    .collection(collName)
    .find(
      {
        ...ACTIVE_NOT_DELETED_FILTER,
        status: { $nin: ['draft', 'archived', 'inactive', 'hidden'] },
        isActive: { $ne: false },
      },
      { projection: PRIVATE_FIELD_EXCLUSION }
    )
    .sort({ sortOrder: 1, order: 1, createdAt: 1 })
    .limit(200)
    .toArray();

  const result: PublicCategory[] = [];
  for (const doc of docs as RawDoc[]) {
    const id = asId(doc._id ?? doc.id);
    const { name, slug } = resolveCategoryEntry(doc, locale);
    if (!id || !name || !slug) continue;

    // Categories using `locales` array with `siteId` without explicit `type: 'product'`
    // can be editorial post categories if `key` matches content taxonomy, otherwise respect `type`.
    const rawType = String(doc.type ?? doc.kind ?? '').toLowerCase();
    const inferredPost =
      rawType === 'post' ||
      rawType === 'article' ||
      rawType === 'blog' ||
      (!rawType && Array.isArray(doc.locales) && !doc.name);
    const type: 'product' | 'post' = inferredPost ? 'post' : 'product';

    result.push({
      id,
      type,
      parentId: doc.parentId
        ? asId(doc.parentId)
        : doc.parent
          ? asId(doc.parent)
          : null,
      name,
      slug,
    });
  }
  return result;
}

export async function readMenusFromDb(
  db: NativeDb,
  locale: 'vi' | 'en'
): Promise<{
  header: PublicMenuItem[];
  footer: PublicMenuItem[];
  quick: PublicMenuItem[];
}> {
  const result: {
    header: PublicMenuItem[];
    footer: PublicMenuItem[];
    quick: PublicMenuItem[];
  } = {
    header: [],
    footer: [],
    quick: [],
  };

  // Strategy A (Preferred): TM-Admin public storefront `site_menus` collection
  const siteMenusColl = await resolveCollection(
    db,
    getCollectionCandidates('site_menus')
  );
  if (siteMenusColl) {
    const menus = (await db
      .collection(siteMenusColl)
      .find(ACTIVE_NOT_DELETED_FILTER, { projection: PRIVATE_FIELD_EXCLUSION })
      .limit(20)
      .toArray()) as RawDoc[];

    for (const menu of menus) {
      if (menu.active === false || menu.isActive === false) continue;
      const menuKey = String(
        menu.location ?? menu.key ?? menu.slug ?? ''
      ).toLowerCase();
      if (!menuKey) continue;

      let location: 'header' | 'footer' | 'quick' | null = null;
      if (menuKey === 'header' || menuKey === 'main' || menuKey === 'primary') {
        location = 'header';
      } else if (menuKey === 'footer') {
        location = 'footer';
      } else if (menuKey === 'quick' || menuKey === 'mobile') {
        location = 'quick';
      }
      if (!location || result[location].length > 0) continue;

      const menuId = asId(menu._id ?? menu.id) || location;
      const rawItems = Array.isArray(menu.items) ? (menu.items as RawDoc[]) : [];

      const flattenItems = (
        nodes: RawDoc[],
        parentId: string | null,
        prefix: string,
        depth = 0
      ) => {
        if (depth > 4) return;
        nodes.forEach((node, idx) => {
          if (node.active === false || node.isActive === false) return;
          const label = asText(node.label ?? node.title ?? node.name, locale);
          if (!label) return;
          const id = asId(node._id ?? node.id) || `${prefix}-${idx}`;
          const { href, linkType } = resolveSiteMenuLink(
            node.link ?? node.href ?? node.url
          );
          result[location!].push({
            id,
            menuId,
            location: location!,
            label,
            href,
            linkType,
            parentId,
            openInNewTab: Boolean(node.openInNewTab ?? node.target === '_blank'),
            sortOrder: asNumber(node.sortOrder ?? node.order, idx + 1),
          });
          if (Array.isArray(node.children) && node.children.length > 0) {
            flattenItems(node.children as RawDoc[], id, id, depth + 1);
          }
        });
      };

      flattenItems(rawItems, null, menuId);
    }
  }

  // Strategy B: Canonical TM-Admin `menugroups` + `menuitems` collections (from @tuanmjnh/tm-data-contracts)
  if (
    result.header.length === 0 ||
    result.footer.length === 0 ||
    result.quick.length === 0
  ) {
    const [groupsColl, itemsColl] = await Promise.all([
      resolveCollection(db, getCollectionCandidates('menugroups')),
      resolveCollection(db, getCollectionCandidates('menuitems')),
    ]);
    if (groupsColl && itemsColl) {
      const [groups, items] = await Promise.all([
        db
          .collection(groupsColl)
          .find(
            { ...ACTIVE_NOT_DELETED_FILTER, active: { $ne: false } },
            { projection: PRIVATE_FIELD_EXCLUSION }
          )
          .sort({ sortOrder: 1, createdAt: 1 })
          .limit(30)
          .toArray() as Promise<RawDoc[]>,
        db
          .collection(itemsColl)
          .find(
            { ...ACTIVE_NOT_DELETED_FILTER, active: { $ne: false } },
            { projection: PRIVATE_FIELD_EXCLUSION }
          )
          .sort({ sortOrder: 1, createdAt: 1 })
          .limit(300)
          .toArray() as Promise<RawDoc[]>,
      ]);

      const groupById = new Map<string, { id: string; location: 'header' | 'footer' | 'quick' }>();
      for (const g of groups) {
        const gid = asId(g._id ?? g.id);
        const rawLoc = String(g.location ?? g.slug ?? g.code ?? '').toLowerCase();
        if (!gid || rawLoc.includes('admin') || rawLoc.includes('sidebar')) continue;
        const loc = normalizeMenuLocation(rawLoc);
        groupById.set(gid, { id: gid, location: loc });
      }

      const itemsByLoc: Record<'header' | 'footer' | 'quick', PublicMenuItem[]> = {
        header: [],
        footer: [],
        quick: [],
      };

      for (const item of items) {
        const menuId = asId(item.menuId ?? item.groupId);
        const group = groupById.get(menuId);
        if (!group) continue;
        const label = asText(item.label ?? item.title ?? item.name, locale);
        const href = asSafeNavHref(
          asText(item.href ?? item.url ?? item.path, locale, '/')
        );
        if (!label || !href) continue;
        itemsByLoc[group.location].push({
          id: asId(item._id ?? item.id) || `${menuId}-${itemsByLoc[group.location].length}`,
          menuId: group.id,
          location: group.location,
          label,
          href,
          linkType: normalizeLinkType(item.linkType ?? item.type),
          parentId: item.parentId ? asId(item.parentId) : null,
          openInNewTab: Boolean(item.openInNewTab ?? item.target === '_blank'),
          sortOrder: asNumber(item.sortOrder ?? item.order, 0),
        });
      }

      for (const loc of ['header', 'footer', 'quick'] as const) {
        if (result[loc].length === 0 && itemsByLoc[loc].length > 0) {
          result[loc] = itemsByLoc[loc];
        }
      }
    }
  }

  // Strategy C: legacy `menus` collection with embedded `items` (skipping admin-only menus)
  if (result.header.length === 0 && result.footer.length === 0) {
    const menusColl = await resolveCollection(db, ['menus']);
    if (menusColl) {
      const menus = (await db
        .collection(menusColl)
        .find(
          {
            ...ACTIVE_NOT_DELETED_FILTER,
            isActive: { $ne: false },
          },
          { projection: PRIVATE_FIELD_EXCLUSION }
        )
        .limit(30)
        .toArray()) as RawDoc[];

      for (const menu of menus) {
        const rawLoc = String(
          menu.location ?? menu.position ?? menu.handle ?? menu.slug ?? ''
        ).toLowerCase();
        if (rawLoc.includes('admin') || rawLoc.includes('sidebar')) continue;
        const menuId = asId(menu._id ?? menu.id);
        const location = normalizeMenuLocation(rawLoc);
        const rawItems = Array.isArray(menu.items)
          ? (menu.items as RawDoc[])
          : [];
        rawItems.forEach((rawItem, idx) => {
          if (rawItem.active === false || rawItem.isActive === false) return;
          const label = asText(
            rawItem.label ?? rawItem.title ?? rawItem.name,
            locale
          );
          const href = asSafeNavHref(
            asText(rawItem.href ?? rawItem.url ?? rawItem.path, locale, '/')
          );
          if (!label || !href) return;
          result[location].push({
            id: asId(rawItem._id ?? rawItem.id) || `${menuId}-${idx}`,
            menuId: menuId || location,
            location,
            label,
            href,
            linkType: normalizeLinkType(rawItem.linkType ?? rawItem.type),
            parentId: rawItem.parentId ? asId(rawItem.parentId) : null,
            openInNewTab: Boolean(
              rawItem.openInNewTab ?? rawItem.target === '_blank'
            ),
            sortOrder: asNumber(rawItem.sortOrder ?? rawItem.order, idx + 1),
          });
        });
      }
    }
  }

  return result;
}
