const VIETNAMESE_CHAR_PATTERNS: Record<string, string> = {
  a: '[aàáảãạăằắẳẵặâầấẩẫậ][\u0300-\u036f]*',
  e: '[eèéẻẽẹêềếểễệ][\u0300-\u036f]*',
  i: '[iìíỉĩị][\u0300-\u036f]*',
  o: '[oòóỏõọôồốổỗộơờớởỡợ][\u0300-\u036f]*',
  u: '[uùúủũụưừứửữự][\u0300-\u036f]*',
  y: '[yỳýỷỹỵ][\u0300-\u036f]*',
  d: '[dđ]',
};

const MAX_SEARCH_LENGTH = 500;
const MAX_SEARCH_TOKENS = 16;

function escapeRegexChar(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Strips Vietnamese diacritics (supporting both precomposed NFC and decomposed NFD)
 * and folds `đ`/`Đ` to `d` for accent-insensitive matching.
 */
export function normalizeVietnameseSearchText(input: string): string {
  if (!input) return '';
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeSearchQuery(rawQuery: string): string[] {
  const normalized = normalizeVietnameseSearchText(
    rawQuery.trim().slice(0, MAX_SEARCH_LENGTH)
  );
  if (!normalized) return [];
  return normalized.split(' ').filter(Boolean).slice(0, MAX_SEARCH_TOKENS);
}

/**
 * Returns true when every query token appears in the haystack, matching both
 * accented ("hưởng", "đèn bàn") and unaccented ("huong", "den ban") input.
 */
export function matchesVietnameseSearch(
  haystack: string,
  rawQuery: string
): boolean {
  const tokens = tokenizeSearchQuery(rawQuery);
  if (tokens.length === 0) return true;
  const hayNorm = normalizeVietnameseSearchText(haystack);
  return tokens.every((token) => hayNorm.includes(token));
}

/**
 * Scores a match so exact accented queries rank above accent-folded matches:
 * 3 = exact accented phrase, 2 = exact unaccented phrase, 1 = all tokens matched, 0 = no match.
 */
export function scoreVietnameseSearchMatch(
  haystack: string,
  rawQuery: string
): number {
  const cleanQuery = rawQuery.trim().slice(0, MAX_SEARCH_LENGTH);
  if (!cleanQuery) return 1;
  if (!matchesVietnameseSearch(haystack, cleanQuery)) return 0;

  const qLower = cleanQuery.normalize('NFC').toLowerCase().replace(/\s+/g, ' ');
  const hayLower = haystack.normalize('NFC').toLowerCase().replace(/\s+/g, ' ');
  if (hayLower.includes(qLower)) return 3;

  const qNorm = normalizeVietnameseSearchText(cleanQuery);
  const hayNorm = normalizeVietnameseSearchText(haystack);
  if (qNorm && hayNorm.includes(qNorm)) return 2;

  return 1;
}

/**
 * Builds a case- and accent-insensitive RegExp matching both NFC precomposed
 * and NFD decomposed Vietnamese characters (including `d`/`đ`).
 */
export function buildVietnameseAccentInsensitiveRegex(token: string): RegExp {
  const normalized = normalizeVietnameseSearchText(token);
  const pattern = Array.from(normalized)
    .map((ch) => VIETNAMESE_CHAR_PATTERNS[ch] ?? escapeRegexChar(ch))
    .join('');
  return new RegExp(pattern, 'i');
}
