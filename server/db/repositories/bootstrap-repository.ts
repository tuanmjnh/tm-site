import 'server-only';
import {
  PublicBootstrapResponseSchema,
  PublicBrandingResponseSchema,
  assertNoPrivatePublicFields,
  parsePublicContract,
  type PublicBootstrapResponse,
  type PublicBrandingResponse,
} from '@tuanmjnh/tm-admin-contracts/public/v1';
import { resolvePublicTenantBranding } from '@/lib/branding/tenant-assets';
import { getServerEnv } from '@/lib/config/env';
import type { CompanyLocationDTO } from '@/lib/api/schemas';
import { getSiteMongoDb } from '@/server/db/mongo';
import { serializeCompanyLocations } from '@/server/serializers/company-locations';
import {
  PRIVATE_FIELD_EXCLUSION,
  type RawDoc,
  asId,
  asNumber,
  asSafeMediaUrl,
  asSafeNavHref,
  asText,
  extractMediaUrl,
  extractSettingValue,
  normalizeDateFormat,
  normalizeNumberFormat,
  normalizeUrlStrategy,
  readActiveWebsitePromotions,
  readAllSettingDocs,
  readCategoriesFromDb,
  readCompanyDoc,
  readMenusFromDb,
  resolveAddressText,
  resolveCollection,
  resolveStorefrontCommerceConfig,
  type StorefrontCommerceConfig,
} from '@/server/db/repositories/shared';
import type { PublicBootstrapDTO } from '@/lib/api/schemas';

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
  const tenantCode = env.mongo?.tenantCode || env.tenantCode;
  const publicTenant = resolvePublicTenantBranding(env.tenantCode);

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

export interface CompanyShowcaseData {
  slogan?: string;
  bannerUrl?: string;
  openingHours?: string;
  website?: string;
  taxCode?: string;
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
  seo?: {
    titleTemplate?: string;
    siteShortName?: string;
    defaultTitle?: string;
    defaultDescription?: string;
    ogImage?: string;
    footerNote?: string;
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
      const url = extractMediaUrl(item, locale);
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

  const seoSetting = (extractSettingValue(settingDocs, ['seo', 'siteSeo']) ??
    {}) as RawDoc;
  const seoOgImage = asSafeMediaUrl(seoSetting.ogImage ?? seoSetting.socialImage);

  return {
    slogan: asText(companyDoc?.slogan, locale) || undefined,
    bannerUrl:
      extractMediaUrl(companyDoc?.banner ?? companyDoc?.coverImage, locale) ||
      undefined,
    openingHours:
      asText(siteSetting.openingHours ?? companyDoc?.openingHours, locale) ||
      undefined,
    website:
      asSafeNavHref(companyDoc?.website ?? siteSetting.websiteUrl) || undefined,
    taxCode:
      asText(
        companyDoc?.taxCode ??
          companyDoc?.tax_code ??
          companyDoc?.mst ??
          companySetting?.taxCode ??
          companySetting?.tax_code ??
          companySetting?.mst,
        locale
      ) || undefined,
    locations,
    gallery,
    social: {
      facebook: asSafeNavHref(socialRaw.facebook) || undefined,
      zalo: asSafeNavHref(socialRaw.zalo) || undefined,
      youtube: asSafeNavHref(socialRaw.youtube) || undefined,
      instagram: asSafeNavHref(socialRaw.instagram) || undefined,
    },
    seo: {
      titleTemplate: asText(seoSetting.titleTemplate, locale) || undefined,
      siteShortName: asText(seoSetting.siteShortName, locale) || undefined,
      defaultTitle: asText(seoSetting.defaultTitle, locale) || undefined,
      defaultDescription:
        asText(seoSetting.defaultDescription, locale) || undefined,
      ...(seoOgImage ? { ogImage: seoOgImage } : {}),
      footerNote: asText(seoSetting.footerNote, locale) || undefined,
    },
  };
}

export interface StorefrontCommerceAndAnnouncement {
  announcement?: PublicBootstrapDTO['announcement'];
  commerce: StorefrontCommerceConfig;
  inventory?: { mode: 'off' | 'simple' | 'full' };
}

function formatCompactVnd(amount: number, locale: 'vi' | 'en'): string {
  const formatted = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'vi-VN').format(
    Math.round(amount)
  );
  return `${formatted} ₫`;
}

export async function loadStorefrontCommerceAndAnnouncementFromMongo(
  locale: 'vi' | 'en'
): Promise<StorefrontCommerceAndAnnouncement> {
  const isEn = locale === 'en';
  const db = await getSiteMongoDb();
  const [settingDocs, activePromotions] = await Promise.all([
    readAllSettingDocs(db),
    readActiveWebsitePromotions(db, locale),
  ]);

  const commerce = await resolveStorefrontCommerceConfig(db, {
    settingDocs,
    activePromotions,
  });

  const inventorySetting = (extractSettingValue(settingDocs, [
    'inventory',
  ]) ?? {}) as RawDoc;
  const rawInvMode = String(inventorySetting.mode ?? '').trim().toLowerCase();
  const inventoryMode: 'off' | 'simple' | 'full' =
    rawInvMode === 'off' || rawInvMode === 'simple' || rawInvMode === 'full'
      ? rawInvMode
      : 'full';
  const inventory = { mode: inventoryMode };

  const siteSetting = (extractSettingValue(settingDocs, ['site']) ?? {}) as RawDoc;
  const rawAnnouncement = extractSettingValue(settingDocs, [
    'announcement',
    'announcementBar',
    'siteAnnouncement',
    'topbar',
    'banner',
  ]) ?? siteSetting.announcement;

  if (typeof rawAnnouncement === 'string' && rawAnnouncement.trim()) {
    return {
      announcement: {
        id: 'setting-announcement',
        message: rawAnnouncement.trim(),
        href: '/products',
        actionLabel: isEn ? 'Shop now' : 'Mua sắm ngay',
      },
      commerce,
      inventory,
    };
  }

  if (rawAnnouncement && typeof rawAnnouncement === 'object') {
    const annObj = rawAnnouncement as RawDoc;
    const isEnabled =
      annObj.enabled !== false &&
      annObj.isActive !== false &&
      annObj.active !== false;
    const msg = asText(
      annObj.message ?? annObj.text ?? annObj.title ?? annObj.content,
      locale
    );
    if (isEnabled && msg) {
      const href =
        asSafeNavHref(annObj.href ?? annObj.url ?? annObj.link) || undefined;
      const actionLabel =
        asText(annObj.actionLabel ?? annObj.ctaLabel, locale) || undefined;
      return {
        announcement: {
          id: asId(annObj.id) || 'setting-announcement',
          message: msg,
          ...(href ? { href } : {}),
          ...(actionLabel ? { actionLabel } : {}),
        },
        commerce,
        inventory,
      };
    }
    if (!isEnabled) {
      return { commerce, inventory };
    }
  }

  const featuredPromo = activePromotions[0];
  if (!featuredPromo) {
    return { commerce, inventory };
  }

  const parts: string[] = [];
  if (
    typeof commerce.freeShippingThreshold === 'number' &&
    commerce.freeShippingThreshold > 0
  ) {
    const thresholdStr = formatCompactVnd(commerce.freeShippingThreshold, locale);
    parts.push(
      isEn
        ? `Free nationwide shipping over ${thresholdStr}`
        : `Miễn phí vận chuyển toàn quốc cho đơn từ ${thresholdStr}`
    );
  }

  if (featuredPromo.discountType === 'free_shipping') {
    if (featuredPromo.code) {
      parts.push(
        featuredPromo.minOrderValue > 0
          ? isEn
            ? `Code ${featuredPromo.code} for free shipping from ${formatCompactVnd(featuredPromo.minOrderValue, locale)}`
            : `Nhập mã ${featuredPromo.code} miễn phí vận chuyển từ ${formatCompactVnd(featuredPromo.minOrderValue, locale)}`
          : isEn
            ? `Code ${featuredPromo.code} for complimentary shipping`
            : `Nhập mã ${featuredPromo.code} miễn phí vận chuyển`
      );
    } else if (featuredPromo.name) {
      parts.push(featuredPromo.name);
    }
  } else if (featuredPromo.discountType === 'percent' && featuredPromo.discountValue > 0) {
    const pct = Math.min(100, featuredPromo.discountValue);
    if (featuredPromo.code) {
      parts.push(
        isEn
          ? `Use code ${featuredPromo.code} for ${pct}% off`
          : `Nhập mã ${featuredPromo.code} giảm ngay ${pct}%`
      );
    } else {
      parts.push(
        featuredPromo.name ||
          (isEn ? `${pct}% off promotion` : `Ưu đãi giảm ${pct}%`)
      );
    }
  } else if (featuredPromo.discountType === 'fixed' && featuredPromo.discountValue > 0) {
    const amt = formatCompactVnd(featuredPromo.discountValue, locale);
    if (featuredPromo.code) {
      parts.push(
        isEn
          ? `Use code ${featuredPromo.code} for ${amt} off`
          : `Nhập mã ${featuredPromo.code} giảm ${amt}`
      );
    } else {
      parts.push(
        featuredPromo.name ||
          (isEn ? `${amt} off promotion` : `Ưu đãi giảm ${amt}`)
      );
    }
  } else if (featuredPromo.name) {
    parts.push(featuredPromo.name);
  }

  if (parts.length === 0) {
    return { commerce, inventory };
  }

  return {
    announcement: {
      id: `promo-${featuredPromo.id}`,
      message: parts.join(' · '),
      href: '/products',
      actionLabel: isEn ? 'Shop now' : 'Mua sắm ngay',
    },
    commerce,
    inventory,
  };
}
