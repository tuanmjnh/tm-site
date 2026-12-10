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

const ALLOWED_GOOGLE_MAPS_HOSTS = new Set([
  'www.google.com',
  'maps.google.com',
]);

export interface ValidateEmbedUrlOptions {
  /**
   * Optional browser-safe Google Maps Embed API key (NEXT_PUBLIC_GOOGLE_MAPS_EMBED_API_KEY).
   * Only attached when the URL uses `/maps/embed/v1/*` and does not already include a `key` parameter.
   */
  embedApiKey?: string | null;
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
  if (!ALLOWED_GOOGLE_MAPS_HOSTS.has(hostname)) return null;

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
 * Builds a safe external Google Maps search link from a street address so every
 * branch always has a reliable "Open in Google Maps" fallback action.
 */
export function buildExternalGoogleMapsUrl(
  address: string,
  validatedEmbedUrl?: string | null
): string {
  const cleanAddress = address.trim();
  if (cleanAddress) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cleanAddress)}`;
  }
  if (validatedEmbedUrl) {
    try {
      const parsed = new URL(validatedEmbedUrl);
      const q = parsed.searchParams.get('q');
      if (q) {
        return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
      }
    } catch {
      // fall through
    }
  }
  return 'https://www.google.com/maps';
}
