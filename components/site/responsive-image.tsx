'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  BookOpen,
  Cpu,
  LampDesk,
  Layers,
  LayoutGrid,
  Sparkles,
  Waves,
} from 'lucide-react';
import type { PublicMediaDTO } from '@/lib/api/schemas';
import {
  IMAGE_SIZE_PRESETS,
  getSizedImageUrl,
  type ImageSizePreset,
} from '@/lib/media/image-sizing';
import { useLocale } from '@/components/i18n/locale-provider';
import { cn } from '@/lib/utils';

const TONE_MAP = {
  cobalt:
    'from-blue-500/[0.08] via-slate-500/[0.04] to-transparent dark:from-blue-400/[0.14] dark:via-slate-800/40 dark:to-transparent',
  slate:
    'from-slate-500/[0.09] via-zinc-500/[0.04] to-transparent dark:from-slate-400/[0.12] dark:via-zinc-800/40 dark:to-transparent',
  bronze:
    'from-amber-700/[0.08] via-stone-500/[0.04] to-transparent dark:from-amber-400/[0.12] dark:via-stone-800/40 dark:to-transparent',
  graphite:
    'from-zinc-700/[0.10] via-neutral-500/[0.04] to-transparent dark:from-zinc-300/[0.10] dark:via-zinc-800/50 dark:to-transparent',
  sage:
    'from-emerald-700/[0.08] via-slate-500/[0.04] to-transparent dark:from-emerald-400/[0.12] dark:via-slate-800/40 dark:to-transparent',
} as const;

function PlaceholderIcon({
  kind,
}: {
  kind: PublicMediaDTO['placeholderKind'];
}) {
  switch (kind) {
    case 'luminaires':
      return <LampDesk className="size-6 stroke-[1.5]" aria-hidden="true" />;
    case 'workspace':
      return <LayoutGrid className="size-6 stroke-[1.5]" aria-hidden="true" />;
    case 'acoustics':
      return <Waves className="size-6 stroke-[1.5]" aria-hidden="true" />;
    case 'hardware':
      return <Cpu className="size-6 stroke-[1.5]" aria-hidden="true" />;
    case 'material':
      return <Layers className="size-6 stroke-[1.5]" aria-hidden="true" />;
    case 'editorial':
      return <BookOpen className="size-6 stroke-[1.5]" aria-hidden="true" />;
    default:
      return <Sparkles className="size-6 stroke-[1.5]" aria-hidden="true" />;
  }
}

export function ResponsiveImage({
  media,
  aspectClass = 'aspect-[4/3]',
  preset = 'card',
  priority = false,
  sizes,
  quality,
  objectFit = 'cover',
  className,
  caption,
}: {
  media?: PublicMediaDTO | null;
  aspectClass?: string;
  preset?: ImageSizePreset;
  priority?: boolean;
  sizes?: string;
  quality?: number;
  objectFit?: 'cover' | 'contain';
  className?: string;
  caption?: string;
}) {
  const { locale } = useLocale();
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const presetConfig = IMAGE_SIZE_PRESETS[preset];
  const src = getSizedImageUrl(media?.url, preset);
  const hasError = Boolean(src && failedSrc === src);
  const alt = media?.alt ?? (locale === 'en' ? 'Product image' : 'Hình ảnh sản phẩm');
  const tone = TONE_MAP[media?.accentTone ?? 'slate'];

  return (
    <div
      className={cn(
        'relative w-full overflow-hidden rounded-lg bg-subtle',
        aspectClass,
        className
      )}
    >
      {src && !hasError ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes ?? presetConfig.sizes}
          quality={quality ?? presetConfig.quality}
          priority={priority}
          loading={priority ? undefined : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className={cn(
            objectFit === 'contain' ? 'object-contain' : 'object-cover',
            'transition-transform duration-200 ease-out'
          )}
        />
      ) : (
        <div
          role="img"
          aria-label={alt}
          className={cn(
            'relative flex h-full w-full items-center justify-center bg-gradient-to-br',
            tone
          )}
        >
          {/* Architectural drafting lines */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.45] dark:opacity-[0.3]"
            style={{
              backgroundImage:
                'linear-gradient(to right, var(--border-hairline) 1px, transparent 1px), linear-gradient(to bottom, var(--border-hairline) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />

          {/* Centered geometric studio silhouette */}
          <div className="relative flex flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="flex size-14 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-elevated/85 backdrop-blur-xs text-foreground">
              <PlaceholderIcon kind={media?.placeholderKind} />
            </div>
            {caption && (
              <span className="max-w-[200px] truncate font-mono text-[11px] tracking-wide text-text-muted">
                {caption}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
