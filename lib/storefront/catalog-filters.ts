export interface AttributeFilterPair {
  key: string;
  value: string;
}

export interface PriceRangeBounds {
  min: number;
  max: number;
  currency: string;
}

export interface PriceRangePreset {
  id: string;
  label: string;
  minPrice?: number;
  maxPrice?: number;
}

const ATTR_SEPARATOR = '::';

/**
 * Encodes an attribute filter key/value pair into a URL query parameter token.
 */
export function encodeAttrFilter(key: string, value: string): string {
  return `${key.trim()}${ATTR_SEPARATOR}${value.trim()}`;
}

/**
 * Parses URL `attr` query parameter(s) (`Key::Value`) into validated pairs.
 */
export function parseAttrFilters(
  raw: string | string[] | undefined | null
): AttributeFilterPair[] {
  if (!raw) return [];
  const entries = Array.isArray(raw) ? raw : [raw];
  const seen = new Set<string>();
  const result: AttributeFilterPair[] = [];

  for (const entry of entries) {
    if (typeof entry !== 'string') continue;
    const idx = entry.indexOf(ATTR_SEPARATOR);
    if (idx <= 0) continue;
    const key = entry.slice(0, idx).trim().slice(0, 80);
    const value = entry.slice(idx + ATTR_SEPARATOR.length).trim().slice(0, 120);
    if (!key || !value) continue;
    const dedupeKey = `${key.toLowerCase()}::${value.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    result.push({ key, value });
    if (result.length >= 8) break;
  }

  return result;
}

/**
 * Parses a price query param string into a safe non-negative integer, or undefined.
 */
export function parsePriceParam(
  raw: string | string[] | undefined | null
): number | undefined {
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (typeof first !== 'string') return undefined;
  const cleaned = first.replace(/[^\d]/g, '').trim();
  if (!cleaned) return undefined;
  const num = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return num;
}

/**
 * Normalizes a min/max pair so minPrice <= maxPrice when both are set.
 */
export function normalizePriceRange(
  minPrice?: number,
  maxPrice?: number
): { minPrice?: number; maxPrice?: number } {
  if (
    typeof minPrice === 'number' &&
    typeof maxPrice === 'number' &&
    minPrice > maxPrice
  ) {
    return { minPrice: maxPrice, maxPrice: minPrice };
  }
  return { minPrice, maxPrice };
}

function formatCompactPrice(amount: number, currency: string, isEn: boolean): string {
  const cur = (currency || 'VND').toUpperCase();
  if (cur === 'VND') {
    if (amount >= 1_000_000) {
      const m = amount / 1_000_000;
      const numStr = Number.isInteger(m) ? String(m) : m.toFixed(1).replace(/\.0$/, '');
      return isEn ? `${numStr}M ₫` : `${numStr}tr`;
    }
    if (amount >= 1_000) {
      return `${Math.round(amount / 1_000)}k`;
    }
    return `${amount} ₫`;
  }
  return `${amount.toLocaleString(isEn ? 'en-US' : 'vi-VN')} ${cur}`;
}

/**
 * Generates 4 intuitive price range presets adapted to the active catalog's min/max bounds.
 */
export function buildAdaptivePricePresets(
  bounds: PriceRangeBounds | null | undefined,
  locale: 'vi' | 'en'
): PriceRangePreset[] {
  const isEn = locale === 'en';
  const currency = (bounds?.currency || 'VND').toUpperCase();

  if (!bounds || bounds.max <= 0 || bounds.max <= bounds.min) {
    if (currency === 'VND') {
      return [
        {
          id: 'under-2m',
          label: isEn ? 'Under 2M ₫' : 'Dưới 2 triệu',
          maxPrice: 2_000_000,
        },
        {
          id: '2m-5m',
          label: isEn ? '2M – 5M ₫' : '2 – 5 triệu',
          minPrice: 2_000_000,
          maxPrice: 5_000_000,
        },
        {
          id: '5m-15m',
          label: isEn ? '5M – 15M ₫' : '5 – 15 triệu',
          minPrice: 5_000_000,
          maxPrice: 15_000_000,
        },
        {
          id: 'over-15m',
          label: isEn ? 'Over 15M ₫' : 'Trên 15 triệu',
          minPrice: 15_000_000,
        },
      ];
    }
    return [];
  }

  const span = bounds.max - bounds.min;
  const roundStep =
    currency === 'VND'
      ? span >= 20_000_000
        ? 1_000_000
        : span >= 2_000_000
          ? 500_000
          : span >= 200_000
            ? 50_000
            : 10_000
      : span >= 1_000
        ? 100
        : 10;

  const snap = (v: number) => Math.max(roundStep, Math.round(v / roundStep) * roundStep);
  const t1 = snap(bounds.min + span * 0.25);
  const t2 = snap(bounds.min + span * 0.55);
  const t3 = snap(bounds.min + span * 0.8);

  const uniqueCutpoints = Array.from(new Set([t1, t2, t3]))
    .filter((v) => v > bounds.min && v < bounds.max)
    .sort((a, b) => a - b);

  if (uniqueCutpoints.length === 0) {
    const mid = snap((bounds.min + bounds.max) / 2);
    return [
      {
        id: `under-${mid}`,
        label: isEn
          ? `Under ${formatCompactPrice(mid, currency, true)}`
          : `Dưới ${formatCompactPrice(mid, currency, false)}`,
        maxPrice: mid,
      },
      {
        id: `over-${mid}`,
        label: isEn
          ? `From ${formatCompactPrice(mid, currency, true)}`
          : `Từ ${formatCompactPrice(mid, currency, false)}`,
        minPrice: mid,
      },
    ];
  }

  const presets: PriceRangePreset[] = [];
  const first = uniqueCutpoints[0];
  presets.push({
    id: `under-${first}`,
    label: isEn
      ? `Under ${formatCompactPrice(first, currency, true)}`
      : `Dưới ${formatCompactPrice(first, currency, false)}`,
    maxPrice: first,
  });

  for (let i = 0; i < uniqueCutpoints.length - 1; i += 1) {
    const lo = uniqueCutpoints[i];
    const hi = uniqueCutpoints[i + 1];
    presets.push({
      id: `${lo}-${hi}`,
      label: `${formatCompactPrice(lo, currency, isEn)} – ${formatCompactPrice(hi, currency, isEn)}`,
      minPrice: lo,
      maxPrice: hi,
    });
  }

  const last = uniqueCutpoints[uniqueCutpoints.length - 1];
  presets.push({
    id: `over-${last}`,
    label: isEn
      ? `Over ${formatCompactPrice(last, currency, true)}`
      : `Trên ${formatCompactPrice(last, currency, false)}`,
    minPrice: last,
  });

  return presets;
}
