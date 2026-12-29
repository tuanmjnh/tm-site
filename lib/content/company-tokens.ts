/**
 * Shared company placeholder resolver for static CMS pages and fallback content.
 *
 * Defense-in-depth layer for TM-Site:
 *  - Backend `/api/v1/public/pages` normally pre-resolves tokens and sanitizes HTML.
 *  - Any cached, Mongo-direct, fallback, or legacy payload carrying raw `{{TOKEN}}`
 *    placeholders is safely resolved here with HTML escaping when rendering rich HTML.
 */

export interface CompanyAddressInput {
  fullAddress?: string | null;
  address?: string | null;
  isDefault?: boolean;
  isActive?: boolean;
}

export interface CompanyTokenSource {
  brandName?: string | null;
  companyName?: string | null;
  legalName?: string | null;
  taxCode?: string | null;
  email?: string | null;
  hotline?: string | null;
  phone?: string | null;
  address?: string | null;
  addresses?: readonly CompanyAddressInput[] | null;
  website?: string | null;
}

export interface ResolveCompanyTokensOptions {
  /** HTML-escape token values before inserting into sanitized HTML markup */
  escapeHtml?: boolean;
}

export const COMPANY_TOKEN_NAMES = [
  'BRAND_NAME',
  'COMPANY_NAME',
  'TAX_CODE',
  'CONTACT_EMAIL',
  'CONTACT_PHONE',
  'COMPANY_ADDRESS',
  'WEBSITE',
] as const;

export type CompanyTokenName = (typeof COMPANY_TOKEN_NAMES)[number];

export const LEGAL_SLUG_ALIASES: Record<
  'chinh-sach-bao-mat' | 'dieu-khoan-su-dung',
  readonly string[]
> = {
  'chinh-sach-bao-mat': ['chinh-sach-bao-mat', 'privacy-policy', 'privacy'],
  'dieu-khoan-su-dung': ['dieu-khoan-su-dung', 'terms-of-service', 'terms'],
};

/**
 * Returns the canonical slug and all known aliases for legal/policy pages,
 * or `[slug]` for standard pages.
 */
export function expandStaticSlugAliases(slug: string): string[] {
  const clean = slug.trim().toLowerCase();
  for (const aliases of Object.values(LEGAL_SLUG_ALIASES)) {
    if (aliases.includes(clean)) {
      return [...aliases];
    }
  }
  return slug.trim() ? [slug.trim()] : [];
}

export function resolveCanonicalLegalSlug(
  slug: string
): 'chinh-sach-bao-mat' | 'dieu-khoan-su-dung' | null {
  const clean = slug.trim().toLowerCase();
  if (LEGAL_SLUG_ALIASES['chinh-sach-bao-mat'].includes(clean)) {
    return 'chinh-sach-bao-mat';
  }
  if (LEGAL_SLUG_ALIASES['dieu-khoan-su-dung'].includes(clean)) {
    return 'dieu-khoan-su-dung';
  }
  return null;
}

export function escapeHtmlValue(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function pickDefaultAddress(company: CompanyTokenSource): string {
  const list = Array.isArray(company.addresses) ? company.addresses : [];
  if (list.length > 0) {
    const activeList = list.filter((item) => item && item.isActive !== false);
    const candidates = activeList.length > 0 ? activeList : list;
    const preferred =
      candidates.find((item) => item.isDefault && (item.fullAddress || item.address)) ??
      candidates.find((item) => Boolean(item.fullAddress?.trim() || item.address?.trim()));
    const resolved =
      preferred?.fullAddress?.trim() || preferred?.address?.trim() || '';
    if (resolved) return resolved;
  }
  return company.address?.trim() || '';
}

export function resolveCompanyTokenMap(
  company: CompanyTokenSource
): Record<CompanyTokenName, string> {
  const brandName = company.brandName?.trim() || '';
  const companyName =
    company.companyName?.trim() || company.legalName?.trim() || brandName;

  return {
    BRAND_NAME: brandName,
    COMPANY_NAME: companyName,
    TAX_CODE: company.taxCode?.trim() ?? '',
    CONTACT_EMAIL: company.email?.trim() || '',
    CONTACT_PHONE: company.hotline?.trim() || company.phone?.trim() || '',
    COMPANY_ADDRESS: pickDefaultAddress(company),
    WEBSITE: company.website?.trim() || '',
  };
}

const TOKEN_RE =
  /\{\{\s*(BRAND_NAME|COMPANY_NAME|TAX_CODE|CONTACT_EMAIL|CONTACT_PHONE|COMPANY_ADDRESS|WEBSITE)\s*\}\}/g;

const EMPTY_TAX_PAREN_RE =
  /\s*\(\s*(?:MST|Mã\s*số\s*thuế|Tax\s*ID|Tax\s*Code)\s*[:\-–—]?\s*\)/gi;

const EMPTY_GENERIC_PAREN_RE = /(?:\s+\(\s*\)|(?<![A-Za-z0-9_])\(\s*\))/g;

const EMPTY_LABEL_ONLY_RE =
  /^(?:website|trang\s*web|mã\s*số\s*thuế|mst|tax\s*id|tax\s*code|địa\s*chỉ|address|hotline|điện\s*thoại|phone|email|liên\s*hệ|contact|thương\s*hiệu|brand|đơn\s*vị\s*pháp\s*nhân|company)\s*[:\-–—]?\s*$/i;

function cleanupEmptyHtmlSegments(html: string): string {
  // Remove empty parenthetical fragments like "(MST: )", "(Tax ID: )", " ()"
  let out = html
    .replace(EMPTY_TAX_PAREN_RE, '')
    .replace(EMPTY_GENERIC_PAREN_RE, '');

  // Clean middot-separated segments inside <li>...</li> and remove empty label-only <li> entries
  out = out.replace(/<li>([\s\S]*?)<\/li>/gi, (_match, rawInner: string) => {
    const rawParts = rawInner.split(/\s*[·•]\s*/);
    const keptParts = rawParts.filter((part) => {
      const textOnly = part
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!textOnly) return false;
      return !EMPTY_LABEL_ONLY_RE.test(textOnly);
    });

    if (keptParts.length === 0) {
      return '';
    }

    const cleanedInner = keptParts
      .join(' · ')
      .replace(EMPTY_TAX_PAREN_RE, '')
      .replace(EMPTY_GENERIC_PAREN_RE, '')
      .replace(/\s+([,.;:!?])/g, '$1')
      .replace(/\s{2,}/g, ' ')
      .trim();

    return cleanedInner ? `<li>${cleanedInner}</li>` : '';
  });

  // Remove empty <ul></ul> or <ol></ol> if every <li> inside was stripped
  out = out.replace(/<(ul|ol)>\s*<\/\1>/gi, '');

  return out;
}

function cleanupEmptyPlainText(text: string): string {
  const withoutParens = text
    .replace(EMPTY_TAX_PAREN_RE, '')
    .replace(EMPTY_GENERIC_PAREN_RE, '');

  const keptParts = withoutParens
    .split(/\s*[·•]\s*/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !EMPTY_LABEL_ONLY_RE.test(part));

  return keptParts
    .join(' · ')
    .replace(/^\s*[\-–—]\s*/, '')
    .replace(/\s*[\-–—]\s*$/, '')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Replaces `{{BRAND_NAME}}`, `{{COMPANY_NAME}}`, `{{TAX_CODE}}`, `{{CONTACT_EMAIL}}`,
 * `{{CONTACT_PHONE}}`, `{{COMPANY_ADDRESS}}`, and `{{WEBSITE}}` (allowing optional
 * whitespace inside braces).
 *
 * When `escapeHtml: true`, values are HTML-escaped before insertion (run after HTML sanitization).
 * Also strips empty optional fragments such as `(MST: )`, `(Tax ID: )`, and label-only `<li>` items.
 */
export function resolveCompanyTokens(
  input: string | null | undefined,
  company: CompanyTokenSource,
  options: ResolveCompanyTokensOptions = {}
): string {
  if (!input) return '';
  const { escapeHtml = false } = options;
  const map = resolveCompanyTokenMap(company);

  const replaced = input.replace(TOKEN_RE, (_match, rawKey: CompanyTokenName) => {
    const rawValue = map[rawKey] ?? '';
    return escapeHtml ? escapeHtmlValue(rawValue) : rawValue;
  });

  if (escapeHtml) {
    return cleanupEmptyHtmlSegments(replaced);
  }
  return cleanupEmptyPlainText(replaced);
}
