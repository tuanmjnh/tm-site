'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PublicMediaDTO } from '@/lib/api/schemas';
import {
  IMAGE_SIZE_PRESETS,
  getSizedImageUrl,
} from '@/lib/media/image-sizing';
import { useLocale } from '@/components/i18n/locale-provider';
import { cn } from '@/lib/utils';

export interface LightboxSlide {
  media: PublicMediaDTO;
  caption?: string;
}

const SLIDESHOW_INTERVAL_MS = 4500;
const ZOOM_LEVELS = [1, 1.5, 2.25] as const;

function ImageLightboxInner({
  slides,
  initialIndex,
  onClose,
  onIndexChange,
}: {
  slides: LightboxSlide[];
  initialIndex: number;
  onClose: () => void;
  onIndexChange?: (index: number) => void;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';

  const safeInitial = Math.min(
    Math.max(0, initialIndex),
    Math.max(0, slides.length - 1)
  );
  const [index, setIndex] = React.useState(safeInitial);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [zoomStep, setZoomStep] = React.useState(0);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [loadedSrc, setLoadedSrc] = React.useState<string | null>(null);
  const [errorSrc, setErrorSrc] = React.useState<string | null>(null);

  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const touchStartXRef = React.useRef<number | null>(null);

  const total = slides.length;
  const current = slides[index] ?? slides[0];
  const highResSrc = getSizedImageUrl(current?.media.url, 'lightbox');
  const isLoaded = Boolean(highResSrc && loadedSrc === highResSrc);
  const hasError = Boolean(highResSrc && errorSrc === highResSrc);
  const zoomScale = ZOOM_LEVELS[zoomStep] ?? 1;
  const captionText = current?.caption || current?.media.alt || '';

  const goToIndex = React.useCallback(
    (next: number, stopSlideshow = true) => {
      if (total <= 0) return;
      const wrapped = ((next % total) + total) % total;
      setIndex(wrapped);
      setZoomStep(0);
      if (stopSlideshow) setIsPlaying(false);
      onIndexChange?.(wrapped);
    },
    [total, onIndexChange]
  );

  const handlePrev = React.useCallback(() => {
    goToIndex(index - 1, true);
  }, [goToIndex, index]);

  const handleNext = React.useCallback(
    (stopSlideshow = true) => {
      goToIndex(index + 1, stopSlideshow);
    },
    [goToIndex, index]
  );

  const handleZoomIn = React.useCallback(() => {
    setIsPlaying(false);
    setZoomStep((prev) => Math.min(ZOOM_LEVELS.length - 1, prev + 1));
  }, []);

  const handleZoomOut = React.useCallback(() => {
    setZoomStep((prev) => Math.max(0, prev - 1));
  }, []);

  const handleResetZoom = React.useCallback(() => {
    setZoomStep(0);
  }, []);

  const handleToggleDoubleClickZoom = React.useCallback(() => {
    setIsPlaying(false);
    setZoomStep((prev) => (prev === 0 ? 1 : 0));
  }, []);

  const handleToggleFullscreen = React.useCallback(async () => {
    if (typeof document === 'undefined') return;
    try {
      if (!document.fullscreenElement && rootRef.current?.requestFullscreen) {
        await rootRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if browser or iframe sandbox disallows native Fullscreen API
    }
  }, []);

  const handleClose = React.useCallback(() => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => undefined);
    }
    onClose();
  }, [onClose]);

  // Lock background scroll while lightbox is mounted
  React.useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Track native browser fullscreen state
  React.useEffect(() => {
    function onFsChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Slideshow auto-advance timer
  React.useEffect(() => {
    if (!isPlaying || total <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => {
        const next = (prev + 1) % total;
        onIndexChange?.(next);
        return next;
      });
      setZoomStep(0);
    }, SLIDESHOW_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isPlaying, total, onIndexChange]);

  // Preload next slide high-resolution image in background for instant transitions
  React.useEffect(() => {
    if (total <= 1 || typeof window === 'undefined') return;
    const nextSlide = slides[(index + 1) % total];
    const nextUrl = getSizedImageUrl(nextSlide?.media.url, 'lightbox');
    if (!nextUrl) return;
    const preloader = new window.Image();
    preloader.referrerPolicy = 'no-referrer';
    preloader.src = nextUrl;
  }, [index, slides, total]);

  // Keyboard shortcuts
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext(true);
      } else if (e.key === ' ' && total > 1) {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === '-') {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === '0') {
        e.preventDefault();
        handleResetZoom();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        void handleToggleFullscreen();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleClose,
    handlePrev,
    handleNext,
    handleZoomIn,
    handleZoomOut,
    handleResetZoom,
    handleToggleFullscreen,
    total,
  ]);

  if (!current) return null;

  return (
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={
        isEn ? 'Fullscreen image slideshow' : 'Trình chiếu ảnh toàn màn hình'
      }
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-[70] flex flex-col bg-neutral-950/96 text-white backdrop-blur-md select-none animate-in fade-in-0 duration-150"
    >
      {/* Slideshow progress bar along very top edge */}
      {isPlaying && total > 1 && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 h-0.5 bg-white/10 overflow-hidden">
          <motion.div
            key={`progress-${index}`}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: SLIDESHOW_INTERVAL_MS / 1000,
              ease: 'linear',
            }}
            className="h-full origin-left bg-primary"
          />
        </div>
      )}

      {/* Top Toolbar */}
      <div className="relative z-20 flex items-center justify-between gap-3 border-b border-white/10 bg-neutral-950/75 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-7 items-center rounded-md border border-white/15 bg-white/5 px-2.5 font-mono text-xs font-medium text-white/90 tm-tabular shrink-0">
            {index + 1} / {total}
          </span>
          {captionText && (
            <p
              className="truncate text-xs sm:text-sm font-medium text-white/85"
              title={captionText}
            >
              {captionText}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {total > 1 && (
            <button
              type="button"
              onClick={() => {
                setZoomStep(0);
                setIsPlaying((prev) => !prev);
              }}
              aria-label={
                isPlaying
                  ? isEn
                    ? 'Pause slideshow'
                    : 'Tạm dừng trình chiếu'
                  : isEn
                    ? 'Play slideshow'
                    : 'Tự động trình chiếu'
              }
              title={
                isPlaying
                  ? isEn
                    ? 'Pause slideshow (Space)'
                    : 'Tạm dừng trình chiếu (Space)'
                  : isEn
                    ? 'Play slideshow (Space)'
                    : 'Phát trình chiếu (Space)'
              }
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer',
                isPlaying
                  ? 'border-primary/60 bg-primary/20 text-white'
                  : 'border-white/15 bg-white/5 text-white/80 hover:border-white/30 hover:text-white'
              )}
            >
              {isPlaying ? (
                <Pause className="size-3.5" aria-hidden="true" />
              ) : (
                <Play className="size-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {isPlaying
                  ? isEn
                    ? 'Pause'
                    : 'Tạm dừng'
                  : isEn
                    ? 'Slideshow'
                    : 'Trình chiếu'}
              </span>
            </button>
          )}

          <div className="mx-1 hidden h-4 w-px bg-white/15 sm:block" aria-hidden="true" />

          <button
            type="button"
            onClick={handleZoomOut}
            disabled={zoomStep === 0}
            aria-label={isEn ? 'Zoom out' : 'Thu nhỏ'}
            title={isEn ? 'Zoom out (-)' : 'Thu nhỏ (-)'}
            className="inline-flex size-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
          >
            <ZoomOut className="size-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleZoomIn}
            disabled={zoomStep === ZOOM_LEVELS.length - 1}
            aria-label={isEn ? 'Zoom in' : 'Phóng to'}
            title={isEn ? 'Zoom in (+)' : 'Phóng to (+)'}
            className="inline-flex size-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
          >
            <ZoomIn className="size-4" aria-hidden="true" />
          </button>

          {zoomStep > 0 && (
            <button
              type="button"
              onClick={handleResetZoom}
              aria-label={isEn ? 'Reset zoom' : 'Khôi phục kích thước'}
              title={isEn ? 'Reset zoom (0)' : 'Khôi phục tỷ lệ 100% (0)'}
              className="hidden sm:inline-flex size-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            aria-label={
              isFullscreen
                ? isEn
                  ? 'Exit fullscreen'
                  : 'Thoát toàn màn hình'
                : isEn
                  ? 'Fullscreen'
                  : 'Toàn màn hình'
            }
            title={
              isFullscreen
                ? isEn
                  ? 'Exit fullscreen (F)'
                  : 'Thoát toàn màn hình (F)'
                : isEn
                  ? 'Fullscreen (F)'
                  : 'Toàn màn hình (F)'
            }
            className="hidden sm:inline-flex size-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="size-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="size-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={handleClose}
            aria-label={isEn ? 'Close slideshow' : 'Đóng trình chiếu'}
            title={isEn ? 'Close (Esc)' : 'Đóng (Esc)'}
            className="ml-1 inline-flex size-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition-colors hover:border-white/40 hover:bg-white/20 cursor-pointer"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main High-Resolution Stage */}
      <div
        className="relative flex flex-1 min-h-0 items-center justify-center overflow-hidden px-3 py-4 sm:px-16 sm:py-6"
        onClick={(e) => {
          if (e.target === e.currentTarget) handleClose();
        }}
        onTouchStart={(e) => {
          if (zoomStep > 0) return;
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (zoomStep > 0 || touchStartXRef.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? null;
          if (endX === null) return;
          const delta = endX - touchStartXRef.current;
          touchStartXRef.current = null;
          if (Math.abs(delta) > 48 && total > 1) {
            if (delta > 0) handlePrev();
            else handleNext(true);
          }
        }}
      >
        {/* Previous / Next Navigation Arrows */}
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label={isEn ? 'Previous slide' : 'Ảnh trước'}
              className="absolute left-3 sm:left-5 top-1/2 z-20 -translate-y-1/2 inline-flex size-10 sm:size-11 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-md transition-colors hover:border-white/40 hover:bg-black/80 cursor-pointer"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleNext(true)}
              aria-label={isEn ? 'Next slide' : 'Ảnh tiếp theo'}
              className="absolute right-3 sm:right-5 top-1/2 z-20 -translate-y-1/2 inline-flex size-10 sm:size-11 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-md transition-colors hover:border-white/40 hover:bg-black/80 cursor-pointer"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </>
        )}

        {/* High-res image container (dedicated 2048px / quality 92 sizing) */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${highResSrc ?? current.media.alt}-${index}`}
            initial={false}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onDoubleClick={handleToggleDoubleClickZoom}
            className={cn(
              'relative flex h-full w-full max-w-[1600px] items-center justify-center animate-in fade-in-0 duration-150',
              zoomStep > 0 ? 'cursor-zoom-out' : 'cursor-zoom-in'
            )}
          >
            {highResSrc && !hasError ? (
              <>
                {!isLoaded && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <Loader2
                      className="size-7 animate-spin text-white/60"
                      aria-hidden="true"
                    />
                  </div>
                )}
                <div
                  className="relative h-full w-full transition-transform duration-200 ease-out"
                  style={{ transform: `scale(${zoomScale})` }}
                >
                  <Image
                    src={highResSrc}
                    alt={current.media.alt}
                    fill
                    sizes={IMAGE_SIZE_PRESETS.lightbox.sizes}
                    quality={IMAGE_SIZE_PRESETS.lightbox.quality}
                    priority
                    referrerPolicy="no-referrer"
                    onLoad={() => setLoadedSrc(highResSrc)}
                    onError={() => setErrorSrc(highResSrc)}
                    className={cn(
                      'object-contain transition-opacity duration-200',
                      isLoaded ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-8 py-10 text-center">
                <p className="text-sm font-medium text-white/90">
                  {current.media.alt}
                </p>
                <p className="text-xs text-white/50">
                  {isEn
                    ? 'High-resolution image is not available for this item.'
                    : 'Chưa có ảnh độ phân giải cao cho mục này.'}
                </p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Thumbnail Filmstrip (uses lightweight thumb preset) */}
      {total > 1 && (
        <div className="relative z-20 border-t border-white/10 bg-neutral-950/80 px-4 py-3">
          <div className="mx-auto flex max-w-4xl items-center justify-center gap-2 overflow-x-auto py-0.5">
            {slides.map((slide, idx) => {
              const active = idx === index;
              const thumbSrc = getSizedImageUrl(slide.media.url, 'thumb');
              return (
                <button
                  key={`${slide.media.url ?? slide.media.alt}-${idx}`}
                  type="button"
                  onClick={() => goToIndex(idx, true)}
                  aria-label={`${isEn ? 'Go to slide' : 'Xem ảnh'} ${idx + 1}`}
                  aria-current={active ? 'true' : undefined}
                  className={cn(
                    'relative h-12 w-16 sm:h-14 sm:w-20 shrink-0 overflow-hidden rounded-lg border transition-all cursor-pointer bg-white/5',
                    active
                      ? 'border-primary ring-2 ring-primary/50 opacity-100'
                      : 'border-white/15 opacity-55 hover:opacity-90 hover:border-white/40'
                  )}
                >
                  {thumbSrc ? (
                    <Image
                      src={thumbSrc}
                      alt={slide.media.alt}
                      fill
                      sizes="80px"
                      quality={IMAGE_SIZE_PRESETS.thumb.quality}
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center font-mono text-[10px] text-white/60">
                      {idx + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </motion.div>
  );
}

const EMPTY_SUBSCRIBE = () => () => {};

export function ImageLightbox({
  slides,
  open,
  initialIndex = 0,
  onClose,
  onIndexChange,
}: {
  slides: LightboxSlide[];
  open: boolean;
  initialIndex?: number;
  onClose: () => void;
  onIndexChange?: (index: number) => void;
}) {
  const isClient = React.useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false
  );

  if (!isClient || slides.length === 0) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <ImageLightboxInner
          slides={slides}
          initialIndex={initialIndex}
          onClose={onClose}
          onIndexChange={onIndexChange}
        />
      )}
    </AnimatePresence>,
    document.body
  );
}
