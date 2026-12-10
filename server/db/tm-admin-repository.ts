import 'server-only';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  PublicBootstrapResponseSchema,
  PublicBrandingResponseSchema,
  PublicCreateInquiryRequestSchema,
  PublicCreateInquiryResponseSchema,
  PublicPagesResponseSchema,
  PublicPostsResponseSchema,
  PublicProductSchema,
  PublicProductsResponseSchema,
  PublicRedirectListResponseSchema,
  PublicRedirectLookupResponseSchema,
  assertNoPrivatePublicFields,
  parsePublicContract,
  type PublicBootstrapResponse,
  type PublicBrandingResponse,
  type PublicCategory,
  type PublicCreateInquiryInput,
  type PublicCreateInquiryResponse,
  type PublicMenuItem,
  type PublicPagesResponse,
  type PublicPostFormat,
  type PublicPostsResponse,
  type PublicProduct,
  type PublicProductsResponse,
  type PublicRedirectListResponse,
  type PublicRedirectLookupResponse,
  type PublicRedirectRule,
} from '@tuanmjnh/tm-admin-contracts/public/v1';
import {
  clampPagination,
  escapeRegExp,
  normalizeRedirectFromPath,
  normalizeRedirectToPath,
  removeVietnameseAccents,
  resolveLocalized,
  sanitizePublicHref,
} from '@tuanmjnh/tm-core';
import { resolvePublicTenantBranding } from '@/lib/branding/tenant-assets';
import { getServerEnv } from '@/lib/config/env';
import type {
  CompanyLocationDTO,
  PublicProductModel3DDTO,
} from '@/lib/api/schemas';
import { getSiteMongoDb } from '@/server/db/mongo';
import {
  PRIVATE_FIELD_EXCLUSION,
  getCollectionCandidates,
} from '@/server/db/collection-contracts';
import { serializeCompanyLocations } from '@/server/serializers/company-locations';
import { serializePublicProductModel3D } from '@/server/serializers/product-model3d';

type NativeDb = Awaited<ReturnType<typeof getSiteMongoDb>>;
type RawDoc = Record<string, unknown>;

const COLLECTION_CACHE_TTL_MS = 60_000;
const collectionNamesCache = new Map<
  string,
  { names: Set<string>; expiresAt: number }
>();

const ACTIVE_NOT_DELETED_FILTER = {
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

async function resolveCollection(
  db: NativeDb,
  candidates: readonly string[]
): Promise<string | null> {
  const existing = await getExistingCollectionNames(db);
  for (const name of candidates) {
    if (existing.has(name)) return name;
  }
  return null;
}

function asId(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'object' && 'toString' in value) {
    return String((value as { toString(): string }).toString());
  }
  return '';
}

function asText(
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

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function asIsoDate(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const entry of value) {
    if (typeof entry === 'string' && entry.trim()) {
      out.push(entry.trim());
    } else if (entry && typeof entry === 'object' && 'url' in entry) {
      const url = (entry as { url?: unknown }).url;
      if (typeof url === 'string' && url.trim()) out.push(url.trim());
    }
  }
  return out;
}

/**
 * Returns a safe non-empty media URL (`http(s)://...` or `/path/...`),
 * rejecting empty strings, bare `'/'`, `'#'`, and raw inline `<svg>` markup.
 */
function asSafeMediaUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('<')) return '';
  const safe = sanitizePublicHref(trimmed);
  if (!safe || safe === '#' || safe === '/') return '';
  return safe;
}

function asSafeNavHref(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('<')) return '';
  const safe = sanitizePublicHref(trimmed);
  if (!safe || safe === '#') return '';
  return safe;
}

function resolveAddressText(value: unknown, locale: 'vi' | 'en'): string {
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

function normalizePostFormat(raw: unknown): PublicPostFormat {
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

function normalizePageTemplate(
  raw: unknown
): 'standard' | 'landing' | 'policy' | 'contact' {
  const s = String(raw ?? 'standard').toLowerCase();
  if (s === 'landing' || s === 'policy' || s === 'contact') return s;
  return 'standard';
}

function normalizeMenuLocation(raw: unknown): 'header' | 'footer' | 'quick' {
  const s = String(raw ?? 'header').toLowerCase();
  if (s.includes('footer')) return 'footer';
  if (s.includes('quick') || s.includes('mobile') || s.includes('bottom')) {
    return 'quick';
  }
  return 'header';
}

function normalizeLinkType(raw: unknown): 'internal' | 'category' | 'external' {
  const s = String(raw ?? 'internal').toLowerCase();
  if (s.includes('category')) return 'category';
  if (s === 'external') return 'external';
  return 'internal';
}

function resolveSiteMenuLink(link: unknown): {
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

function normalizeDateFormat(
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

function normalizeNumberFormat(
  raw: unknown,
  locale: 'vi' | 'en'
): 'vi-VN' | 'en-US' | 'de-DE' | 'ja-JP' {
  const s = String(raw ?? '');
  if (s === 'vi-VN' || s === 'en-US' || s === 'de-DE' || s === 'ja-JP') {
    return s;
  }
  return locale === 'en' ? 'en-US' : 'vi-VN';
}

function normalizeUrlStrategy(
  raw: unknown
): 'prefix_except_default' | 'prefix_all' | 'query' {
  const s = String(raw ?? '');
  if (s === 'prefix_all' || s === 'query' || s === 'prefix_except_default') {
    return s;
  }
  return 'prefix_except_default';
}

function normalizeStatusCode(raw: unknown): 301 | 302 | 307 | 308 {
  const n = asNumber(raw, 301);
  if (n === 301 || n === 302 || n === 307 || n === 308) return n;
  return 301;
}

function extractSettingValue(docs: RawDoc[], keys: string[]): unknown {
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

async function readAllSettingDocs(db: NativeDb): Promise<RawDoc[]> {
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

async function readCompanyDoc(db: NativeDb): Promise<RawDoc | null> {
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

function resolveCategoryEntry(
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

async function readCategoriesFromDb(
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

async function readMenusFromDb(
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

export async function loadBootstrapFromMongo(
  locale: 'vi' | 'en'
): Promise<PublicBootstrapResponse> {
  const db = await getSiteMongoDb();
  const [settingDocs, companyDoc, categories, menus] = await Promise.all([
    readAllSettingDocs(db),
    readCompanyDoc(db),
    readCategoriesFromDb(db, locale),
    readMenusFromDb(db, locale),
  ]);

  const companySetting = (extractSettingValue(settingDocs, [
    'company',
    'companyInfo',
  ]) ?? null) as RawDoc | null;

  const seoSetting = (extractSettingValue(settingDocs, ['seo', 'siteSeo']) ??
    {}) as RawDoc;
  const siteSetting = (extractSettingValue(settingDocs, ['site']) ??
    {}) as RawDoc;
  const localizationSetting = (extractSettingValue(settingDocs, [
    'localization',
    'i18n',
  ]) ?? {}) as RawDoc;
  const dateTimeSetting = (extractSettingValue(settingDocs, [
    'dateTime',
    'datetime',
  ]) ?? {}) as RawDoc;
  const currencySetting = (extractSettingValue(settingDocs, [
    'currency',
    'pricing',
  ]) ?? {}) as RawDoc;

  const langColl = await resolveCollection(db, ['languages', 'locales']);
  const langDocs = langColl
    ? ((await db
        .collection(langColl)
        .find({ isActive: { $ne: false } }, { projection: PRIVATE_FIELD_EXCLUSION })
        .limit(20)
        .toArray()) as RawDoc[])
    : [];

  const languages =
    langDocs.length > 0
      ? langDocs
          .map((l) => ({
            code: asText(l.code, locale),
            name: asText(l.name, locale, asText(l.code, locale)),
            nativeName: asText(
              l.nativeName ?? l.name,
              locale,
              asText(l.code, locale)
            ),
            isDefault: Boolean(l.isDefault),
          }))
          .filter((l) => Boolean(l.code))
      : [
          {
            code: 'vi',
            name: 'Vietnamese',
            nativeName: 'Tiếng Việt',
            isDefault: true,
          },
          {
            code: 'en',
            name: 'English',
            nativeName: 'English',
            isDefault: false,
          },
        ];

  const defaultLocale =
    languages.find((l) => l.isDefault)?.code ||
    asText(localizationSetting.defaultLocale, locale, 'vi');

  // Merge rich `companies` document + `settings.company` gracefully
  const brandName =
    asText(companyDoc?.shortName ?? companyDoc?.brandName, locale) ||
    asText(companySetting?.brandName ?? companySetting?.shortName, locale) ||
    asText(seoSetting.siteShortName, locale) ||
    'TM-Site';

  const legalName =
    asText(companyDoc?.name ?? companyDoc?.companyName, locale) ||
    asText(
      companySetting?.names ??
        companySetting?.legalName ??
        companySetting?.companyName ??
        companySetting?.name,
      locale
    ) ||
    brandName;

  const companyAbout =
    asText(companyDoc?.desc ?? companyDoc?.about ?? companyDoc?.slogan, locale) ||
    asText(companySetting?.about ?? seoSetting.defaultDescription, locale, '');

  const companyEmail =
    asText(companyDoc?.email, locale) ||
    asText(companySetting?.email, locale, 'hello@tm-site.example');

  const companyPhone =
    asText(companyDoc?.hotline ?? companyDoc?.phone, locale) ||
    asText(companySetting?.hotline ?? companySetting?.phone, locale, '');

  const normalizedLocations = serializeCompanyLocations(companyDoc, locale, {
    fallbackPhone: companyPhone || undefined,
    fallbackEmail: companyEmail || undefined,
  });

  const companyAddress =
    normalizedLocations[0]?.address ||
    resolveAddressText(companyDoc?.addresses, locale) ||
    resolveAddressText(companyDoc?.address, locale) ||
    resolveAddressText(companySetting?.address, locale);

  const companyWebsite =
    asSafeNavHref(companyDoc?.website ?? siteSetting.websiteUrl) || undefined;

  const companyLogo = asSafeMediaUrl(companyDoc?.logo ?? companySetting?.logo);

  const company =
    companyDoc || companySetting
      ? {
          companyName: legalName,
          brandName,
          email: companyEmail,
          phone: companyPhone,
          address: companyAddress,
          about: companyAbout,
          website: companyWebsite,
          hotline:
            asText(companyDoc?.hotline ?? companySetting?.hotline, locale) ||
            undefined,
          logo: companyLogo || undefined,
        }
      : null;

  const rawCurrencies = Array.isArray(currencySetting.currencies)
    ? (currencySetting.currencies as RawDoc[])
    : [];
  const currencies =
    rawCurrencies.length > 0
      ? rawCurrencies
          .map((c) => ({
            code: asText(c.code, locale, 'VND'),
            name: asText(c.name, locale, asText(c.code, locale, 'VND')),
            symbol: asText(c.symbol, locale, '₫'),
            exchangeRate: Math.max(0.0001, asNumber(c.exchangeRate, 1)),
            decimalPlaces: (asNumber(c.decimalPlaces, 0) === 2 ? 2 : 0) as 0 | 2,
          }))
          .filter((c) => Boolean(c.code))
      : [
          {
            code: 'VND',
            name: 'Vietnamese Dong',
            symbol: '₫',
            exchangeRate: 1,
            decimalPlaces: 0 as const,
          },
        ];

  const payload = {
    locale,
    defaultLocale,
    languages,
    company,
    seo: {
      titleTemplate: asText(seoSetting.titleTemplate, locale, `%s — ${brandName}`),
      siteShortName: asText(seoSetting.siteShortName, locale, brandName),
    },
    localization: {
      fallbackLocale: asText(localizationSetting.fallbackLocale, locale, 'vi'),
      autoDetectLocale: Boolean(localizationSetting.autoDetectLocale),
      urlStrategy: normalizeUrlStrategy(localizationSetting.urlStrategy),
      country: asText(localizationSetting.country, locale, 'VN'),
      measurementUnit: (localizationSetting.measurementUnit === 'imperial'
        ? 'imperial'
        : 'metric') as 'metric' | 'imperial',
    },
    dateTime: {
      timezone: asText(dateTimeSetting.timezone, locale, 'Asia/Ho_Chi_Minh'),
      dateFormat: normalizeDateFormat(dateTimeSetting.dateFormat),
      timeFormat: (dateTimeSetting.timeFormat === '12h' ? '12h' : '24h') as
        | '24h'
        | '12h',
      firstDayOfWeek: (dateTimeSetting.firstDayOfWeek === 'sunday'
        ? 'sunday'
        : 'monday') as 'monday' | 'sunday',
      numberFormat: normalizeNumberFormat(dateTimeSetting.numberFormat, locale),
    },
    currency: {
      baseCurrency: asText(currencySetting.baseCurrency, locale, 'VND'),
      currencyPosition: (currencySetting.currencyPosition === 'prefix'
        ? 'prefix'
        : 'suffix') as 'suffix' | 'prefix',
      currencySpace:
        currencySetting.currencySpace === undefined
          ? true
          : Boolean(currencySetting.currencySpace),
      decimalPlaces: (asNumber(currencySetting.decimalPlaces, 0) === 2
        ? 2
        : 0) as 0 | 2,
      taxEnabled: Boolean(currencySetting.taxEnabled),
      taxRate: Math.max(0, asNumber(currencySetting.taxRate, 0)),
      taxInclusive:
        currencySetting.taxInclusive === undefined
          ? true
          : Boolean(currencySetting.taxInclusive),
      currencies,
    },
    menus,
    categories,
  };

  const parsed = parsePublicContract(PublicBootstrapResponseSchema, payload);
  assertNoPrivatePublicFields(parsed);
  return parsed;
}

export async function loadBrandingFromMongo(
  locale: 'vi' | 'en'
): Promise<PublicBrandingResponse | null> {
  const db = await getSiteMongoDb();
  const env = getServerEnv();
  const tenantCode = env.mongo?.tenantCode || 'tm-site';
  const publicTenant = resolvePublicTenantBranding(tenantCode);

  const collName = await resolveCollection(db, [
    'brandings',
    'brandkits',
    'tenants',
  ]);
  const doc = collName
    ? ((await db
        .collection(collName)
        .findOne(
          {
            $or: [{ tenantCode }, { code: tenantCode }, { isDefault: true }],
          },
          { projection: PRIVATE_FIELD_EXCLUSION }
        )
        .then(async (found) =>
          found ??
          (await db
            .collection(collName)
            .findOne({}, { projection: PRIVATE_FIELD_EXCLUSION }))
        )) as RawDoc | null)
    : null;

  // Fallback to `companies` doc so real slogan/name/description populate branding cleanly
  const companyDoc = !doc ? await readCompanyDoc(db) : null;
  if (!doc && !companyDoc) return null;

  const source = doc ?? companyDoc ?? {};
  const brandRaw = ((source.brand ?? source) as RawDoc) || {};
  const assetsRaw = ((source.assets ?? {}) as RawDoc) || {};
  const name =
    asText(brandRaw.shortName ?? brandRaw.name, locale) ||
    publicTenant.brand.name;

  const payload = {
    version: 'v1' as const,
    tenantCode: asText(source.tenantCode ?? source.code, locale, tenantCode),
    brand: {
      name,
      shortName: asText(
        brandRaw.shortName,
        locale,
        name.slice(0, 16) || publicTenant.brand.shortName
      ),
      tagline: asText(
        brandRaw.tagline ?? brandRaw.slogan,
        locale,
        publicTenant.brand.tagline
      ),
      description: asText(
        brandRaw.description ?? brandRaw.desc,
        locale,
        publicTenant.brand.description
      ),
      primaryColor: asText(
        brandRaw.primaryColor,
        locale,
        publicTenant.brand.primaryColor
      ),
      accentColor: asText(
        brandRaw.accentColor,
        locale,
        publicTenant.brand.accentColor
      ),
      backgroundColor: asText(
        brandRaw.backgroundColor,
        locale,
        publicTenant.brand.backgroundColor
      ),
      themeColor: asText(
        brandRaw.themeColor,
        locale,
        publicTenant.brand.themeColor
      ),
      gradientFrom: asText(
        brandRaw.gradientFrom,
        locale,
        publicTenant.brand.gradientFrom
      ),
      gradientTo: asText(
        brandRaw.gradientTo,
        locale,
        publicTenant.brand.gradientTo
      ),
      monogram: asText(
        brandRaw.monogram,
        locale,
        publicTenant.brand.monogram
      ),
    },
    assets: {
      logo:
        asSafeMediaUrl(assetsRaw.logo ?? source.logo) ||
        publicTenant.assets.logo,
      appleTouchIcon:
        asSafeMediaUrl(assetsRaw.appleTouchIcon) ||
        publicTenant.assets.appleTouchIcon,
      pwa192: asSafeMediaUrl(assetsRaw.pwa192) || publicTenant.assets.pwa192,
      pwa384: asSafeMediaUrl(assetsRaw.pwa384) || publicTenant.assets.pwa384,
      pwa512: asSafeMediaUrl(assetsRaw.pwa512) || publicTenant.assets.pwa512,
      pwaMaskable192:
        asSafeMediaUrl(assetsRaw.pwaMaskable192) ||
        publicTenant.assets.pwaMaskable192,
      pwaMaskable512:
        asSafeMediaUrl(assetsRaw.pwaMaskable512) ||
        publicTenant.assets.pwaMaskable512,
    },
  };

  const parsed = parsePublicContract(PublicBrandingResponseSchema, payload);
  assertNoPrivatePublicFields(parsed);
  return parsed;
}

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

function mapProductDoc(
  doc: RawDoc,
  locale: 'vi' | 'en',
  catNameById: Map<string, string>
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

  const gallery = asStringArray(doc.gallery ?? doc.images)
    .map((u) => asSafeMediaUrl(u))
    .filter(Boolean);
  const thumbnail =
    asSafeMediaUrl(
      asText(doc.thumbnail ?? doc.image ?? doc.coverImage, locale)
    ) ||
    gallery[0] ||
    '';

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
      thumbnail: asSafeMediaUrl(v.thumbnail ?? v.image) || thumbnail,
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

  if (typeof options.q === 'string' && options.q.trim()) {
    const tokens = removeVietnameseAccents(options.q.trim().slice(0, 80))
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 6);

    const buildAccentInsensitiveRegex = (token: string): RegExp => {
      const vietCharMap: Record<string, string> = {
        a: '[aàáảãạăằắẳẵặâầấẩẫậ]',
        e: '[eèéẻẽẹêềếểễệ]',
        i: '[iìíỉĩị]',
        o: '[oòóỏõọôồốổỗộơờớởỡợ]',
        u: '[uùúủũụưừứửữự]',
        y: '[yỳýỷỹỵ]',
        d: '[dđ]',
      };
      const pattern = Array.from(token)
        .map((ch) => vietCharMap[ch] ?? escapeRegExp(ch))
        .join('');
      return new RegExp(pattern, 'i');
    };

    for (const token of tokens) {
      const safeRegex = buildAccentInsensitiveRegex(token);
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

  const items: PublicProduct[] = [];
  for (const doc of rawDocs as RawDoc[]) {
    const mapped = mapProductDoc(doc, locale, catNameById);
    if (mapped) items.push(mapped);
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

export async function loadProductFacetsFromMongo(): Promise<{
  byCategoryId: Record<string, number>;
  byAvailability: Record<string, number>;
}> {
  const db = await getSiteMongoDb();
  const collName = await resolveCollection(db, ['products']);
  if (!collName) {
    return { byCategoryId: {}, byAvailability: {} };
  }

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

  const [catAgg, availAgg] = await Promise.all([
    db
      .collection(collName)
      .aggregate([
        { $match: baseMatch },
        { $group: { _id: '$categoryId', count: { $sum: 1 } } },
      ])
      .toArray(),
    db
      .collection(collName)
      .aggregate([
        { $match: baseMatch },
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

  return { byCategoryId, byAvailability };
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
  const mapped = mapProductDoc(rawDoc as RawDoc, locale, catNameById);
  if (!mapped) return { product: null, related: [] };

  const validatedProduct = parsePublicContract(PublicProductSchema, mapped);
  assertNoPrivatePublicFields(validatedProduct);

  const model3d = serializePublicProductModel3D(
    (rawDoc as RawDoc).model3d,
    validatedProduct.thumbnail
  );

  // Fetch up to 6 related items from same category first (excluding model3d on listing cards)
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
          ...(validatedProduct.categoryId &&
          validatedProduct.categoryId !== 'uncategorized'
            ? [buildCategoryFilter(validatedProduct.categoryId)]
            : []),
        ],
      },
      { projection: { ...PRIVATE_FIELD_EXCLUSION, model3d: 0 } }
    )
    .sort({ status: 1, updatedAt: -1 })
    .limit(6)
    .toArray()) as RawDoc[];

  const related = relatedRaw
    .map((d) => mapProductDoc(d, locale, catNameById))
    .filter((p): p is PublicProduct => p !== null)
    .map((p) => {
      const parsed = parsePublicContract(PublicProductSchema, p);
      assertNoPrivatePublicFields(parsed);
      return parsed;
    });

  return { product: validatedProduct, related, ...(model3d ? { model3d } : {}) };
}

export async function loadPostsFromMongo(options: {
  locale: 'vi' | 'en';
  slug?: string;
  page?: number;
  limit?: number;
}): Promise<PublicPostsResponse> {
  const db = await getSiteMongoDb();
  const { locale } = options;
  const clamped = clampPagination({
    page: options.page,
    limit: options.limit,
    defaultLimit: 20,
    maxLimit: 50,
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

  const andClauses: Record<string, unknown>[] = [
    ACTIVE_NOT_DELETED_FILTER,
    {
      $or: [
        { status: { $in: ['published', 'active'] } },
        { isPublished: true },
      ],
    },
  ];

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

  const filter = { $and: andClauses };
  const coll = db.collection(collName);

  const [total, rawDocs] = await Promise.all([
    coll.countDocuments(filter),
    coll
      .find(filter, { projection: PRIVATE_FIELD_EXCLUSION })
      .sort({ publishedAt: -1, updatedAt: -1, createdAt: -1 })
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

      const gallery = asStringArray(doc.gallery ?? doc.images)
        .map((u) => asSafeMediaUrl(u))
        .filter(Boolean);
      const thumbnail =
        asSafeMediaUrl(
          asText(doc.thumbnail ?? doc.coverImage ?? doc.image, locale)
        ) ||
        gallery[0] ||
        '';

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

export async function submitInquiryToMongo(
  input: PublicCreateInquiryInput,
  requestId: string
): Promise<PublicCreateInquiryResponse> {
  const validated = PublicCreateInquiryRequestSchema.parse(input);
  const db = await getSiteMongoDb(requestId);
  const collName =
    (await resolveCollection(db, ['inquiries', 'contacts', 'leads'])) ??
    'inquiries';

  const now = new Date();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const ticketCode = `TM-${now.getUTCFullYear().toString().slice(-2)}${String(
    now.getUTCMonth() + 1
  ).padStart(2, '0')}-${suffix}`;

  await db.collection(collName).insertOne({
    ticketCode,
    type: validated.type,
    customerName: validated.customerName,
    phone: validated.phone,
    email: validated.email,
    company: validated.company,
    subject: validated.subject,
    message: validated.message,
    status: 'new',
    source: 'tm-site',
    requestId,
    createdAt: now,
    updatedAt: now,
  });

  const parsed = parsePublicContract(PublicCreateInquiryResponseSchema, {
    ok: true as const,
    ticketCode,
    status: 'new' as const,
    createdAt: now.toISOString(),
  });
  assertNoPrivatePublicFields(parsed);
  return parsed;
}

export interface MongoPublicOrderResult {
  orderCode: string;
  status: 'pending' | 'confirmed' | 'shipping' | 'delivered' | 'cancelled';
  paymentStatus: 'unpaid' | 'paid' | 'refunded';
  paymentMethod: 'cod' | 'bank_transfer';
  customerName: string;
  shippingCity: string;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  total: number;
  currency: string;
  createdAtIso: string;
  items: {
    name: string;
    sku: string;
    variantLabel: string;
    quantity: number;
    unitPrice: number;
  }[];
}

function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('84') && digits.length >= 10) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

function mapOrderStatus(raw: unknown): MongoPublicOrderResult['status'] {
  const s = String(raw ?? '').toLowerCase();
  if (s === 'confirmed' || s === 'processing') return 'confirmed';
  if (s === 'shipping' || s === 'shipped' || s === 'in_transit') return 'shipping';
  if (s === 'delivered' || s === 'completed') return 'delivered';
  if (s === 'cancelled' || s === 'canceled') return 'cancelled';
  return 'pending';
}

function mapOrderPaymentStatus(
  raw: unknown
): MongoPublicOrderResult['paymentStatus'] {
  const s = String(raw ?? '').toLowerCase();
  if (s === 'paid' || s === 'settled') return 'paid';
  if (s === 'refunded') return 'refunded';
  return 'unpaid';
}

export async function findPublicOrderInMongo(
  orderCode: string,
  phone: string
): Promise<MongoPublicOrderResult | null> {
  const db = await getSiteMongoDb();
  const collName = await resolveCollection(db, ['orders']);
  if (!collName) return null;

  const cleanCode = orderCode.trim().toUpperCase();
  const targetPhone = normalizePhoneDigits(phone);
  if (!cleanCode || targetPhone.length < 7) return null;

  const doc = (await db.collection(collName).findOne(
    {
      $or: [{ orderCode: cleanCode }, { code: cleanCode }],
    },
    { projection: PRIVATE_FIELD_EXCLUSION }
  )) as RawDoc | null;

  if (!doc) return null;

  const shippingAddr = (doc.shippingAddress ?? {}) as RawDoc;
  const customerObj = (doc.customer ?? {}) as RawDoc;
  const candidatePhones = [
    doc.customerPhone,
    doc.phone,
    shippingAddr.phone,
    customerObj.phone,
  ]
    .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    .map(normalizePhoneDigits);

  // Strict match required before returning any order data
  if (!candidatePhones.some((p) => p === targetPhone)) {
    return null;
  }

  const rawItems = Array.isArray(doc.items) ? (doc.items as RawDoc[]) : [];
  const total = Math.max(0, asNumber(doc.total ?? doc.grandTotal, 0));

  return {
    orderCode: asText(doc.orderCode ?? doc.code, 'vi', cleanCode),
    status: mapOrderStatus(doc.status),
    paymentStatus: mapOrderPaymentStatus(doc.paymentStatus),
    paymentMethod:
      doc.paymentMethod === 'bank_transfer' ? 'bank_transfer' : 'cod',
    customerName: asText(
      doc.customerName ?? shippingAddr.fullName ?? customerObj.name,
      'vi',
      ''
    ),
    shippingCity: asText(
      doc.shippingCity ?? shippingAddr.city ?? shippingAddr.province,
      'vi',
      ''
    ),
    subtotal: Math.max(0, asNumber(doc.subtotal, total)),
    shippingFee: Math.max(0, asNumber(doc.shippingFee, 0)),
    discountAmount: Math.max(0, asNumber(doc.discountAmount, 0)),
    total,
    currency: asText(doc.currency, 'vi', 'VND'),
    createdAtIso: asIsoDate(doc.createdAt),
    items: rawItems.slice(0, 30).map((it) => ({
      name: asText(it.name ?? it.productName, 'vi', ''),
      sku: asText(it.sku, 'vi', ''),
      variantLabel: asText(it.variantLabel ?? it.variantName, 'vi', ''),
      quantity: Math.max(1, asNumber(it.quantity ?? it.qty, 1)),
      unitPrice: Math.max(0, asNumber(it.unitPrice ?? it.price, 0)),
    })),
  };
}

export interface CompanyShowcaseData {
  slogan?: string;
  bannerUrl?: string;
  openingHours?: string;
  website?: string;
  locations: CompanyLocationDTO[];
  gallery: {
    url: string;
    title: string;
    badge?: string;
    href?: string;
  }[];
  social: {
    facebook?: string;
    zalo?: string;
    youtube?: string;
    instagram?: string;
  };
}

export async function loadCompanyShowcaseFromMongo(
  locale: 'vi' | 'en'
): Promise<CompanyShowcaseData | null> {
  const db = await getSiteMongoDb();
  const [companyDoc, settingDocs] = await Promise.all([
    readCompanyDoc(db),
    readAllSettingDocs(db),
  ]);

  if (!companyDoc && settingDocs.length === 0) return null;

  const siteSetting = (extractSettingValue(settingDocs, ['site']) ??
    {}) as RawDoc;
  const companySetting = (extractSettingValue(settingDocs, [
    'company',
    'companyInfo',
  ]) ?? null) as RawDoc | null;
  const socialRaw = (siteSetting.social ?? companyDoc?.social ?? {}) as RawDoc;

  const rawGallery = Array.isArray(companyDoc?.gallery)
    ? (companyDoc.gallery as RawDoc[])
    : [];

  const gallery = rawGallery
    .map((item) => {
      const url = asSafeMediaUrl(item.url ?? item.image);
      if (!url) return null;
      const title = asText(item.title ?? item.caption, locale, '');
      const badge = asText(item.badge ?? item.tag, locale, '') || undefined;
      const href = asSafeNavHref(item.link ?? item.href) || undefined;
      return { url, title, badge, href };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .slice(0, 6);

  const locations = serializeCompanyLocations(
    companyDoc ?? companySetting,
    locale,
    {
      fallbackPhone:
        asText(
          companyDoc?.hotline ??
            companyDoc?.phone ??
            companySetting?.hotline ??
            companySetting?.phone,
          locale
        ) || undefined,
      fallbackEmail:
        asText(companyDoc?.email ?? companySetting?.email, locale) || undefined,
    }
  );

  return {
    slogan: asText(companyDoc?.slogan, locale) || undefined,
    bannerUrl: asSafeMediaUrl(companyDoc?.banner) || undefined,
    openingHours:
      asText(siteSetting.openingHours ?? companyDoc?.openingHours, locale) ||
      undefined,
    website:
      asSafeNavHref(companyDoc?.website ?? siteSetting.websiteUrl) || undefined,
    locations,
    gallery,
    social: {
      facebook: asSafeNavHref(socialRaw.facebook) || undefined,
      zalo: asSafeNavHref(socialRaw.zalo) || undefined,
      youtube: asSafeNavHref(socialRaw.youtube) || undefined,
      instagram: asSafeNavHref(socialRaw.instagram) || undefined,
    },
  };
}

export interface CreatePublicOrderInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  note?: string;
  paymentMethod: 'cod' | 'bank_transfer';
  promoCode?: string;
  userId?: string;
  idempotencyKey?: string;
  items: {
    productId: string;
    sku?: string;
    variantLabel?: string;
    quantity: number;
  }[];
}

export interface OrderPreviewResult {
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  total: number;
  currency: string;
  appliedPromo: string;
  promoSource: 'promotions' | 'none';
  itemCount: number;
  items: {
    productId: string;
    name: string;
    productName: string;
    sku: string;
    variantLabel: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
}

export interface CreatedPublicOrder {
  id: string;
  orderCode: string;
  status: 'pending';
  paymentStatus: 'unpaid';
  paymentMethod: 'cod' | 'bank_transfer';
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  note: string;
  promoCode: string;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  total: number;
  currency: string;
  itemCount: number;
  createdAtIso: string;
  items: {
    productId: string;
    name: string;
    sku: string;
    variantLabel: string;
    quantity: number;
    unitPrice: number;
  }[];
}

const PUBLIC_FREE_SHIPPING_THRESHOLD = 3_000_000;
const PUBLIC_STANDARD_SHIPPING_FEE = 45_000;

async function resolvePromotionDiscountFromMongo(
  db: NativeDb,
  rawCode: string | undefined,
  subtotal: number
): Promise<{
  appliedPromo: string;
  discountAmount: number;
  freeShipping: boolean;
  promoSource: 'promotions' | 'none';
}> {
  const code = (rawCode ?? '').trim().toUpperCase();
  if (!code || subtotal <= 0) {
    return {
      appliedPromo: '',
      discountAmount: 0,
      freeShipping: false,
      promoSource: 'none',
    };
  }

  const promoCollName = await resolveCollection(
    db,
    getCollectionCandidates('promotions')
  );
  if (promoCollName) {
    const promoDoc = (await db.collection(promoCollName).findOne(
      {
        code,
        status: 'active',
        channel: { $in: ['website', 'all'] },
      },
      { projection: PRIVATE_FIELD_EXCLUSION }
    )) as RawDoc | null;

    if (promoDoc) {
      const now = Date.now();
      const startDate = promoDoc.startDate ? new Date(String(promoDoc.startDate)).getTime() : null;
      const endDate = promoDoc.endDate ? new Date(String(promoDoc.endDate)).getTime() : null;
      const withinWindow =
        (!startDate || Number.isNaN(startDate) || now >= startDate) &&
        (!endDate || Number.isNaN(endDate) || now <= endDate);

      const minOrderValue = Math.max(0, asNumber(promoDoc.minOrderValue, 0));
      const maxUses = Math.max(0, asNumber(promoDoc.maxUses, 0));
      const usedCount = Math.max(0, asNumber(promoDoc.usedCount, 0));
      const hasRemainingUses = maxUses === 0 || usedCount < maxUses;

      if (withinWindow && subtotal >= minOrderValue && hasRemainingUses) {
        const discountType = String(promoDoc.discountType ?? 'percent');
        const discountValue = Math.max(0, asNumber(promoDoc.discountValue, 0));
        const maxDiscount = Math.max(0, asNumber(promoDoc.maxDiscount, 0));

        if (discountType === 'free_shipping') {
          return {
            appliedPromo: code,
            discountAmount: 0,
            freeShipping: true,
            promoSource: 'promotions',
          };
        }

        let computed =
          discountType === 'fixed'
            ? discountValue
            : Math.round((subtotal * Math.min(100, discountValue)) / 100);
        if (maxDiscount > 0) {
          computed = Math.min(computed, maxDiscount);
        }
        computed = Math.min(subtotal, Math.max(0, computed));

        return {
          appliedPromo: code,
          discountAmount: computed,
          freeShipping: false,
          promoSource: 'promotions',
        };
      }
    }
  }

  return {
    appliedPromo: '',
    discountAmount: 0,
    freeShipping: false,
    promoSource: 'none',
  };
}

export async function previewPublicOrderInMongo(
  items: CreatePublicOrderInput['items'],
  promoCode?: string,
  requestId = 'order-preview'
): Promise<OrderPreviewResult> {
  const db = await getSiteMongoDb(requestId);
  const productsCollName = await resolveCollection(
    db,
    getCollectionCandidates('products')
  );
  if (!productsCollName) {
    throw new Error('PRODUCTS_COLLECTION_UNAVAILABLE');
  }

  const productIds = Array.from(
    new Set(items.map((it) => it.productId.trim()).filter(Boolean))
  );
  const objectIdCandidates: mongoose.Types.ObjectId[] = [];
  for (const id of productIds) {
    if (mongoose.Types.ObjectId.isValid(id)) {
      objectIdCandidates.push(new mongoose.Types.ObjectId(id));
    }
  }

  const idOrClauses: Record<string, unknown>[] = [{ id: { $in: productIds } }];
  if (objectIdCandidates.length > 0) {
    idOrClauses.push({ _id: { $in: objectIdCandidates } });
  }

  const productDocs = (await db
    .collection(productsCollName)
    .find(
      {
        $and: [ACTIVE_NOT_DELETED_FILTER, { $or: idOrClauses }],
      },
      { projection: PRIVATE_FIELD_EXCLUSION }
    )
    .toArray()) as RawDoc[];

  const productById = new Map<string, RawDoc>();
  for (const doc of productDocs) {
    const idStr = asId(doc._id ?? doc.id);
    if (idStr) productById.set(idStr, doc);
  }

  const resolvedItems: OrderPreviewResult['items'] = [];
  for (const line of items) {
    const doc = productById.get(line.productId.trim());
    if (!doc) {
      throw new Error(`PRODUCT_NOT_FOUND:${line.productId}`);
    }

    const quantity = Math.max(1, Math.min(99, Math.floor(line.quantity)));
    const basePrice = Math.max(
      0,
      asNumber(doc.salePrice ?? doc.price ?? doc.sellingPrice, 0)
    );
    const productName = asText(doc.name ?? doc.title, 'vi', 'Product');
    const baseSku = asText(doc.sku, 'vi', '');

    let unitPrice = basePrice;
    let resolvedSku = baseSku;
    let resolvedVariant = (line.variantLabel ?? '').trim().slice(0, 120);

    if (Array.isArray(doc.variants) && doc.variants.length > 0 && line.sku) {
      const targetSku = line.sku.trim();
      const matchedVariant = (doc.variants as RawDoc[]).find(
        (v) => asText(v.sku, 'vi', '') === targetSku
      );
      if (matchedVariant) {
        const vPrice = Math.max(
          0,
          asNumber(matchedVariant.price ?? matchedVariant.salePrice, basePrice)
        );
        unitPrice = vPrice;
        resolvedSku = asText(matchedVariant.sku, 'vi', targetSku);
        resolvedVariant =
          asText(
            matchedVariant.label ?? matchedVariant.name,
            'vi',
            resolvedVariant
          ) || resolvedVariant;
      }
    }

    if (unitPrice <= 0) {
      throw new Error(`PRODUCT_QUOTE_ONLY:${line.productId}`);
    }

    const lineTotal = unitPrice * quantity;
    resolvedItems.push({
      productId: asId(doc._id ?? doc.id),
      name: productName,
      productName,
      sku: resolvedSku,
      variantLabel: resolvedVariant,
      quantity,
      unitPrice,
      lineTotal,
    });
  }

  if (resolvedItems.length === 0) {
    throw new Error('EMPTY_ORDER_ITEMS');
  }

  const subtotal = resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const promoResult = await resolvePromotionDiscountFromMongo(
    db,
    promoCode,
    subtotal
  );
  const shippingFee =
    promoResult.freeShipping ||
    subtotal - promoResult.discountAmount >= PUBLIC_FREE_SHIPPING_THRESHOLD
      ? 0
      : PUBLIC_STANDARD_SHIPPING_FEE;
  const total = Math.max(0, subtotal - promoResult.discountAmount + shippingFee);
  const itemCount = resolvedItems.reduce((sum, item) => sum + item.quantity, 0);

  return {
    subtotal,
    discountAmount: promoResult.discountAmount,
    shippingFee,
    total,
    currency: 'VND',
    appliedPromo: promoResult.appliedPromo,
    promoSource: promoResult.promoSource,
    itemCount,
    items: resolvedItems,
  };
}

export async function createPublicOrderInMongo(
  input: CreatePublicOrderInput,
  requestId: string
): Promise<CreatedPublicOrder> {
  const db = await getSiteMongoDb(requestId);
  const ordersCollName =
    (await resolveCollection(db, getCollectionCandidates('orders'))) ?? 'orders';

  const cleanIdempotencyKey = input.idempotencyKey?.trim().slice(0, 128) || '';

  // Idempotency guard: avoid duplicate orders on retries or double-clicks
  if (cleanIdempotencyKey) {
    const existing = (await db
      .collection(ordersCollName)
      .findOne({ idempotencyKey: cleanIdempotencyKey })) as RawDoc | null;
    if (existing) {
      const existingItems = Array.isArray(existing.items)
        ? (existing.items as RawDoc[])
        : [];
      const shippingObj = (existing.shippingAddress ?? {}) as RawDoc;
      return {
        id: asId(existing._id ?? existing.id) || asText(existing.orderCode, 'vi'),
        orderCode: asText(existing.orderCode ?? existing.code, 'vi'),
        status: 'pending',
        paymentStatus: 'unpaid',
        paymentMethod:
          existing.paymentMethod === 'bank_transfer' ? 'bank_transfer' : 'cod',
        customerName: asText(existing.customerName, 'vi'),
        customerEmail: asText(existing.customerEmail, 'vi'),
        customerPhone: asText(existing.customerPhone, 'vi'),
        shippingAddress: asText(shippingObj.address ?? existing.shippingAddress, 'vi'),
        shippingCity: asText(existing.shippingCity ?? shippingObj.city, 'vi'),
        note: asText(existing.note, 'vi'),
        promoCode: asText(existing.promoCode, 'vi'),
        subtotal: Math.max(0, asNumber(existing.subtotal, 0)),
        shippingFee: Math.max(0, asNumber(existing.shippingFee, 0)),
        discountAmount: Math.max(
          0,
          asNumber(existing.discountAmount ?? existing.discount, 0)
        ),
        total: Math.max(0, asNumber(existing.total ?? existing.grandTotal, 0)),
        currency: asText(existing.currency, 'vi', 'VND'),
        itemCount: Math.max(1, asNumber(existing.itemCount, existingItems.length)),
        createdAtIso: asIsoDate(existing.createdAt),
        items: existingItems.map((it) => ({
          productId: asId(it.productId),
          name: asText(it.productName ?? it.name, 'vi'),
          sku: asText(it.sku, 'vi'),
          variantLabel: asText(it.variantLabel, 'vi'),
          quantity: Math.max(1, asNumber(it.quantity, 1)),
          unitPrice: Math.max(0, asNumber(it.unitPrice, 0)),
        })),
      };
    }
  }

  // Authoritative server-side price & promotion calculation
  const preview = await previewPublicOrderInMongo(
    input.items,
    input.promoCode,
    requestId
  );

  const now = new Date();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const orderCode = `TM-${now.getUTCFullYear().toString().slice(-2)}${String(
    now.getUTCMonth() + 1
  ).padStart(2, '0')}-${suffix}`;

  // Converged document shape matching both OrderAdminDocSchema and OrderSiteCompatDocSchema
  const insertResult = await db.collection(ordersCollName).insertOne({
    orderCode,
    code: orderCode,
    channel: 'website',
    status: 'pending',
    paymentStatus: 'unpaid',
    paidAmount: 0,
    paymentMethod: input.paymentMethod,
    customerName: input.customerName.trim().slice(0, 120),
    customerEmail: input.customerEmail.trim().slice(0, 160),
    customerPhone: input.customerPhone.trim().slice(0, 30),
    phone: normalizePhoneDigits(input.customerPhone),
    shippingAddress: {
      fullName: input.customerName.trim().slice(0, 120),
      phone: input.customerPhone.trim().slice(0, 30),
      address: input.shippingAddress.trim().slice(0, 240),
      city: input.shippingCity.trim().slice(0, 80),
    },
    shippingCity: input.shippingCity.trim().slice(0, 80),
    note: (input.note ?? '').trim().slice(0, 500),
    promoCode: preview.appliedPromo,
    subtotal: preview.subtotal,
    discount: preview.discountAmount,
    discountAmount: preview.discountAmount,
    shippingFee: preview.shippingFee,
    total: preview.total,
    grandTotal: preview.total,
    currency: preview.currency,
    itemCount: preview.itemCount,
    items: preview.items,
    userId: (input.userId ?? 'guest').trim().slice(0, 128),
    source: 'tm-site',
    ...(cleanIdempotencyKey ? { idempotencyKey: cleanIdempotencyKey } : {}),
    requestId,
    createdAt: now,
    updatedAt: now,
  });

  const created: CreatedPublicOrder = {
    id: asId(insertResult.insertedId) || orderCode,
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
  };

  assertNoPrivatePublicFields(created);
  return created;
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
