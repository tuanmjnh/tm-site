import 'server-only';
import fs from 'node:fs';
import path from 'node:path';

export interface PublicTenantBrandJson {
  name?: string;
  shortName?: string;
  tagline?: string;
  description?: string;
  primaryColor?: string;
  accentColor?: string;
  backgroundColor?: string;
  themeColor?: string;
  gradientFrom?: string;
  gradientTo?: string;
  monogram?: string;
}

export interface ResolvedPublicTenantBranding {
  tenantDir: string;
  brand: Required<PublicTenantBrandJson>;
  assets: {
    logo: string;
    appleTouchIcon: string;
    pwa192: string;
    pwa384: string;
    pwa512: string;
    pwaMaskable192: string;
    pwaMaskable512: string;
  };
}

const DEFAULT_BRAND: Required<PublicTenantBrandJson> = {
  name: 'TM-Site',
  shortName: 'TM-Site',
  tagline: 'Thiết bị kiến trúc & không gian làm việc tinh gọn',
  description:
    'Cửa hàng trực tuyến chính hãng đồng bộ dữ liệu công khai từ TM-Admin.',
  primaryColor: '#4f46e5',
  accentColor: '#38bdf8',
  backgroundColor: '#0b101d',
  themeColor: '#0b101d',
  gradientFrom: '#0f172a',
  gradientTo: '#312e81',
  monogram: 'TM',
};

function sanitizeTenantDirSegment(raw: string | undefined): string {
  if (!raw) return 'default';
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  return cleaned || 'default';
}

function readBrandJson(filePath: string): PublicTenantBrandJson {
  try {
    if (!fs.existsSync(filePath)) return {};
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const obj = parsed as Record<string, unknown>;
    const pick = (key: keyof PublicTenantBrandJson): string | undefined => {
      const v = obj[key];
      return typeof v === 'string' && v.trim() ? v.trim() : undefined;
    };
    return {
      name: pick('name'),
      shortName: pick('shortName'),
      tagline: pick('tagline'),
      description: pick('description'),
      primaryColor: pick('primaryColor'),
      accentColor: pick('accentColor'),
      backgroundColor: pick('backgroundColor'),
      themeColor: pick('themeColor'),
      gradientFrom: pick('gradientFrom'),
      gradientTo: pick('gradientTo'),
      monogram: pick('monogram'),
    };
  } catch {
    return {};
  }
}

function resolveTenantFile(
  tenantsRoot: string,
  tenantDir: string,
  candidates: readonly string[],
  fallbackUrl: string
): string {
  for (const dir of tenantDir === 'default' ? ['default'] : [tenantDir, 'default']) {
    for (const filename of candidates) {
      const fullPath = path.join(tenantsRoot, dir, filename);
      if (fs.existsSync(fullPath)) {
        return `/tenants/${dir}/${filename}`;
      }
    }
  }
  return fallbackUrl;
}

/**
 * Resolves static tenant branding from `public/tenants/<tenantCode>/`
 * with graceful fallback to `public/tenants/default/`.
 */
export function resolvePublicTenantBranding(
  tenantCode?: string
): ResolvedPublicTenantBranding {
  const tenantsRoot = path.join(process.cwd(), 'public', 'tenants');
  const requested = sanitizeTenantDirSegment(
    tenantCode ?? process.env.TM_ADMIN_TENANT_CODE
  );

  const requestedDirPath = path.join(tenantsRoot, requested);
  const tenantDir =
    requested !== 'default' && fs.existsSync(requestedDirPath)
      ? requested
      : 'default';

  const defaultBrand = readBrandJson(
    path.join(tenantsRoot, 'default', 'brand.json')
  );
  const activeBrand =
    tenantDir !== 'default'
      ? readBrandJson(path.join(tenantsRoot, tenantDir, 'brand.json'))
      : {};

  const brand: Required<PublicTenantBrandJson> = {
    ...DEFAULT_BRAND,
    ...defaultBrand,
    ...activeBrand,
  };

  const assets = {
    logo: resolveTenantFile(
      tenantsRoot,
      tenantDir,
      ['logo.svg', 'logo.png', 'logo.webp'],
      '/icon.svg'
    ),
    appleTouchIcon: resolveTenantFile(
      tenantsRoot,
      tenantDir,
      ['apple-touch-icon.png'],
      '/tenants/default/apple-touch-icon.png'
    ),
    pwa192: resolveTenantFile(
      tenantsRoot,
      tenantDir,
      ['pwa-192.png', 'pwa-192x192.png'],
      '/tenants/default/pwa-192.png'
    ),
    pwa384: resolveTenantFile(
      tenantsRoot,
      tenantDir,
      ['pwa-384.png', 'pwa-384x384.png'],
      '/tenants/default/pwa-384.png'
    ),
    pwa512: resolveTenantFile(
      tenantsRoot,
      tenantDir,
      ['pwa-512.png', 'pwa-512x512.png'],
      '/tenants/default/pwa-512.png'
    ),
    pwaMaskable192: resolveTenantFile(
      tenantsRoot,
      tenantDir,
      ['pwa-maskable-192.png', 'pwa-maskable-192x192.png'],
      '/tenants/default/pwa-maskable-192.png'
    ),
    pwaMaskable512: resolveTenantFile(
      tenantsRoot,
      tenantDir,
      ['pwa-maskable-512.png', 'pwa-maskable-512x512.png'],
      '/tenants/default/pwa-maskable-512.png'
    ),
  };

  return { tenantDir, brand, assets };
}
