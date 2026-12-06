import 'server-only';
import { cookies } from 'next/headers';
import type { AppLocale } from '@/lib/i18n/dictionaries';

export const LOCALE_COOKIE_NAME = 'NEXT_LOCALE';

export async function getServerLocale(): Promise<AppLocale> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
    if (raw === 'en' || raw === 'vi') {
      return raw;
    }
  } catch {
    // Fallback when called outside request lifecycle (e.g. static sitemap)
  }
  return 'vi';
}
