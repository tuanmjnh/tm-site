import 'server-only';

export type DataSourceMode = 'live' | 'fixture' | 'unconfigured';

export interface ServerEnvConfig {
  appUrl: string;
  adminApiUrl: string | null;
  adminApiToken: string | null;
  revalidateSecret: string | null;
  defaultLocale: 'vi' | 'en';
  dataSourceMode: DataSourceMode;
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

export function getServerEnv(): ServerEnvConfig {
  const adminApiUrl = normalizeHttpUrl(process.env.TM_ADMIN_API_URL);
  const appUrl =
    normalizeHttpUrl(process.env.APP_URL) ?? 'http://localhost:3000';
  const adminApiToken = process.env.TM_ADMIN_API_TOKEN?.trim() || null;
  const revalidateSecret =
    process.env.TM_ADMIN_REVALIDATE_SECRET?.trim() || null;
  const rawLocale = process.env.TM_SITE_DEFAULT_LOCALE?.trim().toLowerCase();
  const defaultLocale: 'vi' | 'en' = rawLocale === 'en' ? 'en' : 'vi';

  let dataSourceMode: DataSourceMode;
  if (adminApiUrl) {
    dataSourceMode = 'live';
  } else if (
    process.env.TM_SITE_ENABLE_FIXTURES === 'true' ||
    process.env.NODE_ENV !== 'production'
  ) {
    dataSourceMode = 'fixture';
  } else {
    dataSourceMode = 'unconfigured';
  }

  return {
    appUrl,
    adminApiUrl,
    adminApiToken,
    revalidateSecret,
    defaultLocale,
    dataSourceMode,
  };
}
