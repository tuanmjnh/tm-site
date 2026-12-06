import type { MetadataRoute } from 'next';
import { getServerEnv } from '@/lib/config/env';
import { buildCanonicalUrl } from '@/lib/seo/metadata';
import { loadSitemapEntries } from '@/server/loaders/storefront';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { appUrl } = getServerEnv();
  try {
    const { data } = await loadSitemapEntries();
    return data.map((entry) => ({
      url: buildCanonicalUrl(appUrl, entry.path),
      lastModified: entry.lastModified ? new Date(entry.lastModified) : new Date(),
      changeFrequency: entry.changeFrequency,
      priority: entry.priority,
    }));
  } catch {
    return [
      {
        url: buildCanonicalUrl(appUrl, '/'),
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 1,
      },
    ];
  }
}
