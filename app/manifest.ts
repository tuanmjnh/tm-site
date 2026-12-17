import type { MetadataRoute } from 'next';
import { resolvePublicTenantBranding } from '@/lib/branding/tenant-assets';

export default function manifest(): MetadataRoute.Manifest {
  const { brand, assets } = resolvePublicTenantBranding();
  const shortName = (brand.shortName || brand.name).trim().slice(0, 12);

  return {
    id: '/',
    name: brand.tagline ? `${brand.name} — ${brand.tagline}` : brand.name,
    short_name: shortName,
    description: brand.description,
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: brand.backgroundColor,
    theme_color: brand.themeColor,
    categories: ['shopping', 'lifestyle', 'business'],
    icons: [
      {
        src: assets.pwa192,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: assets.pwa384,
        sizes: '384x384',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: assets.pwa512,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: assets.pwaMaskable192,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: assets.pwaMaskable512,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
