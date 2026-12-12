import { resolveLocalized, sanitizePublicHref } from '@tuanmjnh/tm-core';

const MEDIA_OBJECT_KEYS = [
  'url',
  'secure_url',
  'secureUrl',
  'src',
  'image',
  'imageUrl',
  'thumbnail',
  'thumbnailUrl',
  'path',
  'href',
] as const;

/**
 * Returns a safe non-empty media URL (`http(s)://...` or `/path/...`),
 * rejecting empty strings, bare `'/'`, `'#'`, dangerous schemes, and inline `<svg>`.
 */
export function sanitizeMediaUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('<')) return '';
  const safe = sanitizePublicHref(trimmed);
  if (!safe || safe === '#' || safe === '/') return '';
  if (!safe.startsWith('/') && !/^https?:\/\//i.test(safe)) return '';
  return safe;
}

/**
 * Extracts a safe media URL from a string, localized record (`{ vi, en }`),
 * Mongoose Map, or media asset object (`{ url, secure_url, src, image, ... }`).
 */
export function extractMediaUrl(
  value: unknown,
  locale: 'vi' | 'en' = 'vi',
  depth = 0
): string {
  if (value === null || value === undefined || depth > 3) return '';

  if (typeof value === 'string') {
    return sanitizeMediaUrl(value);
  }

  if (value instanceof Map) {
    const record: Record<string, string> = {};
    for (const [k, v] of value.entries()) {
      if (typeof k === 'string' && typeof v === 'string') {
        record[k] = v;
      }
    }
    const localized = resolveLocalized(record, locale, 'vi', '');
    return sanitizeMediaUrl(localized);
  }

  if (typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;

    // Prefer explicit media keys before falling back to localized maps
    for (const key of MEDIA_OBJECT_KEYS) {
      if (key in obj && obj[key] !== undefined && obj[key] !== null) {
        const candidate = extractMediaUrl(obj[key], locale, depth + 1);
        if (candidate) return candidate;
      }
    }

    // Localized map fallback (e.g. `{ vi: "https://...", en: "https://..." }`)
    const localizedCandidates: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'string') {
        const safe = sanitizeMediaUrl(v);
        if (safe) localizedCandidates[k] = safe;
      }
    }
    if (Object.keys(localizedCandidates).length > 0) {
      const picked = resolveLocalized(localizedCandidates, locale, 'vi', '');
      return sanitizeMediaUrl(picked);
    }
  }

  return '';
}

/**
 * Produces a canonical comparison key for deduplicating resize-variant copies
 * of the same underlying stock/CDN photo (e.g. Unsplash `?w=400&h=400` vs `?w=800&h=600`).
 */
export function getCanonicalMediaKey(url: string): string {
  const clean = url.trim();
  if (!clean) return '';
  try {
    const parsed = new URL(clean);
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'images.unsplash.com' ||
      host === 'plus.unsplash.com' ||
      host === 'images.pexels.com'
    ) {
      return `${parsed.origin.toLowerCase()}${parsed.pathname}`;
    }
    return clean;
  } catch {
    return clean;
  }
}

/**
 * Extracts and deduplicates a media gallery list across multiple candidate
 * sources (`doc.gallery`, `doc.images`, `doc.photos`, `doc.media`, etc.)
 * without short-circuiting on empty arrays `[]`.
 * Preserves numeric `sort` ordering when gallery items are objects with `sort`.
 */
export function extractMediaGallery(
  sources: readonly unknown[],
  locale: 'vi' | 'en' = 'vi'
): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];

  for (const source of sources) {
    if (!Array.isArray(source) || source.length === 0) continue;

    // Sort only if items carry an explicit numeric `sort` field
    const hasSort = source.some(
      (entry) =>
        Boolean(entry) &&
        typeof entry === 'object' &&
        typeof (entry as Record<string, unknown>).sort === 'number'
    );

    const ordered = hasSort
      ? [...source].sort((a, b) => {
          const sa =
            a && typeof a === 'object' && typeof (a as Record<string, unknown>).sort === 'number'
              ? ((a as Record<string, unknown>).sort as number)
              : Number.MAX_SAFE_INTEGER;
          const sb =
            b && typeof b === 'object' && typeof (b as Record<string, unknown>).sort === 'number'
              ? ((b as Record<string, unknown>).sort as number)
              : Number.MAX_SAFE_INTEGER;
          return sa - sb;
        })
      : source;

    for (const entry of ordered) {
      const url = extractMediaUrl(entry, locale);
      if (!url) continue;
      const key = getCanonicalMediaKey(url);
      if (seen.has(key)) continue;
      seen.add(key);
      urls.push(url);
    }
  }

  return urls;
}

/**
 * Picks the first valid thumbnail URL across ordered candidate fields without
 * short-circuiting on empty strings `""`, falling back to `gallery[0]`.
 */
export function extractPrimaryThumbnail(
  candidates: readonly unknown[],
  fallbackGallery: readonly string[] = [],
  locale: 'vi' | 'en' = 'vi'
): string {
  for (const candidate of candidates) {
    const url = extractMediaUrl(candidate, locale);
    if (url) return url;
  }
  return fallbackGallery[0] ?? '';
}

/**
 * Combines a primary thumbnail and gallery URLs for detail views while avoiding
 * duplicate slides when the thumbnail is just a smaller crop of `gallery[0]`.
 */
export function mergeDetailGalleryUrls(
  thumbnail: string | undefined,
  gallery: readonly string[]
): string[] {
  const cleanThumb = sanitizeMediaUrl(thumbnail ?? '');
  const cleanGallery = gallery.map((u) => sanitizeMediaUrl(u)).filter(Boolean);

  if (cleanGallery.length === 0) {
    return cleanThumb ? [cleanThumb] : [];
  }

  const galleryKeys = new Set(cleanGallery.map(getCanonicalMediaKey));
  const result: string[] = [];
  const seen = new Set<string>();

  // If thumbnail is a distinct image not already in gallery, show it first.
  // If it's a smaller crop of an existing gallery photo (same canonical key),
  // prefer the full-resolution gallery array without duplicating that slide.
  if (cleanThumb && !galleryKeys.has(getCanonicalMediaKey(cleanThumb))) {
    seen.add(getCanonicalMediaKey(cleanThumb));
    result.push(cleanThumb);
  }

  for (const url of cleanGallery) {
    const key = getCanonicalMediaKey(url);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(url);
  }

  return result;
}
