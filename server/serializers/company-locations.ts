import {
  CompanyAddressDocSchema,
  CompanyDocSchema,
} from '@tuanmjnh/tm-data-contracts';
import { resolveLocalized } from '@tuanmjnh/tm-core';
import {
  buildExternalGoogleMapsUrl,
  validateEmbedUrl,
} from '@/lib/maps/validate-embed-url';
import type { CompanyLocationDTO } from '@/lib/api/schemas';
import { normalizeMongoValue } from './normalize-mongo-doc';

type RawDoc = Record<string, unknown>;

function safeSchemaParse<T>(
  schema: { safeParse: (input: unknown) => { success: boolean; data?: T } },
  input: unknown
): T | null {
  try {
    const res = schema.safeParse(input);
    return res.success && res.data !== undefined ? res.data : null;
  } catch {
    return null;
  }
}

function resolveTextField(
  value: unknown,
  locale: 'vi' | 'en',
  fallback = ''
): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value.trim() || fallback;
  if (value instanceof Map) {
    const rec: Record<string, string> = {};
    for (const [k, v] of value.entries()) {
      if (typeof k === 'string' && typeof v === 'string') rec[k] = v;
    }
    return resolveLocalized(rec, locale, 'vi', fallback);
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    const rec: Record<string, string> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof v === 'string') rec[k] = v;
    }
    if (Object.keys(rec).length > 0) {
      return resolveLocalized(rec, locale, 'vi', fallback);
    }
  }
  return fallback;
}

function normalizePhone(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, 40) : undefined;
}

function normalizeEmail(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed && trimmed.includes('@') ? trimmed.slice(0, 160) : undefined;
}

function sortLocations(items: CompanyLocationDTO[]): CompanyLocationDTO[] {
  return [...items].sort((a, b) => {
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    return a.sortOrder - b.sortOrder;
  });
}

/**
 * Parses a raw Mongo `companies` document (validated against `@tuanmjnh/tm-data-contracts@0.2.0`
 * `CompanyDocSchema` / `CompanyAddressDocSchema`) into safe public `CompanyLocationDTO[]`.
 *
 * Supports:
 *  1. Canonical `company.addresses[]` (`label`, `address`, `fullAddress`, `phone`, `email`, `mapEmbed`, `isDefault`, `isActive`, `sortOrder`)
 *  2. Legacy `company.address` (scalar string, localized `{ vi, en }`, or legacy array of items)
 *  3. Strict `mapEmbed` HTTPS allowlist validation & external Google Maps fallback link
 */
export function serializeCompanyLocations(
  rawCompanyDoc: RawDoc | null | undefined,
  locale: 'vi' | 'en',
  options?: {
    fallbackPhone?: string;
    fallbackEmail?: string;
    embedApiKey?: string | null;
  }
): CompanyLocationDTO[] {
  if (!rawCompanyDoc || typeof rawCompanyDoc !== 'object') return [];

  const isEn = locale === 'en';
  const embedApiKey =
    options?.embedApiKey ?? process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_API_KEY;

  // Normalize BSON ObjectIds to strings before Zod v4 validation
  const plainDoc = normalizeMongoValue(rawCompanyDoc) as RawDoc;

  // Validate against canonical contract softly so partial/legacy docs never crash storefront rendering
  const parsedCompany = safeSchemaParse(CompanyDocSchema, plainDoc);
  const companyData = (parsedCompany ?? plainDoc) as RawDoc;

  const defaultPhone =
    normalizePhone(companyData.hotline) ??
    normalizePhone(companyData.phone) ??
    options?.fallbackPhone;
  const defaultEmail =
    normalizeEmail(companyData.email) ?? options?.fallbackEmail;

  const locations: CompanyLocationDTO[] = [];

  // 1. Canonical `company.addresses[]`
  const rawAddresses = Array.isArray(companyData.addresses)
    ? companyData.addresses
    : Array.isArray(plainDoc.addresses)
      ? plainDoc.addresses
      : [];

  rawAddresses.forEach((entry, idx) => {
    const parsedEntry = safeSchemaParse(CompanyAddressDocSchema, entry);
    const item =
      parsedEntry ??
      (entry && typeof entry === 'object' ? (entry as RawDoc) : null);
    if (!item) return;

    if (item.isActive === false) return;

    const addressText =
      resolveTextField(item.fullAddress, locale) ||
      resolveTextField(item.address, locale);
    if (!addressText) return;

    const label =
      resolveTextField(item.label, locale) ||
      (idx === 0
        ? isEn
          ? 'Headquarters & Showroom'
          : 'Trụ sở chính & Showroom'
        : isEn
          ? `Branch ${idx + 1}`
          : `Chi nhánh ${idx + 1}`);

    const validatedEmbed = validateEmbedUrl(
      typeof item.mapEmbed === 'string' ? item.mapEmbed : null,
      { embedApiKey }
    );

    const sortOrder =
      typeof item.sortOrder === 'number' && Number.isFinite(item.sortOrder)
        ? item.sortOrder
        : idx;

    locations.push({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `loc-${idx + 1}`,
      label,
      address: addressText,
      phone: normalizePhone(item.phone) ?? defaultPhone,
      email: normalizeEmail(item.email) ?? defaultEmail,
      mapEmbedUrl: validatedEmbed ?? undefined,
      externalMapUrl: buildExternalGoogleMapsUrl(addressText, validatedEmbed),
      isDefault: Boolean(item.isDefault),
      sortOrder,
    });
  });

  if (locations.length > 0) {
    const sorted = sortLocations(locations);
    // Ensure at least one location is marked default when none explicitly set
    if (!sorted.some((l) => l.isDefault)) {
      sorted[0] = { ...sorted[0], isDefault: true };
    }
    return sorted;
  }

  // 2. Legacy `company.address` (array, localized object, or scalar string)
  const rawLegacyAddress = companyData.address ?? rawCompanyDoc.address;

  if (Array.isArray(rawLegacyAddress)) {
    rawLegacyAddress.forEach((entry, idx) => {
      if (typeof entry === 'string') {
        const text = entry.trim();
        if (!text) return;
        locations.push({
          id: `legacy-${idx + 1}`,
          label:
            idx === 0
              ? isEn
                ? 'Headquarters & Showroom'
                : 'Trụ sở chính & Showroom'
              : isEn
                ? `Branch ${idx + 1}`
                : `Chi nhánh ${idx + 1}`,
          address: text,
          phone: defaultPhone,
          email: defaultEmail,
          externalMapUrl: buildExternalGoogleMapsUrl(text),
          isDefault: idx === 0,
          sortOrder: idx,
        });
        return;
      }

      if (entry && typeof entry === 'object') {
        const item = entry as RawDoc;
        if (item.isActive === false) return;
        const text =
          resolveTextField(item.fullAddress, locale) ||
          resolveTextField(item.address, locale);
        if (!text) return;

        const label =
          resolveTextField(item.label ?? item.name, locale) ||
          (item.isDefault || idx === 0
            ? isEn
              ? 'Headquarters & Showroom'
              : 'Trụ sở chính & Showroom'
            : isEn
              ? `Branch ${idx + 1}`
              : `Chi nhánh ${idx + 1}`);

        const validatedEmbed = validateEmbedUrl(
          typeof item.mapEmbed === 'string' ? item.mapEmbed : null,
          { embedApiKey }
        );

        const sortOrder =
          typeof item.sortOrder === 'number'
            ? item.sortOrder
            : typeof item.sort === 'number'
              ? item.sort
              : idx;

        locations.push({
          id:
            typeof item.id === 'string' && item.id.trim()
              ? item.id.trim()
              : `legacy-${idx + 1}`,
          label,
          address: text,
          phone: normalizePhone(item.phone) ?? defaultPhone,
          email: normalizeEmail(item.email) ?? defaultEmail,
          mapEmbedUrl: validatedEmbed ?? undefined,
          externalMapUrl: buildExternalGoogleMapsUrl(text, validatedEmbed),
          isDefault: Boolean(item.isDefault),
          sortOrder,
        });
      }
    });

    if (locations.length > 0) {
      const sorted = sortLocations(locations);
      if (!sorted.some((l) => l.isDefault)) {
        sorted[0] = { ...sorted[0], isDefault: true };
      }
      return sorted;
    }
  }

  // Scalar or localized legacy address
  const singleAddress = resolveTextField(rawLegacyAddress, locale);
  if (singleAddress) {
    const validatedEmbed = validateEmbedUrl(
      typeof rawCompanyDoc.mapEmbed === 'string'
        ? rawCompanyDoc.mapEmbed
        : null,
      { embedApiKey }
    );
    return [
      {
        id: 'primary',
        label: isEn ? 'Headquarters & Showroom' : 'Trụ sở chính & Showroom',
        address: singleAddress,
        phone: defaultPhone,
        email: defaultEmail,
        mapEmbedUrl: validatedEmbed ?? undefined,
        externalMapUrl: buildExternalGoogleMapsUrl(
          singleAddress,
          validatedEmbed
        ),
        isDefault: true,
        sortOrder: 0,
      },
    ];
  }

  return [];
}
