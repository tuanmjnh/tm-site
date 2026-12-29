import 'server-only';

import crypto from 'node:crypto';
import type { Metadata } from 'next';
import { cache } from 'react';
import { z } from 'zod';
import { assertNoPrivatePublicFields } from '@tuanmjnh/tm-admin-contracts/public/v1';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { CACHE_TAGS } from '@/lib/cache/policy';
import { withServerTtlCache } from '@/lib/cache/server-memory-cache';
import {
  LEGAL_SLUG_ALIASES,
  resolveCompanyTokens,
  type CompanyTokenSource,
} from '@/lib/content/company-tokens';
import { sanitizeRichHtml } from '@/lib/sanitize/html';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { buildDynamicOgImageUrl } from '@/lib/seo/og-url';
import {
  loadBootstrap,
  loadCompanyTokenSource,
} from '@/server/loaders/storefront';

export type LegalPageKind = 'privacy' | 'terms';

export interface LegalPageConfig {
  kind: LegalPageKind;
  primarySlug: 'chinh-sach-bao-mat' | 'dieu-khoan-su-dung';
  aliases: readonly string[];
  canonicalPath: '/privacy' | '/terms';
}

export const LEGAL_PAGE_CONFIGS: Record<LegalPageKind, LegalPageConfig> = {
  privacy: {
    kind: 'privacy',
    primarySlug: 'chinh-sach-bao-mat',
    aliases: LEGAL_SLUG_ALIASES['chinh-sach-bao-mat'],
    canonicalPath: '/privacy',
  },
  terms: {
    kind: 'terms',
    primarySlug: 'dieu-khoan-su-dung',
    aliases: LEGAL_SLUG_ALIASES['dieu-khoan-su-dung'],
    canonicalPath: '/terms',
  },
};

/**
 * Matches tm-admin Cache-Control: s-maxage=60, stale-while-revalidate=300
 */
export const LEGAL_PAGE_REVALIDATE_SECONDS = 60;
const LEGAL_PAGE_STALE_WHILE_REVALIDATE_MS = 300_000;
const LEGAL_PAGE_FETCH_TIMEOUT_MS = 6000;

const LegalPageItemSchema = z.object({
  id: z.string().optional(),
  slug: z.string(),
  title: z.string(),
  body: z.string().default(''),
  updatedAt: z.string().optional(),
  seo: z
    .object({
      title: z.string().optional(),
      description: z.string().optional(),
    })
    .optional(),
});

const LegalPagesApiResponseSchema = z.object({
  locale: z.string().optional(),
  total: z.number().optional(),
  items: z.array(LegalPageItemSchema).default([]),
});

export interface ResolvedLegalPage {
  kind: LegalPageKind;
  locale: 'vi' | 'en';
  slug: string;
  canonicalPath: '/privacy' | '/terms';
  source: 'api' | 'fallback';
  title: string;
  bodyHtml: string;
  updatedAt: string | null;
  seo: {
    title: string;
    description: string;
  };
  /** Used strictly for the minimal static fallback (never hardcoded contact info) */
  fallbackBrandName: string;
  fallbackContactEmail: string | null;
}

function normalizeIsoDate(raw: string | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function formatLegalUpdatedDate(
  isoDate: string | null,
  locale: 'vi' | 'en'
): string | null {
  if (!isoDate) return null;
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'vi-VN', {
    dateStyle: 'long',
  }).format(date);
}

async function fetchLegalPageBySlug(
  adminApiUrl: string,
  adminApiToken: string | null,
  locale: 'vi' | 'en',
  slug: string,
  config: LegalPageConfig
): Promise<z.infer<typeof LegalPageItemSchema> | null> {
  const endpoint = new URL('/api/v1/public/pages', adminApiUrl);
  endpoint.searchParams.set('locale', locale);
  endpoint.searchParams.set('slug', slug);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Request-Id': crypto.randomUUID(),
    'X-TM-Client': 'tm-site-bff',
  };
  if (adminApiToken) {
    headers.Authorization = `Bearer ${adminApiToken}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LEGAL_PAGE_FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint.toString(), {
      method: 'GET',
      headers,
      signal: controller.signal,
      next: {
        revalidate: LEGAL_PAGE_REVALIDATE_SECONDS,
        tags: [
          CACHE_TAGS.content,
          ...config.aliases.map((alias) => CACHE_TAGS.contentItem(alias)),
        ],
      },
    });

    if (!response.ok) {
      return null;
    }

    const json: unknown = await response.json();
    const parsed = LegalPagesApiResponseSchema.safeParse(json);
    if (!parsed.success || parsed.data.items.length === 0) {
      return null;
    }

    assertNoPrivatePublicFields(parsed.data);

    const aliasSet = new Set(config.aliases.map((s) => s.toLowerCase()));
    const matched =
      parsed.data.items.find((item) =>
        aliasSet.has(item.slug.trim().toLowerCase())
      ) ?? parsed.data.items[0];

    if (!matched || !matched.title.trim() || !matched.body.trim()) {
      return null;
    }

    return matched;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLegalPageFromAdminApi(
  adminApiUrl: string,
  adminApiToken: string | null,
  locale: 'vi' | 'en',
  config: LegalPageConfig
): Promise<z.infer<typeof LegalPageItemSchema> | null> {
  for (const alias of config.aliases) {
    const item = await fetchLegalPageBySlug(
      adminApiUrl,
      adminApiToken,
      locale,
      alias,
      config
    );
    if (item) return item;
  }
  return null;
}

async function getSafeCompanyTokens(locale: 'vi' | 'en'): Promise<CompanyTokenSource> {
  try {
    return await loadCompanyTokenSource(locale);
  } catch {
    try {
      const { data: bootstrap } = await loadBootstrap(locale);
      return {
        brandName: bootstrap.brand.name || '',
        companyName: bootstrap.brand.legalName || bootstrap.brand.name || '',
        email: bootstrap.contact.email || '',
        phone: bootstrap.contact.phone || '',
        address: bootstrap.contact.address || '',
      };
    } catch {
      return {};
    }
  }
}

/**
 * Single Source of Truth loader for Privacy Policy & Terms of Service.
 * Fetches GET {TM_ADMIN_API_URL}/api/v1/public/pages?locale={locale}&slug={slug}
 * (trying canonical slug + aliases) with 60s revalidation / 300s stale-while-revalidate.
 * Sanitizes HTML first and runs resolveCompanyTokens as defense-in-depth so zero raw
 * {{TOKEN}} placeholders can ever reach the UI.
 */
export const loadLegalPage = cache(
  async (
    kind: LegalPageKind,
    explicitLocale?: 'vi' | 'en'
  ): Promise<ResolvedLegalPage> => {
    const env = getServerEnv();
    const locale = explicitLocale ?? (await getServerLocale());
    const config = LEGAL_PAGE_CONFIGS[kind];
    const isEn = locale === 'en';

    const companyTokens = await getSafeCompanyTokens(locale);
    const brandName = companyTokens.brandName?.trim() || '';
    const contactEmail = companyTokens.email?.trim() || null;

    if (env.adminApiUrl) {
      let apiItem: z.infer<typeof LegalPageItemSchema> | null = null;
      try {
        apiItem = await withServerTtlCache(
          `api:legal-page:${locale}:${config.primarySlug}`,
          LEGAL_PAGE_REVALIDATE_SECONDS * 1000,
          async () => {
            const item = await fetchLegalPageFromAdminApi(
              env.adminApiUrl!,
              env.adminApiToken,
              locale,
              config
            );
            if (!item) {
              throw new Error('LEGAL_PAGE_UNAVAILABLE');
            }
            return item;
          },
          {
            tags: [
              CACHE_TAGS.content,
              ...config.aliases.map((alias) => CACHE_TAGS.contentItem(alias)),
            ],
            staleWhileRevalidateMs: LEGAL_PAGE_STALE_WHILE_REVALIDATE_MS,
          }
        );
      } catch {
        apiItem = null;
      }

      if (apiItem) {
        const title = resolveCompanyTokens(apiItem.title.trim(), companyTokens);
        const seoTitle = resolveCompanyTokens(
          apiItem.seo?.title?.trim() || title,
          companyTokens
        );
        const rawSeoDesc =
          apiItem.seo?.description?.trim() ||
          (kind === 'privacy'
            ? isEn
              ? `Privacy Policy for ${brandName || 'this storefront'}.`
              : `Chính sách bảo mật thông tin của ${brandName || 'website'}.`
            : isEn
              ? `Terms of Service for ${brandName || 'this storefront'}.`
              : `Điều khoản sử dụng dịch vụ của ${brandName || 'website'}.`);
        const seoDescription = resolveCompanyTokens(rawSeoDesc, companyTokens);

        // Sanitize HTML first, then resolve any remaining {{TOKEN}} placeholders with HTML escaping
        const sanitizedBody = sanitizeRichHtml(apiItem.body);
        const resolvedBodyHtml = resolveCompanyTokens(
          sanitizedBody,
          companyTokens,
          { escapeHtml: true }
        );

        return {
          kind,
          locale,
          slug: apiItem.slug || config.primarySlug,
          canonicalPath: config.canonicalPath,
          source: 'api',
          title,
          bodyHtml: resolvedBodyHtml,
          updatedAt: normalizeIsoDate(apiItem.updatedAt),
          seo: {
            title: seoTitle || title,
            description: seoDescription,
          },
          fallbackBrandName: brandName,
          fallbackContactEmail: contactEmail,
        };
      }
    }

    const fallbackTitle =
      kind === 'privacy'
        ? isEn
          ? 'Privacy Policy'
          : 'Chính sách bảo mật'
        : isEn
          ? 'Terms of Service'
          : 'Điều khoản sử dụng';

    const fallbackDescription =
      kind === 'privacy'
        ? isEn
          ? `Privacy Policy explaining how ${brandName || 'our storefront'} collects, uses, and protects personal data, including Google Sign-In.`
          : `Chính sách bảo mật trình bày cách ${brandName || 'cửa hàng'} thu thập, sử dụng và bảo vệ dữ liệu cá nhân, bao gồm đăng nhập bằng Google.`
        : isEn
          ? `Terms of Service governing accounts, Google Sign-In, and orders on ${brandName || 'our storefront'}.`
          : `Điều khoản sử dụng áp dụng cho tài khoản, đăng nhập Google và đơn hàng tại ${brandName || 'cửa hàng'}.`;

    return {
      kind,
      locale,
      slug: config.primarySlug,
      canonicalPath: config.canonicalPath,
      source: 'fallback',
      title: fallbackTitle,
      bodyHtml: '',
      updatedAt: null,
      seo: {
        title: fallbackTitle,
        description: fallbackDescription,
      },
      fallbackBrandName: brandName,
      fallbackContactEmail: contactEmail,
    };
  }
);

export async function buildLegalPageMetadata(
  kind: LegalPageKind
): Promise<Metadata> {
  const { appUrl } = getServerEnv();
  const page = await loadLegalPage(kind);
  let brandName = page.fallbackBrandName || 'Storefront';
  let titleTemplate: string | undefined;
  let ogImage: string | undefined;

  try {
    const { data: bootstrap } = await loadBootstrap(page.locale);
    if (bootstrap.brand.name) brandName = bootstrap.brand.name;
    titleTemplate = bootstrap.seo?.titleTemplate;
    ogImage = bootstrap.seo?.ogImage || bootstrap.brand.ogImageUrl;
  } catch {
    // Fallback to dynamic brand OG card below
  }

  const resolvedOgImage =
    ogImage ||
    buildDynamicOgImageUrl(appUrl, {
      type: 'brand',
      locale: page.locale,
    });

  return buildPageMetadata({
    baseUrl: appUrl,
    brandName,
    titleTemplate,
    title: page.seo.title,
    description: page.seo.description,
    canonicalPath: page.canonicalPath,
    ogImage: resolvedOgImage,
    ogImageWidth: 1200,
    ogImageHeight: 630,
  });
}
