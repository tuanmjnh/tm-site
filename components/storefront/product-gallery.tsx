'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Box, ChevronLeft, ChevronRight, Expand, Images } from 'lucide-react';
import type { PublicMediaDTO, PublicProductModel3DDTO } from '@/lib/api/schemas';
import { ResponsiveImage } from '@/components/site/responsive-image';
import {
  ImageLightbox,
  type LightboxSlide,
} from '@/components/site/image-lightbox';
import { ProductModelViewerLazy } from '@/components/product-3d/product-model-viewer-lazy';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/components/i18n/locale-provider';
import { ARCHITECTURAL_EASE } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

export function ProductGallery({
  images,
  sku,
  model3d,
  productName,
}: {
  images: PublicMediaDTO[];
  sku?: string;
  model3d?: PublicProductModel3DDTO;
  productName?: string;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const [lightboxOpen, setLightboxOpen] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<'photos' | '3d'>('photos');

  const safeImages = React.useMemo<PublicMediaDTO[]>(
    () =>
      images.length > 0
        ? images
        : [{ alt: isEn ? 'Product image' : 'Hình ảnh sản phẩm' }],
    [images, isEn]
  );

  const gallerySignature = safeImages
    .map((img) => img.url ?? img.alt)
    .join('|');
  const [selection, setSelection] = React.useState<{
    sig: string;
    index: number;
  }>(() => ({ sig: gallerySignature, index: 0 }));

  const activeIndex =
    selection.sig === gallerySignature &&
    selection.index >= 0 &&
    selection.index < safeImages.length
      ? selection.index
      : 0;

  const setActiveIndex = React.useCallback(
    (next: number | ((prev: number) => number)) => {
      setSelection((prev) => {
        const currentIdx =
          prev.sig === gallerySignature &&
          prev.index >= 0 &&
          prev.index < safeImages.length
            ? prev.index
            : 0;
        const resolved = typeof next === 'function' ? next(currentIdx) : next;
        return { sig: gallerySignature, index: resolved };
      });
    },
    [gallerySignature, safeImages.length]
  );

  const lightboxSlides = React.useMemo<LightboxSlide[]>(
    () =>
      safeImages.map((img, idx) => ({
        media: img,
        caption: sku
          ? `${img.alt} · ${sku} (${idx + 1}/${safeImages.length})`
          : img.alt,
      })),
    [safeImages, sku]
  );

  const current = safeImages[activeIndex] ?? safeImages[0];
  const hasRealImage = Boolean(current?.url);
  const hasModel3d = Boolean(model3d?.url);
  const resolvedName = productName || current?.alt || 'Product';

  function handlePrev() {
    setActiveIndex((prev) => (prev === 0 ? safeImages.length - 1 : prev - 1));
  }

  function handleNext() {
    setActiveIndex((prev) => (prev === safeImages.length - 1 ? 0 : prev + 1));
  }

  return (
    <div className="space-y-3">
      <div className="group relative tm-bento-surface overflow-hidden p-3 sm:p-4">
        {/* Photos / 3D Mode Switcher (only shown when product has a validated 3D model) */}
        {hasModel3d && (
          <div
            role="tablist"
            aria-label={isEn ? 'Product display mode' : 'Chế độ xem sản phẩm'}
            className="mb-3 inline-flex items-center gap-1 rounded-lg border border-border bg-elevated p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'photos'}
              onClick={() => setViewMode('photos')}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer',
                viewMode === 'photos'
                  ? 'bg-surface text-foreground shadow-xs border border-border'
                  : 'text-text-secondary hover:text-foreground'
              )}
            >
              <Images className="size-3.5" aria-hidden="true" />
              <span>{isEn ? 'Photos' : 'Hình ảnh'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === '3d'}
              onClick={() => setViewMode('3d')}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer',
                viewMode === '3d'
                  ? 'bg-surface text-primary shadow-xs border border-primary/35'
                  : 'text-text-secondary hover:text-foreground'
              )}
            >
              <Box className="size-3.5" aria-hidden="true" />
              <span>{isEn ? 'View 3D' : 'Xem 3D'}</span>
            </button>
          </div>
        )}

        {viewMode === '3d' && model3d ? (
          <ProductModelViewerLazy
            key={model3d.url}
            model3d={model3d}
            productName={resolvedName}
            posterMedia={safeImages[0]}
            autoActivate
          />
        ) : (
          <div className="relative">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${current.url ?? current.alt}-${activeIndex}`}
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.985 }}
                transition={{ duration: 0.24, ease: ARCHITECTURAL_EASE }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (hasRealImage) setLightboxOpen(true);
                  }}
                  aria-label={
                    isEn
                      ? 'Open fullscreen slideshow'
                      : 'Xem ảnh toàn màn hình dạng slideshow'
                  }
                  className={cn(
                    'block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-lg',
                    hasRealImage ? 'cursor-zoom-in' : 'cursor-default'
                  )}
                >
                  <ResponsiveImage
                    media={current}
                    preset="detail"
                    aspectClass="aspect-[4/3]"
                    priority
                    sizes="(max-width: 1024px) 100vw, 55vw"
                    caption={
                      sku
                        ? `${sku} · ${activeIndex + 1}/${safeImages.length}`
                        : undefined
                    }
                  />
                </button>
              </motion.div>
            </AnimatePresence>

            {/* Fullscreen slideshow trigger button */}
            {hasRealImage && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setLightboxOpen(true)}
                aria-label={
                  isEn
                    ? 'View fullscreen slideshow'
                    : 'Xem toàn màn hình dạng slideshow'
                }
                className="absolute right-3 top-3 z-10 h-8 gap-1.5 rounded-lg px-2.5 text-xs tm-glass"
              >
                <Expand className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {isEn ? 'Slideshow' : 'Toàn màn hình'}
                </span>
              </Button>
            )}

            {safeImages.length > 1 && (
              <div className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 items-center justify-between">
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-sm"
                  onClick={handlePrev}
                  aria-label={isEn ? 'Previous image' : 'Ảnh trước'}
                  className="pointer-events-auto tm-glass"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-sm"
                  onClick={handleNext}
                  aria-label={isEn ? 'Next image' : 'Ảnh tiếp theo'}
                  className="pointer-events-auto tm-glass"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {(safeImages.length > 1 || hasModel3d) && (
        <div
          role="tablist"
          aria-label={isEn ? 'Product views' : 'Chọn góc nhìn sản phẩm'}
          className="grid grid-cols-4 gap-3 sm:grid-cols-5"
        >
          {safeImages.map((img, index) => {
            const active = viewMode === 'photos' && index === activeIndex;
            return (
              <motion.button
                key={`${img.alt}-${index}`}
                type="button"
                role="tab"
                whileTap={{ scale: 0.95 }}
                aria-selected={active}
                aria-label={`${isEn ? 'View image' : 'Xem ảnh'} ${index + 1}: ${img.alt}`}
                onClick={() => {
                  setViewMode('photos');
                  setActiveIndex(index);
                }}
                className={cn(
                  'overflow-hidden rounded-lg border p-1 transition-colors cursor-pointer bg-elevated',
                  active
                    ? 'border-primary ring-2 ring-[var(--focus-ring)]'
                    : 'border-border hover:border-[var(--border-strong)]'
                )}
              >
                <ResponsiveImage
                  media={img}
                  preset="thumb"
                  aspectClass="aspect-[4/3]"
                  sizes="120px"
                />
              </motion.button>
            );
          })}

          {hasModel3d && (
            <motion.button
              type="button"
              role="tab"
              whileTap={{ scale: 0.95 }}
              aria-selected={viewMode === '3d'}
              aria-label={isEn ? 'Open 3D model view' : 'Mở trình xem mô hình 3D'}
              onClick={() => setViewMode('3d')}
              className={cn(
                'flex flex-col items-center justify-center gap-1 rounded-lg border p-2 text-center transition-colors cursor-pointer bg-elevated',
                viewMode === '3d'
                  ? 'border-primary ring-2 ring-[var(--focus-ring)] text-primary'
                  : 'border-border text-text-secondary hover:border-[var(--border-strong)] hover:text-foreground'
              )}
            >
              <Box className="size-4" aria-hidden="true" />
              <span className="text-[11px] font-semibold">3D 360°</span>
            </motion.button>
          )}
        </div>
      )}

      <ImageLightbox
        slides={lightboxSlides}
        open={lightboxOpen}
        initialIndex={activeIndex}
        onClose={() => setLightboxOpen(false)}
        onIndexChange={(nextIdx) => setActiveIndex(nextIdx)}
      />
    </div>
  );
}
