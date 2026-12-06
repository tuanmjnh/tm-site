import type { MetadataRoute } from 'next';
import { getServerEnv } from '@/lib/config/env';

export default function robots(): MetadataRoute.Robots {
  const { appUrl } = getServerEnv();
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/account/', '/cart', '/checkout', '/search'],
      },
    ],
    sitemap: `${appUrl.replace(/\/+$/, '')}/sitemap.xml`,
  };
}
