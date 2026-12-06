'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PublicMediaDTO } from '@/lib/api/schemas';
import { ResponsiveImage } from '@/components/site/responsive-image';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/components/i18n/locale-provider';
import { ARCHITECTURAL_EASE } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

export function ProductGallery({
  images,
  sku,
}: {
  images: PublicMediaDTO[];
  sku?: string;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const [activeIndex, setActiveIndex] = React.useState(0);
  const safeImages =
    images.length > 0
      ? images
      : [{ alt: isEn ? 'Product image' : 'Hình ảnh sản phẩm' }];
  const current = safeImages[activeIndex] ?? safeImages[0];

  function handlePrev() {
    setActiveIndex((prev) => (prev === 0 ? safeImages.length - 1 : prev - 1));
  }

  function handleNext() {
    setActiveIndex((prev) => (prev === safeImages.length - 1 ? 0 : prev + 1));
  }

  return (
    <div className="space-y-3">
      <div className="relative tm-bento-surface overflow-hidden p-3 sm:p-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${current.url ?? current.alt}-${activeIndex}`}
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.24, ease: ARCHITECTURAL_EASE }}
          >
            <ResponsiveImage
              media={current}
              aspectClass="aspect-[4/3]"
              priority
              sizes="(max-width: 1024px) 100vw, 55vw"
              caption={
                sku ? `${sku} · ${activeIndex + 1}/${safeImages.length}` : undefined
              }
            />
          </motion.div>
        </AnimatePresence>

        {safeImages.length > 1 && (
          <div className="pointer-events-none absolute inset-x-6 top-1/2 flex -translate-y-1/2 items-center justify-between">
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

      {safeImages.length > 1 && (
        <div
          role="tablist"
          aria-label={isEn ? 'Product views' : 'Chọn góc nhìn sản phẩm'}
          className="grid grid-cols-4 gap-3 sm:grid-cols-5"
        >
          {safeImages.map((img, index) => {
            const active = index === activeIndex;
            return (
              <motion.button
                key={`${img.alt}-${index}`}
                type="button"
                role="tab"
                whileTap={{ scale: 0.95 }}
                aria-selected={active}
                aria-label={`${isEn ? 'View image' : 'Xem ảnh'} ${index + 1}: ${img.alt}`}
                onClick={() => setActiveIndex(index)}
                className={cn(
                  'overflow-hidden rounded-lg border p-1 transition-colors cursor-pointer bg-elevated',
                  active
                    ? 'border-primary ring-2 ring-[var(--focus-ring)]'
                    : 'border-border hover:border-[var(--border-strong)]'
                )}
              >
                <ResponsiveImage
                  media={img}
                  aspectClass="aspect-[4/3]"
                  sizes="120px"
                />
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
}
