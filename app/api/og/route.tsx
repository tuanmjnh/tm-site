import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  formatOgPriceText,
  isSafeOgRasterImageUrl,
  truncateOgText,
  type DynamicOgCardType,
} from '@/lib/seo/og-url';
import { getServerEnv } from '@/lib/config/env';
import {
  loadBootstrap,
  loadContentBySlug,
  loadProductBySlug,
} from '@/server/loaders/storefront';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const SAFE_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,180}$/i;

async function resolveSafeRasterDataUri(
  rawUrl: string | undefined
): Promise<string | null> {
  if (!isSafeOgRasterImageUrl(rawUrl) || !rawUrl) return null;
  const trimmed = rawUrl.trim();

  // Read local public/ raster files directly from disk to avoid loopback HTTP fetches
  if (trimmed.startsWith('/')) {
    const cleanRel = trimmed.split('?')[0].replace(/^\/+/, '');
    if (!cleanRel || cleanRel.includes('..')) return null;
    const publicDir = path.resolve(process.cwd(), 'public');
    const resolved = path.resolve(publicDir, cleanRel);
    if (!resolved.startsWith(`${publicDir}${path.sep}`)) return null;
    try {
      const buf = await fs.readFile(resolved);
      if (buf.byteLength === 0 || buf.byteLength > 2_500_000) return null;
      const ext = path.extname(resolved).toLowerCase();
      const mime =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.gif'
              ? 'image/gif'
              : 'image/jpeg';
      return `data:${mime};base64,${buf.toString('base64')}`;
    } catch {
      return null;
    }
  }

  // Fetch public HTTPS raster image with a strict timeout & size cap
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2200);
  try {
    const res = await fetch(trimmed, {
      signal: controller.signal,
      headers: { Accept: 'image/png,image/jpeg,image/webp' },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type')?.split(';')[0]?.trim();
    if (
      !contentType ||
      !['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(
        contentType.toLowerCase()
      )
    ) {
      return null;
    }
    const arrayBuf = await res.arrayBuffer();
    if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 2_500_000) {
      return null;
    }
    return `data:${contentType};base64,${Buffer.from(arrayBuf).toString('base64')}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const rawType = searchParams.get('type');
  const cardType: DynamicOgCardType =
    rawType === 'product' || rawType === 'article' ? rawType : 'brand';
  const rawSlug = searchParams.get('slug')?.trim() ?? '';
  const locale: 'vi' | 'en' =
    searchParams.get('locale') === 'en' ? 'en' : 'vi';
  const isEn = locale === 'en';
  const { appUrl } = getServerEnv();
  const hostLabel = (() => {
    try {
      return new URL(appUrl).hostname;
    } catch {
      return 'tm-site';
    }
  })();

  let brandName = 'TM-Site';
  let kicker = isEn ? 'Official Storefront' : 'Cửa hàng chính hãng';
  let title = 'TM-Site';
  let subtitle = isEn
    ? 'Architectural lighting, CNC workspaces & precision hardware.'
    : 'Thiết bị kiến trúc, nội thất tinh gọn và phần cứng chính xác.';
  let footerLeft = hostLabel;
  let footerRight = '';
  let highlightMetric = '';
  let specRows: { label: string; value: string }[] = [];
  let imageUrl: string | undefined;

  try {
    const bootRes = await loadBootstrap(locale);
    brandName = bootRes.data.brand.name || brandName;
    title = bootRes.data.brand.tagline
      ? `${brandName} — ${bootRes.data.brand.tagline}`
      : brandName;
    subtitle = bootRes.data.brand.description || subtitle;
    footerRight = bootRes.data.contact.phone || '';
    if (bootRes.data.contact.locations.length > 0) {
      specRows = [
        {
          label: isEn ? 'Showrooms' : 'Hệ thống chi nhánh',
          value: String(bootRes.data.contact.locations.length),
        },
        {
          label: isEn ? 'Hotline' : 'Tư vấn trực tiếp',
          value: bootRes.data.contact.phone || hostLabel,
        },
      ];
    }
  } catch {
    // Keep clean brand fallback when DB is temporarily unreachable
  }

  if (cardType === 'product' && SAFE_SLUG_PATTERN.test(rawSlug)) {
    try {
      const prodRes = await loadProductBySlug(rawSlug, locale);
      if (prodRes.data) {
        const product = prodRes.data;
        const metaParts = [product.category.name];
        if (product.brand?.name) metaParts.push(product.brand.name);
        if (product.sku) metaParts.push(product.sku);
        kicker = metaParts.join('  ·  ');
        title = product.name;
        subtitle =
          product.shortDescription ||
          (isEn
            ? 'Explore technical specifications, variants, and direct pricing.'
            : 'Xem thông số kỹ thuật chi tiết, các phiên bản và báo giá chính hãng.');
        highlightMetric = formatOgPriceText(
          product.price?.amount,
          product.price?.currency,
          locale
        );
        footerLeft = product.model3d?.url
          ? isEn
            ? '3D Interactive View · Full Specs'
            : 'Hỗ trợ xem 3D 360° · Phiếu thông số'
          : isEn
            ? 'Official Specifications & Warranty'
            : 'Thông số chính hãng & Bảo hành';
        specRows = product.attributes.slice(0, 3).map((a) => ({
          label: truncateOgText(a.label, 24),
          value: truncateOgText(a.value, 32),
        }));
        imageUrl = product.thumbnail.url;
      }
    } catch {
      // Fall back to branded card if product lookup fails
    }
  } else if (cardType === 'article' && SAFE_SLUG_PATTERN.test(rawSlug)) {
    try {
      const contentRes = await loadContentBySlug(rawSlug, locale);
      if (contentRes.data) {
        const article = contentRes.data;
        kicker = article.category
          ? `${article.category}  ·  ${isEn ? 'Journal' : 'Bài viết'}`
          : isEn
            ? 'Editorial Journal'
            : 'Bài viết & Kiến thức';
        title = article.title;
        subtitle = article.excerpt || subtitle;
        footerLeft = article.author || brandName;
        if (article.publishedAt) {
          footerRight = article.publishedAt.slice(0, 10);
        }
        imageUrl = article.cover?.url;
      }
    } catch {
      // Fall back to branded card if article lookup fails
    }
  }

  const imageDataUri = await resolveSafeRasterDataUri(imageUrl);
  const safeTitle = truncateOgText(title, 78);
  const safeSubtitle = truncateOgText(subtitle, 150);
  const safeKicker = truncateOgText(kicker, 64);
  const safeBrand = truncateOgText(brandName, 36);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0f1217',
          color: '#f8fafc',
          padding: '52px 56px',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Top brand bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #262c36',
            paddingBottom: '22px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '9px',
                backgroundColor: '#f8fafc',
                color: '#0f1217',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
                fontWeight: 700,
              }}
            >
              {safeBrand.slice(0, 2).toUpperCase()}
            </div>
            <span
              style={{
                fontSize: '24px',
                fontWeight: 700,
                letterSpacing: '-0.02em',
                color: '#f8fafc',
              }}
            >
              {safeBrand}
            </span>
          </div>

          <span
            style={{
              fontSize: '17px',
              color: '#94a3b8',
              letterSpacing: '0.02em',
            }}
          >
            {hostLabel}
          </span>
        </div>

        {/* Main 2-column editorial content */}
        <div
          style={{
            display: 'flex',
            flex: 1,
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '44px',
            paddingTop: '28px',
            paddingBottom: '28px',
          }}
        >
          {/* Left typography block */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              flex: 1,
              gap: '16px',
            }}
          >
            <span
              style={{
                fontSize: '18px',
                fontWeight: 500,
                color: '#93c5fd',
                letterSpacing: '0.01em',
              }}
            >
              {safeKicker}
            </span>

            <div
              style={{
                fontSize: safeTitle.length > 48 ? '40px' : '48px',
                fontWeight: 700,
                lineHeight: 1.15,
                letterSpacing: '-0.025em',
                color: '#f8fafc',
                display: 'flex',
              }}
            >
              {safeTitle}
            </div>

            {safeSubtitle && (
              <div
                style={{
                  fontSize: '21px',
                  lineHeight: 1.45,
                  color: '#cbd5e1',
                  display: 'flex',
                }}
              >
                {safeSubtitle}
              </div>
            )}

            {highlightMetric && (
              <div
                style={{
                  marginTop: '8px',
                  fontSize: '34px',
                  fontWeight: 700,
                  color: '#ffffff',
                  letterSpacing: '-0.01em',
                  display: 'flex',
                }}
              >
                {highlightMetric}
              </div>
            )}
          </div>

          {/* Right visual frame or structured spec panel */}
          {imageDataUri ? (
            <div
              style={{
                width: '390px',
                height: '360px',
                borderRadius: '18px',
                border: '1px solid #2b323d',
                backgroundColor: '#181d25',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageDataUri}
                alt={safeTitle}
                width={390}
                height={360}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
            </div>
          ) : (
            <div
              style={{
                width: '350px',
                borderRadius: '18px',
                border: '1px solid #262c36',
                backgroundColor: '#161b23',
                padding: '28px',
                display: 'flex',
                flexDirection: 'column',
                gap: '18px',
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  fontSize: '15px',
                  fontWeight: 600,
                  color: '#94a3b8',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                }}
              >
                {cardType === 'product'
                  ? isEn
                    ? 'Key Specifications'
                    : 'Thông số nổi bật'
                  : isEn
                    ? 'Direct Storefront'
                    : 'Thông tin chính thức'}
              </span>

              {specRows.length > 0 ? (
                specRows.map((row) => (
                  <div
                    key={`${row.label}-${row.value}`}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      borderTop: '1px solid #262c36',
                      paddingTop: '12px',
                    }}
                  >
                    <span style={{ fontSize: '14px', color: '#94a3b8' }}>
                      {row.label}
                    </span>
                    <span
                      style={{
                        fontSize: '18px',
                        fontWeight: 600,
                        color: '#f8fafc',
                      }}
                    >
                      {row.value}
                    </span>
                  </div>
                ))
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    borderTop: '1px solid #262c36',
                    paddingTop: '14px',
                  }}
                >
                  <span style={{ fontSize: '18px', color: '#e2e8f0' }}>
                    {isEn
                      ? 'Catalog · 3D View · Spec Sheet'
                      : 'Danh mục · Xem 3D · Phiếu thông số'}
                  </span>
                  <span style={{ fontSize: '15px', color: '#94a3b8' }}>
                    {isEn
                      ? 'Direct quotation & showroom consultation'
                      : 'Tư vấn kỹ thuật & báo giá trực tiếp'}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom quiet metadata footer */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid #262c36',
            paddingTop: '18px',
            fontSize: '17px',
            color: '#94a3b8',
          }}
        >
          <span>{truncateOgText(footerLeft, 58)}</span>
          <span>{truncateOgText(footerRight, 34)}</span>
        </div>
      </div>
    ),
    {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      headers: {
        'Cache-Control':
          'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
      },
    }
  );
}
