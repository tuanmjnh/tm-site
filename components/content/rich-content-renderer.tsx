'use client';

import * as React from 'react';
import { sanitizeRichHtml } from '@/lib/sanitize/html';
import {
  ImageLightbox,
  type LightboxSlide,
} from '@/components/site/image-lightbox';
import { cn } from '@/lib/utils';

export function RichContentRenderer({
  html,
  className,
}: {
  html?: string;
  className?: string;
}) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [slides, setSlides] = React.useState<LightboxSlide[]>([]);
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null);

  const cleanHtml = React.useMemo(
    () => (html ? sanitizeRichHtml(html) : ''),
    [html]
  );

  const handleContainerClick = React.useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement | null;
      if (!target || target.tagName !== 'IMG') return;
      const clickedImg = target as HTMLImageElement;
      const root = containerRef.current;
      if (!root) return;

      const allImgs = Array.from(root.querySelectorAll('img')).filter(
        (img) => Boolean(img.getAttribute('src')?.trim())
      );
      if (allImgs.length === 0) return;

      const nextSlides: LightboxSlide[] = allImgs.map((img, index) => {
        const rawSrc = img.getAttribute('src')?.trim() || img.src;
        const figure = img.closest('figure');
        const figcaption = figure?.querySelector('figcaption')?.textContent?.trim();
        const alt = img.getAttribute('alt')?.trim() || figcaption || `Image ${index + 1}`;
        return {
          media: {
            url: rawSrc,
            alt,
            placeholderKind: 'editorial',
            accentTone: 'slate',
          },
          caption: figcaption || (alt !== `Image ${index + 1}` ? alt : undefined),
        };
      });

      const clickedIndex = allImgs.indexOf(clickedImg);
      if (clickedIndex >= 0) {
        event.preventDefault();
        setSlides(nextSlides);
        setActiveIndex(clickedIndex);
      }
    },
    []
  );

  if (!cleanHtml) return null;

  return (
    <>
      <div
        ref={containerRef}
        onClick={handleContainerClick}
        className={cn(
          'prose prose-neutral dark:prose-invert max-w-none prose-headings:font-semibold prose-headings:tracking-tight prose-p:leading-relaxed prose-p:text-text-secondary prose-li:text-text-secondary prose-a:text-primary prose-a:underline-offset-4 prose-blockquote:border-border-strong prose-blockquote:text-foreground [&_img]:cursor-zoom-in [&_img]:rounded-lg [&_img]:border [&_img]:border-border [&_img]:transition-colors [&_img:hover]:border-primary/45',
          className
        )}
        dangerouslySetInnerHTML={{ __html: cleanHtml }}
      />

      <ImageLightbox
        slides={slides}
        open={activeIndex !== null && slides.length > 0}
        initialIndex={activeIndex ?? 0}
        onClose={() => setActiveIndex(null)}
      />
    </>
  );
}
