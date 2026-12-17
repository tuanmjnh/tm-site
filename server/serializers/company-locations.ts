import {
  CompanyAddressDocSchema,
  CompanyDocSchema,
} from '@tuanmjnh/tm-data-contracts';
import { resolveLocalized } from '@tuanmjnh/tm-core';
import {
  buildExternalGoogleMapsUrl,
  extractGoogleMapsMetadata,
  validateEmbedUrl,
  validateExternalGoogleMapsUrl,
} from '../../lib/maps/validate-embed-url.ts';
import type { CompanyLocationDTO } from '../../lib/api/schemas.ts';
import { normalizeMongoValue } from './normalize-mongo-doc.ts';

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

function normalizeCoordinateNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const num = Number(value.trim());
    if (Number.isFinite(num)) return num;
  }
  return undefined;
}

function extractRawCoordinates(
  source: RawDoc | null | undefined
): { lat: number; lng: number } | undefined {
  if (!source || typeof source !== 'object') return undefined;

  const directLat = normalizeCoordinateNumber(
    source.lat ?? source.latitude
  );
  const directLng = normalizeCoordinateNumber(
    source.lng ?? source.lon ?? source.longitude
  );
  if (
    directLat !== undefined &&
    directLng !== undefined &&
    directLat >= -90 &&
    directLat <= 90 &&
    directLng >= -180 &&
    directLng <= 180 &&
    !(directLat === 0 && directLng === 0)
  ) {
    return { lat: directLat, lng: directLng };
  }

  for (const nestedKey of ['coordinates', 'geo', 'location'] as const) {
    const nested = source[nestedKey];
    if (!nested || typeof nested !== 'object') continue;

    // GeoJSON Point: { type: 'Point', coordinates: [lng, lat] }
    const nestedObj = nested as RawDoc;
    if (Array.isArray(nestedObj.coordinates) && nestedObj.coordinates.length >= 2) {
      const geoLng = normalizeCoordinateNumber(nestedObj.coordinates[0]);
      const geoLat = normalizeCoordinateNumber(nestedObj.coordinates[1]);
      if (
        geoLat !== undefined &&
        geoLng !== undefined &&
        geoLat >= -90 &&
        geoLat <= 90 &&
        geoLng >= -180 &&
        geoLng <= 180 &&
        !(geoLat === 0 && geoLng === 0)
      ) {
        return { lat: geoLat, lng: geoLng };
      }
    }

    const nestedCoords = extractRawCoordinates(nestedObj);
    if (nestedCoords) return nestedCoords;
  }

  return undefined;
}

function pickRawString(
  source: RawDoc | null | undefined,
  keys: readonly string[]
): string | undefined {
  if (!source || typeof source !== 'object') return undefined;
  for (const key of keys) {
    const val = source[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
  }
  return undefined;
}

function extractExtraMapFields(
  rawEntry: RawDoc | null | undefined,
  plainCompanyDoc?: RawDoc | null
) {
  const externalMapCandidate =
    pickRawString(rawEntry, [
      'externalMapUrl',
      'googleMapsUrl',
      'googleMapUrl',
      'mapUrl',
      'mapsUrl',
      'directionsUrl',
    ]) ??
    pickRawString(plainCompanyDoc, [
      'externalMapUrl',
      'googleMapsUrl',
      'googleMapUrl',
      'mapUrl',
      'mapsUrl',
      'directionsUrl',
    ]);

  const validatedExternalUrl = validateExternalGoogleMapsUrl(externalMapCandidate);

  const rawPlaceId =
    pickRawString(rawEntry, ['placeId', 'googlePlaceId', 'place_id']) ??
    pickRawString(plainCompanyDoc, ['placeId', 'googlePlaceId', 'place_id']);

  const rawCid =
    pickRawString(rawEntry, ['cid', 'mapCid', 'googleCid']) ??
    pickRawString(plainCompanyDoc, ['cid', 'mapCid', 'googleCid']);

  const rawCoords =
    extractRawCoordinates(rawEntry) ?? extractRawCoordinates(plainCompanyDoc);

  return {
    validatedExternalUrl,
    rawPlaceId,
    rawCid,
    rawCoords,
  };
}

function buildLocationGeoFields(options: {
  addressText: string;
  validatedEmbed: string | null;
  rawEntry?: RawDoc | null;
  plainCompanyDoc?: RawDoc | null;
}) {
  const {
    validatedExternalUrl,
    rawPlaceId,
    rawCid,
    rawCoords,
  } = extractExtraMapFields(options.rawEntry, options.plainCompanyDoc);

  const embedMeta = extractGoogleMapsMetadata(options.validatedEmbed);
  const externalMeta = extractGoogleMapsMetadata(validatedExternalUrl);

  const coordinates =
    rawCoords ??
    (embedMeta?.lat !== undefined && embedMeta?.lng !== undefined
      ? { lat: embedMeta.lat, lng: embedMeta.lng }
      : externalMeta?.lat !== undefined && externalMeta?.lng !== undefined
        ? { lat: externalMeta.lat, lng: externalMeta.lng }
        : undefined);

  const placeName = embedMeta?.placeName ?? externalMeta?.placeName;
  const placeId = rawPlaceId ?? embedMeta?.placeId ?? externalMeta?.placeId;
  const cid = rawCid ?? embedMeta?.cid ?? externalMeta?.cid;

  const externalMapUrl = buildExternalGoogleMapsUrl(
    options.addressText,
    options.validatedEmbed,
    {
      externalUrl: validatedExternalUrl,
      coordinates,
      placeId,
      cid,
      placeName,
    }
  );

  return {
    coordinates,
    placeName,
    externalMapUrl,
  };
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
 *  3. Strict `mapEmbed` HTTPS allowlist validation, coordinate/place extraction from raw DB fields & `pb=` embeds, and exact external Google Maps links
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
  const rawPlainAddresses = Array.isArray(plainDoc.addresses)
    ? plainDoc.addresses
    : [];
  const rawAddresses = Array.isArray(companyData.addresses)
    ? companyData.addresses
    : rawPlainAddresses;

  rawAddresses.forEach((entry, idx) => {
    const rawEntry =
      rawPlainAddresses[idx] && typeof rawPlainAddresses[idx] === 'object'
        ? (rawPlainAddresses[idx] as RawDoc)
        : entry && typeof entry === 'object'
          ? (entry as RawDoc)
          : null;
    const parsedEntry = safeSchemaParse(CompanyAddressDocSchema, entry);
    const item = parsedEntry ?? rawEntry;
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

    const rawEmbed =
      typeof item.mapEmbed === 'string'
        ? item.mapEmbed
        : typeof rawEntry?.mapEmbed === 'string'
          ? rawEntry.mapEmbed
          : idx === 0 && typeof plainDoc.mapEmbed === 'string'
            ? plainDoc.mapEmbed
            : null;
    const validatedEmbed = validateEmbedUrl(rawEmbed, { embedApiKey });

    const { coordinates, placeName, externalMapUrl } = buildLocationGeoFields({
      addressText,
      validatedEmbed,
      rawEntry,
      plainCompanyDoc: idx === 0 ? plainDoc : null,
    });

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
      ...(placeName ? { placeName } : {}),
      ...(coordinates ? { coordinates } : {}),
      phone: normalizePhone(item.phone) ?? defaultPhone,
      email: normalizeEmail(item.email) ?? defaultEmail,
      mapEmbedUrl: validatedEmbed ?? undefined,
      externalMapUrl,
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
  const rawLegacyAddress = plainDoc.address ?? companyData.address;

  if (Array.isArray(rawLegacyAddress)) {
    rawLegacyAddress.forEach((entry, idx) => {
      if (typeof entry === 'string') {
        const text = entry.trim();
        if (!text) return;
        const validatedEmbed =
          idx === 0
            ? validateEmbedUrl(
                typeof plainDoc.mapEmbed === 'string' ? plainDoc.mapEmbed : null,
                { embedApiKey }
              )
            : null;
        const { coordinates, placeName, externalMapUrl } = buildLocationGeoFields({
          addressText: text,
          validatedEmbed,
          plainCompanyDoc: idx === 0 ? plainDoc : null,
        });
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
          ...(placeName ? { placeName } : {}),
          ...(coordinates ? { coordinates } : {}),
          phone: defaultPhone,
          email: defaultEmail,
          ...(validatedEmbed ? { mapEmbedUrl: validatedEmbed } : {}),
          externalMapUrl,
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

        const rawEmbed =
          typeof item.mapEmbed === 'string'
            ? item.mapEmbed
            : idx === 0 && typeof plainDoc.mapEmbed === 'string'
              ? plainDoc.mapEmbed
              : null;
        const validatedEmbed = validateEmbedUrl(rawEmbed, { embedApiKey });

        const { coordinates, placeName, externalMapUrl } = buildLocationGeoFields({
          addressText: text,
          validatedEmbed,
          rawEntry: item,
          plainCompanyDoc: idx === 0 ? plainDoc : null,
        });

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
          ...(placeName ? { placeName } : {}),
          ...(coordinates ? { coordinates } : {}),
          phone: normalizePhone(item.phone) ?? defaultPhone,
          email: normalizeEmail(item.email) ?? defaultEmail,
          mapEmbedUrl: validatedEmbed ?? undefined,
          externalMapUrl,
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
      typeof plainDoc.mapEmbed === 'string' ? plainDoc.mapEmbed : null,
      { embedApiKey }
    );
    const { coordinates, placeName, externalMapUrl } = buildLocationGeoFields({
      addressText: singleAddress,
      validatedEmbed,
      plainCompanyDoc: plainDoc,
    });
    return [
      {
        id: 'primary',
        label: isEn ? 'Headquarters & Showroom' : 'Trụ sở chính & Showroom',
        address: singleAddress,
        ...(placeName ? { placeName } : {}),
        ...(coordinates ? { coordinates } : {}),
        phone: defaultPhone,
        email: defaultEmail,
        mapEmbedUrl: validatedEmbed ?? undefined,
        externalMapUrl,
        isDefault: true,
        sortOrder: 0,
      },
    ];
  }

  return [];
}
