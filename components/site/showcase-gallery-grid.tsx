'use client';

import * as React from 'react';
import { Expand } from 'lucide-react';
import { ResponsiveImage } from '@/components/site/responsive-image';
import {
  ImageLightbox,
  type LightboxSlide,
} from '@/components/site/image-lightbox';
import { useLocale } from '@/components/i18n/locale-provider';

export interface ShowcaseGalleryItem {
  url: string;
  title?: string;
  badge?: string;
}

export function ShowcaseGalleryGrid({
  items,
  brandName,
}: {
  items: ShowcaseGalleryItem[];
  brandName: string;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const [lightboxIdx, setLightboxIdx] = React.useState<number | null>(null);

  const slides = React.useMemo<LightboxSlide[]>(
    () =>
      items.map((item, idx) => ({
        media: {
          url: item.url,
          alt: item.title || `${brandName} ${idx + 1}`,
          placeholderKind: 'workspace',
          accentTone: 'slate',
        },
        caption: item.badge
          ? `${item.badge}${item.title ? ` · ${item.title}` : ''}`
          : item.title,
      })),
    [items, brandName]
  );

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, idx) => (
          <button
            key={`${item.url}-${idx}`}
            type="button"
            onClick={() => setLightboxIdx(idx)}
            aria-label={
              isEn
                ? `View fullscreen slideshow: ${item.title || idx + 1}`
                : `Xem toàn màn hình: ${item.title || idx + 1}`
            }
            className="group tm-bento-surface overflow-hidden p-3 space-y-3 text-left transition-colors duration-200 hover:border-primary/45 cursor-pointer"
          >
            <div className="relative">
              <ResponsiveImage
                media={{
                  url: item.url,
                  alt: item.title || `${brandName} ${idx + 1}`,
                  placeholderKind: 'workspace',
                  accentTone: 'slate',
                }}
                preset="card"
                aspectClass="aspect-[4/3]"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 384px"
                className="group-hover:[&_img]:scale-[1.03]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-2.5 inline-flex size-8 items-center justify-center rounded-lg border border-white/20 bg-black/45 text-white opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100"
              >
                <Expand className="size-3.5" />
              </span>
            </div>
            {(item.badge || item.title) && (
              <div className="px-1 pb-1 space-y-1">
                {item.badge && (
                  <p className="font-mono text-[11px] uppercase tracking-wider text-primary">
                    {item.badge}
                  </p>
                )}
                {item.title && (
                  <p className="text-sm font-semibold text-foreground">
                    {item.title}
                  </p>
                )}
              </div>
            )}
          </button>
        ))}
      </div>

      <ImageLightbox
        slides={slides}
        open={lightboxIdx !== null}
        initialIndex={lightboxIdx ?? 0}
        onClose={() => setLightboxIdx(null)}
      />
    </>
  );
}
