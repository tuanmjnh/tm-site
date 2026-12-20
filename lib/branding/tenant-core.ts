import fs from 'node:fs';
import path from 'node:path';

export const TENANT_CODE_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const TENANT_CODE_MAX_LENGTH = 48;
export const TENANT_SUFFIX_REGEX = /-(admin|cms|website|web)$/;

export const LOGO_CANDIDATES = [
  'logo.svg',
  'logo.png',
  'logo.webp',
  'logo.jpg',
  'logo.jpeg',
] as const;

export const GENERATED_ASSET_FILES = [
  'apple-touch-icon.png',
  'pwa-192.png',
  'pwa-384.png',
  'pwa-512.png',
  'pwa-maskable-192.png',
  'pwa-maskable-512.png',
  'favicon.ico',
  'favicon.svg',
] as const;

export const TENANT_BRAND_ASSET_KEYS = [
  'logo',
  'appleTouchIcon',
  'pwa192',
  'pwa384',
  'pwa512',
  'pwaMaskable192',
  'pwaMaskable512',
] as const;

export interface TenantBrandMeta {
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  themeColor: string;
  gradientFrom: string;
  gradientTo: string;
  monogram: string;
}

export type PublicTenantBrandJson = Partial<TenantBrandMeta>;

export interface TenantBrandAssets {
  logo: string;
  appleTouchIcon: string;
  pwa192: string;
  pwa384: string;
  pwa512: string;
  pwaMaskable192: string;
  pwaMaskable512: string;
}

export interface TenantFavicons {
  svg: string;
  ico: string;
}

export interface ResolvedPublicTenantBranding {
  tenantCode: string;
  tenantDir: string;
  strippedCode: string | null;
  brand: TenantBrandMeta;
  assets: TenantBrandAssets;
  favicons: TenantFavicons;
}

export const BRAND_ENV_KEYS: Readonly<Record<keyof TenantBrandMeta, string>> = {
  name: 'TM_BRAND_NAME',
  shortName: 'TM_BRAND_SHORT_NAME',
  tagline: 'TM_BRAND_TAGLINE',
  description: 'TM_BRAND_DESCRIPTION',
  primaryColor: 'TM_PRIMARY_COLOR',
  accentColor: 'TM_ACCENT_COLOR',
  backgroundColor: 'TM_BG_COLOR',
  themeColor: 'TM_THEME_COLOR',
  gradientFrom: 'TM_GRADIENT_FROM',
  gradientTo: 'TM_GRADIENT_TO',
  monogram: 'TM_BRAND_MONOGRAM',
};

export const DEFAULT_BRAND_META: TenantBrandMeta = {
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

/**
 * Validates a tenant code strictly against `/^[a-z0-9]+(?:-[a-z0-9]+)*$/` (max 48 chars)
 * to prevent path traversal and invalid filesystem directory names.
 */
export function sanitizeTenantCode(
  raw: string | undefined | null
): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > TENANT_CODE_MAX_LENGTH) return null;
  if (!TENANT_CODE_REGEX.test(trimmed)) return null;
  return trimmed;
}

/**
 * Strips trailing `-(admin|cms|website|web)$` from a validated tenant code
 * (e.g. `sentuan-web` -> `sentuan`). Returns `null` if no suffix applies.
 */
export function stripTenantSuffix(tenantCode: string): string | null {
  const valid = sanitizeTenantCode(tenantCode);
  if (!valid) return null;
  if (!TENANT_SUFFIX_REGEX.test(valid)) return null;
  const stripped = valid.replace(TENANT_SUFFIX_REGEX, '');
  return sanitizeTenantCode(stripped);
}

/**
 * Resolves the requested tenant code from explicit arg, `TM_TENANT_CODE`, `TENANT_ID`,
 * or falls back to `"default"`. Any invalid value falls back safely to `"default"`.
 */
export function resolveRequestedTenantCode(
  explicitCode?: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const candidates = [explicitCode, env.TM_TENANT_CODE, env.TENANT_ID];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      const sanitized = sanitizeTenantCode(candidate);
      return sanitized ?? 'default';
    }
  }
  return 'default';
}

function isSafeChildDirectory(rootDir: string, segment: string): boolean {
  const valid = sanitizeTenantCode(segment);
  if (!valid) return false;
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(resolvedRoot, valid);
  if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) return false;
  try {
    return fs.statSync(/*turbopackIgnore: true*/ resolvedTarget).isDirectory();
  } catch {
    return false;
  }
}

function isSafeChildFile(rootDir: string, segment: string, filename: string): boolean {
  const valid = sanitizeTenantCode(segment);
  if (!valid) return false;
  if (
    filename.includes('/') ||
    filename.includes('\\') ||
    filename.includes('..') ||
    filename.includes('\0')
  ) {
    return false;
  }
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(resolvedRoot, valid, filename);
  if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) return false;
  try {
    return fs.statSync(/*turbopackIgnore: true*/ resolvedTarget).isFile();
  } catch {
    return false;
  }
}

/**
 * Resolves the active tenant directory under `tenantsRoot`:
 * 1. `public/tenants/<cleanId>/`
 * 2. `public/tenants/<stripped>/` after stripping `-(admin|cms|website|web)$`
 * 3. `public/tenants/default/`
 */
export function resolveTenantDirectory(
  tenantsRoot: string,
  requestedCode: string
): { tenantCode: string; tenantDir: string; strippedCode: string | null } {
  const cleanId = sanitizeTenantCode(requestedCode) ?? 'default';
  const strippedCode = stripTenantSuffix(cleanId);

  if (cleanId !== 'default' && isSafeChildDirectory(tenantsRoot, cleanId)) {
    return { tenantCode: cleanId, tenantDir: cleanId, strippedCode };
  }

  if (
    strippedCode &&
    strippedCode !== 'default' &&
    isSafeChildDirectory(tenantsRoot, strippedCode)
  ) {
    return { tenantCode: cleanId, tenantDir: strippedCode, strippedCode };
  }

  return { tenantCode: cleanId, tenantDir: 'default', strippedCode };
}

function pickBrandFields(
  obj: Record<string, unknown>
): PublicTenantBrandJson {
  const result: PublicTenantBrandJson = {};
  (Object.keys(BRAND_ENV_KEYS) as (keyof TenantBrandMeta)[]).forEach((key) => {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      result[key] = val.trim();
    }
  });
  return result;
}

export function readBrandJson(filePath: string): PublicTenantBrandJson {
  try {
    if (!fs.existsSync(filePath)) return {};
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return pickBrandFields(parsed as Record<string, unknown>);
  } catch {
    return {};
  }
}

export function readBrandEnvOverrides(
  env: NodeJS.ProcessEnv = process.env
): PublicTenantBrandJson {
  const overrides: PublicTenantBrandJson = {};
  (Object.keys(BRAND_ENV_KEYS) as (keyof TenantBrandMeta)[]).forEach((key) => {
    const envName = BRAND_ENV_KEYS[key];
    const raw = env[envName];
    if (typeof raw === 'string' && raw.trim().length > 0) {
      overrides[key] = raw.trim();
    }
  });
  return overrides;
}

export function mergeBrandMeta(
  ...layers: PublicTenantBrandJson[]
): TenantBrandMeta {
  const merged: TenantBrandMeta = { ...DEFAULT_BRAND_META };
  for (const layer of layers) {
    (Object.keys(BRAND_ENV_KEYS) as (keyof TenantBrandMeta)[]).forEach((key) => {
      const value = layer[key];
      if (typeof value === 'string' && value.trim().length > 0) {
        merged[key] = value.trim();
      }
    });
  }
  return merged;
}

function resolveTenantFileUrl(
  tenantsRoot: string,
  tenantDir: string,
  candidates: readonly string[],
  fallbackUrl: string
): string {
  const dirs = tenantDir === 'default' ? ['default'] : [tenantDir, 'default'];
  for (const dir of dirs) {
    for (const filename of candidates) {
      if (isSafeChildFile(tenantsRoot, dir, filename)) {
        return `/tenants/${dir}/${filename}`;
      }
    }
  }
  return fallbackUrl;
}

/**
 * Resolves static multi-tenant branding with `tm-admin` parity:
 * - Tenant lookup: `TM_TENANT_CODE` -> `TENANT_ID` -> `"default"`
 * - Regex + path traversal guard: `/^[a-z0-9]+(?:-[a-z0-9]+)*$/` (max 48 chars)
 * - Suffix fallback: `-(admin|cms|website|web)$`
 * - Brand merge: `DEFAULT_BRAND_META` -> `default/brand.json` -> `<tenant>/brand.json` -> env overrides
 * - Logo priority: `logo.svg` -> `logo.png` -> `logo.webp` -> `logo.jpg` -> `logo.jpeg`
 * - Per-file fallback to `public/tenants/default/<filename>`
 * - `assets` contains strictly the 7 keys of `TenantBrandAssets`
 * - `favicons` (`svg`, `ico`) are resolved separately for `<head>` metadata
 */
export function resolvePublicTenantBranding(
  tenantCode?: string,
  options?: {
    env?: NodeJS.ProcessEnv;
    tenantsRoot?: string;
    cwd?: string;
  }
): ResolvedPublicTenantBranding {
  const env = options?.env ?? process.env;
  const cwd = options?.cwd ?? process.cwd();
  const tenantsRoot =
    options?.tenantsRoot ?? path.join(cwd, 'public', 'tenants');

  const requested = resolveRequestedTenantCode(tenantCode, env);
  const { tenantCode: cleanTenantCode, tenantDir, strippedCode } =
    resolveTenantDirectory(tenantsRoot, requested);

  const defaultBrand = readBrandJson(
    path.join(tenantsRoot, 'default', 'brand.json')
  );
  const activeBrand =
    tenantDir !== 'default'
      ? readBrandJson(path.join(tenantsRoot, tenantDir, 'brand.json'))
      : {};
  const envOverrides = readBrandEnvOverrides(env);

  const brand = mergeBrandMeta(
    DEFAULT_BRAND_META,
    defaultBrand,
    activeBrand,
    envOverrides
  );

  const logo = resolveTenantFileUrl(
    tenantsRoot,
    tenantDir,
    LOGO_CANDIDATES,
    '/icon.svg'
  );

  const assets: TenantBrandAssets = {
    logo,
    appleTouchIcon: resolveTenantFileUrl(
      tenantsRoot,
      tenantDir,
      ['apple-touch-icon.png'],
      '/tenants/default/apple-touch-icon.png'
    ),
    pwa192: resolveTenantFileUrl(
      tenantsRoot,
      tenantDir,
      ['pwa-192.png'],
      '/tenants/default/pwa-192.png'
    ),
    pwa384: resolveTenantFileUrl(
      tenantsRoot,
      tenantDir,
      ['pwa-384.png'],
      '/tenants/default/pwa-384.png'
    ),
    pwa512: resolveTenantFileUrl(
      tenantsRoot,
      tenantDir,
      ['pwa-512.png'],
      '/tenants/default/pwa-512.png'
    ),
    pwaMaskable192: resolveTenantFileUrl(
      tenantsRoot,
      tenantDir,
      ['pwa-maskable-192.png'],
      '/tenants/default/pwa-maskable-192.png'
    ),
    pwaMaskable512: resolveTenantFileUrl(
      tenantsRoot,
      tenantDir,
      ['pwa-maskable-512.png'],
      '/tenants/default/pwa-maskable-512.png'
    ),
  };

  const favicons: TenantFavicons = {
    svg: resolveTenantFileUrl(
      tenantsRoot,
      tenantDir,
      ['favicon.svg'],
      logo
    ),
    ico: resolveTenantFileUrl(
      tenantsRoot,
      tenantDir,
      ['favicon.ico'],
      assets.pwa192
    ),
  };

  return {
    tenantCode: cleanTenantCode,
    tenantDir,
    strippedCode,
    brand,
    assets,
    favicons,
  };
}
