export type DynamicOgCardType = 'brand' | 'product' | 'article';

const SAFE_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,180}$/i;
const PRIVATE_HOST_PATTERN =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]|0\.0\.0\.0)/i;

/**
 * Builds an absolute URL to the dynamic OpenGraph card endpoint (`/api/og`).
 * Invalid slugs safely fall back to the branded card URL.
 */
export function buildDynamicOgImageUrl(
  baseUrl: string,
  options: {
    type: DynamicOgCardType;
    slug?: string;
    locale?: 'vi' | 'en';
  }
): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const locale = options.locale === 'en' ? 'en' : 'vi';
  const params = new URLSearchParams();

  const normalizedSlug = options.slug?.trim();
  const hasValidSlug = Boolean(
    normalizedSlug && SAFE_SLUG_PATTERN.test(normalizedSlug)
  );

  if (options.type === 'brand' || !hasValidSlug) {
    params.set('type', 'brand');
  } else {
    params.set('type', options.type);
    params.set('slug', normalizedSlug!);
  }
  params.set('locale', locale);

  return `${cleanBase}/api/og?${params.toString()}`;
}

/**
 * Truncates text cleanly on word boundaries for fixed-size 1200x630 OG cards.
 */
export function truncateOgText(
  raw: string | undefined | null,
  maxLength: number
): string {
  if (!raw) return '';
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= maxLength) return collapsed;
  const sliced = collapsed.slice(0, Math.max(1, maxLength - 1));
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > maxLength * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.trimEnd()}…`;
}

/**
 * Formats product price for OpenGraph share cards without relying on Intl currency bugs.
 */
export function formatOgPriceText(
  amount: number | undefined | null,
  currency = 'VND',
  locale: 'vi' | 'en' = 'vi'
): string {
  const isEn = locale === 'en';
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    return isEn ? 'Contact for quote' : 'Liên hệ báo giá';
  }
  const formatted = Math.round(amount).toLocaleString(isEn ? 'en-US' : 'vi-VN');
  const cur = (currency || 'VND').toUpperCase();
  if (cur === 'VND') {
    return `${formatted} ₫`;
  }
  return `${formatted} ${cur}`;
}

/**
 * Checks whether an image URL is safe to fetch server-side for OG card compositing
 * (HTTPS public raster image only — blocks SSRF to loopback/private networks and SVGs).
 */
export function isSafeOgRasterImageUrl(url: string | undefined | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return !/\.svg(\?.*)?$/i.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (PRIVATE_HOST_PATTERN.test(parsed.hostname)) return false;
    if (/\.svg$/i.test(parsed.pathname)) return false;
    return true;
  } catch {
    return false;
  }
}
