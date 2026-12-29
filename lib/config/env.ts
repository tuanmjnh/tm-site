import 'server-only';

import { resolveRequestedTenantCode } from '@/lib/branding/tenant-core';

export type DataSourceMode = 'mongo' | 'live' | 'fixture' | 'unconfigured';

export interface MongoEnvConfig {
  uri: string;
  dbName: string;
  authSource: string;
  maxPoolSize: number;
  serverSelectionTimeoutMS: number;
  tenantCode: string;
}

export interface ServerEnvConfig {
  appUrl: string;
  tenantCode: string;
  adminApiUrl: string | null;
  adminApiToken: string | null;
  serviceKey: string | null;
  authSecret: string | null;
  authGoogleId: string | null;
  authGoogleSecret: string | null;
  googleOAuthEnabled: boolean;
  revalidateSecret: string | null;
  defaultLocale: 'vi' | 'en';
  dataSourceMode: DataSourceMode;
  mongo: MongoEnvConfig | null;
}

function normalizeHttpUrl(raw: string | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function normalizeMongoUri(raw: string | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith('mongodb://') &&
    !trimmed.startsWith('mongodb+srv://')
  ) {
    return null;
  }
  return trimmed;
}

function inferDbNameFromUri(uri: string): string | null {
  try {
    const parsed = new URL(uri);
    const pathname = parsed.pathname.replace(/^\/+/, '').trim();
    if (!pathname) return null;
    const firstSegment = pathname.split('/')[0]?.trim();
    return firstSegment || null;
  } catch {
    return null;
  }
}

function clampInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(num)));
}

export function getServerEnv(): ServerEnvConfig {
  const tenantCode = resolveRequestedTenantCode(undefined, process.env);
  const adminApiUrl =
    normalizeHttpUrl(process.env.TM_ADMIN_API_URL) ??
    normalizeHttpUrl(process.env.TM_ADMIN_URL);
  const appUrl =
    normalizeHttpUrl(process.env.APP_URL) ??
    normalizeHttpUrl(process.env.URL) ??
    normalizeHttpUrl(process.env.DEPLOY_PRIME_URL) ??
    'http://localhost:3000';
  const adminApiToken = process.env.TM_ADMIN_API_TOKEN?.trim() || null;
  const serviceKey = process.env.TM_SITE_SERVICE_KEY?.trim() || null;
  const authSecret = process.env.AUTH_SECRET?.trim() || null;
  const authGoogleId = process.env.AUTH_GOOGLE_ID?.trim() || null;
  const authGoogleSecret = process.env.AUTH_GOOGLE_SECRET?.trim() || null;
  const googleOAuthEnabled =
    process.env.NEXT_PUBLIC_TM_GOOGLE_OAUTH_ENABLED?.trim().toLowerCase() ===
    'true';
  const revalidateSecret =
    process.env.TM_ADMIN_REVALIDATE_SECRET?.trim() || null;
  const rawLocale = process.env.TM_SITE_DEFAULT_LOCALE?.trim().toLowerCase();
  const defaultLocale: 'vi' | 'en' = rawLocale === 'en' ? 'en' : 'vi';

  const mongoUri = normalizeMongoUri(process.env.MONGODB_URI);
  const mongo: MongoEnvConfig | null = mongoUri
    ? {
        uri: mongoUri,
        dbName:
          process.env.MONGODB_DB_NAME?.trim() ||
          inferDbNameFromUri(mongoUri) ||
          'tm-admin',
        authSource: process.env.MONGODB_AUTH_SOURCE?.trim() || 'admin',
        maxPoolSize: clampInt(process.env.MONGODB_MAX_POOL_SIZE, 3, 1, 10),
        serverSelectionTimeoutMS: clampInt(
          process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS,
          5000,
          1000,
          15000
        ),
        tenantCode: process.env.TM_ADMIN_TENANT_CODE?.trim() || tenantCode,
      }
    : null;

  const explicitSource = process.env.TM_SITE_DATA_SOURCE?.trim().toLowerCase();
  const isProd = process.env.NODE_ENV === 'production';
  const fixturesAllowed =
    !isProd && process.env.TM_SITE_ENABLE_FIXTURES !== 'false';

  let dataSourceMode: DataSourceMode;
  if (explicitSource === 'mongo') {
    dataSourceMode = mongo ? 'mongo' : 'unconfigured';
  } else if (explicitSource === 'live' || explicitSource === 'api') {
    dataSourceMode = adminApiUrl ? 'live' : 'unconfigured';
  } else if (explicitSource === 'fixture') {
    dataSourceMode = fixturesAllowed ? 'fixture' : 'unconfigured';
  } else if (mongo) {
    dataSourceMode = 'mongo';
  } else if (adminApiUrl) {
    dataSourceMode = 'live';
  } else if (fixturesAllowed) {
    dataSourceMode = 'fixture';
  } else {
    dataSourceMode = 'unconfigured';
  }

  return {
    appUrl,
    tenantCode,
    adminApiUrl,
    adminApiToken,
    serviceKey,
    authSecret,
    authGoogleId,
    authGoogleSecret,
    googleOAuthEnabled,
    revalidateSecret,
    defaultLocale,
    dataSourceMode,
    mongo,
  };
}
