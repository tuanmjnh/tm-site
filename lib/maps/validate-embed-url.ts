/**
 * Strict validator & normalizer for Google Maps embed URLs stored in
 * `company.addresses[].mapEmbed` (or legacy `company.address[].mapEmbed`).
 *
 * Security rules:
 *  - Accepts ONLY `https:` URLs (never `http:`, `javascript:`, `data:`, or raw HTML `<iframe>`)
 *  - Allowlists ONLY Google Maps hosts (`www.google.com`, `maps.google.com`)
 *  - Allows ONLY official embed paths (`/maps/embed`, `/maps/embed/v1/*`, or `/maps` with `output=embed`)
 *  - Never executes or interpolates untrusted HTML markup
 */

const ALLOWED_GOOGLE_MAPS_EMBED_HOSTS = new Set([
  'www.google.com',
  'maps.google.com',
]);

const ALLOWED_GOOGLE_MAPS_EXTERNAL_HOSTS = new Set([
  'www.google.com',
  'maps.google.com',
  'google.com',
  'maps.app.goo.gl',
  'goo.gl',
]);

export interface ValidateEmbedUrlOptions {
  /**
   * Optional browser-safe Google Maps Embed API key (NEXT_PUBLIC_GOOGLE_MAPS_EMBED_API_KEY).
   * Only attached when the URL uses `/maps/embed/v1/*` and does not already include a `key` parameter.
   */
  embedApiKey?: string | null;
}

export interface GoogleMapsLocationMetadata {
  lat?: number;
  lng?: number;
  placeId?: string;
  cid?: string;
  placeName?: string;
  queryText?: string;
}

export interface BuildExternalGoogleMapsOptions {
  externalUrl?: string | null;
  coordinates?: { lat: number; lng: number } | null;
  placeId?: string | null;
  cid?: string | null;
  placeName?: string | null;
}

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

function parseLatLngPair(raw: string | null | undefined): { lat: number; lng: number } | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^loc:/i, '');
  const match = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  return isValidLatLng(lat, lng) ? { lat, lng } : null;
}

function decodeBase64UrlUtf8(input: string): string | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLen);
    const binary = globalThis.atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes).trim();
    return decoded || null;
  } catch {
    return null;
  }
}

export function validateEmbedUrl(
  input: string | null | undefined,
  options?: ValidateEmbedUrlOptions
): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  // Reject any raw HTML tags (e.g. pasted <iframe ...> markup)
  if (/[<>]/.test(trimmed)) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  // Require HTTPS only and reject embedded credentials
  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_GOOGLE_MAPS_EMBED_HOSTS.has(hostname)) return null;

  const pathname = parsed.pathname.toLowerCase();
  const isClassicEmbed =
    pathname === '/maps/embed' || pathname.startsWith('/maps/embed/');
  const isV1Embed = pathname.startsWith('/maps/embed/v1/');
  const isOutputEmbed =
    (pathname === '/maps' || pathname === '/maps/') &&
    parsed.searchParams.get('output')?.toLowerCase() === 'embed';

  if (!isClassicEmbed && !isOutputEmbed) {
    return null;
  }

  // Embed API v1 requires a `key` query param; inject from runtime env if configured,
  // otherwise return null so the UI falls back cleanly to address + external Maps link.
  if (isV1Embed) {
    const existingKey = parsed.searchParams.get('key')?.trim();
    const envKey = options?.embedApiKey?.trim();
    if (!existingKey) {
      if (!envKey) return null;
      parsed.searchParams.set('key', envKey);
    }
  }

  return parsed.toString();
}

/**
 * Validates an explicit external Google Maps link stored in the database
 * (e.g. `https://maps.app.goo.gl/...` or `https://www.google.com/maps/place/...`).
 */
export function validateExternalGoogleMapsUrl(
  input: string | null | undefined
): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 2048 || /[<>]/.test(trimmed)) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_GOOGLE_MAPS_EXTERNAL_HOSTS.has(hostname)) return null;

  const pathname = parsed.pathname.toLowerCase();
  if (hostname === 'goo.gl' && !pathname.startsWith('/maps')) {
    return null;
  }
  if (
    (hostname === 'www.google.com' || hostname === 'google.com') &&
    pathname !== '/maps' &&
    !pathname.startsWith('/maps/')
  ) {
    return null;
  }

  // Reject embed-only URLs so external links always open the full Maps UI
  if (pathname.startsWith('/maps/embed')) {
    return null;
  }

  return parsed.toString();
}

/**
 * Extracts exact coordinates (`lat`, `lng`), Place ID (`ChIJ...`), Feature CID,
 * and Place Name from a Google Maps embed or place URL.
 */
export function extractGoogleMapsMetadata(
  mapUrl?: string | null
): GoogleMapsLocationMetadata | null {
  if (typeof mapUrl !== 'string') return null;
  const trimmed = mapUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const meta: GoogleMapsLocationMetadata = {};
  const pb = parsed.searchParams.get('pb') ?? '';

  if (pb) {
    // Classic embed protobuf: !2d<lng>!3d<lat> (viewport/pin) or !8m2!3d<lat>!4d<lng>
    const d3d4Match = pb.match(/!8m2!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    const d2d3Match = pb.match(/!2d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)/);

    if (d3d4Match) {
      const lat = Number(d3d4Match[1]);
      const lng = Number(d3d4Match[2]);
      if (isValidLatLng(lat, lng)) {
        meta.lat = lat;
        meta.lng = lng;
      }
    }
    if (meta.lat === undefined && d2d3Match) {
      const lng = Number(d2d3Match[1]);
      const lat = Number(d2d3Match[2]);
      if (isValidLatLng(lat, lng)) {
        meta.lat = lat;
        meta.lng = lng;
      }
    }

    // Place ID (`ChIJ...`) inside pb
    const placeIdMatch = pb.match(/!(?:1|19)s(ChIJ[^!]+)/);
    if (placeIdMatch?.[1]) {
      meta.placeId = placeIdMatch[1].trim();
    }

    // Hex CID pair (`!1s0x...:0x...`) inside pb
    const cidMatch = pb.match(/!1s0x[0-9a-fA-F]+:(0x[0-9a-fA-F]+)/);
    if (cidMatch?.[1]) {
      try {
        meta.cid = BigInt(cidMatch[1]).toString();
      } catch {
        // ignore malformed hex
      }
    }

    // Base64-encoded UTF-8 place title (`!2z...`) or URL-encoded (`!2s...`)
    const b64TitleMatch = pb.match(/!2z([A-Za-z0-9\-_=]+)/);
    if (b64TitleMatch?.[1]) {
      const decodedTitle = decodeBase64UrlUtf8(b64TitleMatch[1]);
      if (decodedTitle) meta.placeName = decodedTitle;
    } else {
      const textTitleMatch = pb.match(/!2s([^!]+)/);
      if (textTitleMatch?.[1]) {
        try {
          const decodedText = decodeURIComponent(
            textTitleMatch[1].replace(/\+/g, ' ')
          ).trim();
          if (decodedText) meta.placeName = decodedText;
        } catch {
          // ignore malformed URI sequence
        }
      }
    }
  }

  // Fallback coordinate sources from query params (`center`, `ll`, `q`) or `@lat,lng` in path
  if (meta.lat === undefined || meta.lng === undefined) {
    const fromCenter = parseLatLngPair(parsed.searchParams.get('center'));
    const fromLl = parseLatLngPair(parsed.searchParams.get('ll'));
    const fromQ = parseLatLngPair(parsed.searchParams.get('q'));
    const pathCoordMatch = parsed.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    const fromPath =
      pathCoordMatch &&
      isValidLatLng(Number(pathCoordMatch[1]), Number(pathCoordMatch[2]))
        ? { lat: Number(pathCoordMatch[1]), lng: Number(pathCoordMatch[2]) }
        : null;

    const coords = fromQ ?? fromCenter ?? fromLl ?? fromPath;
    if (coords) {
      meta.lat = coords.lat;
      meta.lng = coords.lng;
    }
  }

  // Query Place ID (`query_place_id` or `q=place_id:ChIJ...`)
  if (!meta.placeId) {
    const qPlaceId = parsed.searchParams.get('query_place_id')?.trim();
    if (qPlaceId && qPlaceId.startsWith('ChIJ')) {
      meta.placeId = qPlaceId;
    } else {
      const rawQ = parsed.searchParams.get('q')?.trim() ?? '';
      if (rawQ.toLowerCase().startsWith('place_id:')) {
        const pid = rawQ.slice('place_id:'.length).trim();
        if (pid) meta.placeId = pid;
      }
    }
  }

  const rawQ = parsed.searchParams.get('q')?.trim();
  if (rawQ && !rawQ.toLowerCase().startsWith('place_id:') && !parseLatLngPair(rawQ)) {
    meta.queryText = rawQ;
  }

  if (!meta.cid) {
    const queryCid = parsed.searchParams.get('cid')?.trim();
    if (queryCid && /^\d+$/.test(queryCid)) {
      meta.cid = queryCid;
    }
  }

  return Object.keys(meta).length > 0 ? meta : null;
}

/**
 * Builds the most accurate external Google Maps URL possible for a store location:
 *  1. Validated explicit Google Maps URL saved in the database (`mapUrl`, etc.)
 *  2. Google Place ID (`ChIJ...`) with Universal Maps URL (`api=1&query=...&query_place_id=...`)
 *  3. Google Business CID (`cid=...`) paired with exact coordinates (`ll=lat,lng&z=17&cid=...`), matching Google Maps embed & CMS
 *  4. Exact GPS coordinates (`lat,lng`) from DB or `pb=` embed (`api=1&query=lat,lng`)
 *  5. Embed query string (`q=...`)
 *  6. Street address fallback search (`api=1&query=address`)
 */
export function buildExternalGoogleMapsUrl(
  address: string,
  validatedEmbedUrl?: string | null,
  options?: BuildExternalGoogleMapsOptions
): string {
  const explicitExternal = validateExternalGoogleMapsUrl(options?.externalUrl);
  if (explicitExternal) {
    return explicitExternal;
  }

  const cleanAddress = address.trim();
  const embedMeta = extractGoogleMapsMetadata(validatedEmbedUrl);

  const placeId = options?.placeId?.trim() || embedMeta?.placeId;
  const rawCid = options?.cid?.trim() || embedMeta?.cid;
  const cid = rawCid && /^\d+$/.test(rawCid) ? rawCid : undefined;
  const placeName = options?.placeName?.trim() || embedMeta?.placeName;
  const coords =
    options?.coordinates &&
    isValidLatLng(options.coordinates.lat, options.coordinates.lng)
      ? options.coordinates
      : embedMeta?.lat !== undefined && embedMeta?.lng !== undefined
        ? { lat: embedMeta.lat, lng: embedMeta.lng }
        : null;

  if (placeId) {
    const queryLabel =
      placeName ||
      cleanAddress ||
      (coords ? `${coords.lat},${coords.lng}` : placeId);
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryLabel)}&query_place_id=${encodeURIComponent(placeId)}`;
  }

  if (cid && coords) {
    return `https://maps.google.com/maps?ll=${coords.lat},${coords.lng}&z=17&cid=${encodeURIComponent(cid)}`;
  }

  if (cid) {
    return `https://maps.google.com/maps?cid=${encodeURIComponent(cid)}`;
  }

  if (coords) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${coords.lat},${coords.lng}`)}`;
  }

  if (embedMeta?.queryText) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(embedMeta.queryText)}`;
  }

  if (cleanAddress) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cleanAddress)}`;
  }

  return 'https://www.google.com/maps';
}
