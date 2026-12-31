'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { Box, Loader2, Smartphone } from 'lucide-react';
import type { PublicMediaDTO, PublicProductModel3DDTO } from '@/lib/api/schemas';
import { validateModel3dUrl } from '@/lib/media/validate-model3d-url';
import { ResponsiveImage } from '@/components/site/responsive-image';
import { useLocale } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

function ModelViewerLoadingFallback() {
  const { locale } = useLocale();
  return (
    <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-lg border border-border bg-[#f4f5f7] text-text-secondary">
      <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" />
      <span className="text-xs font-medium">
        {locale === 'en'
          ? 'Initializing 3D viewer...'
          : 'Đang khởi tạo trình xem 3D...'}
      </span>
    </div>
  );
}

const DynamicProductModelViewer = dynamic(
  () =>
    import('./product-model-viewer').then((mod) => mod.ProductModelViewer),
  {
    ssr: false,
    loading: () => <ModelViewerLoadingFallback />,
  }
);

interface ProductModelViewerLazyProps {
  model3d: PublicProductModel3DDTO;
  productName: string;
  posterMedia?: PublicMediaDTO;
  /**
   * When true, skips the poster gate and loads Three.js immediately
   * (used when the user explicitly clicked the "3D" mode button in ProductGallery).
   */
  autoActivate?: boolean;
  className?: string;
}

function formatFileSize(bytes?: number): string | null {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const subscribeNoop = () => () => {};

function getIosQuickLookSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  const anchor = document.createElement('a');
  const supportsAr = Boolean(
    anchor.relList &&
      typeof anchor.relList.supports === 'function' &&
      anchor.relList.supports('ar')
  );
  return supportsAr || /iPad|iPhone|iPod/.test(window.navigator.userAgent || '');
}

export function ProductModelViewerLazy({
  model3d,
  productName,
  posterMedia,
  autoActivate = false,
  className,
}: ProductModelViewerLazyProps) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const [activated, setActivated] = React.useState(autoActivate);

  const safeGltfUrl = React.useMemo(
    () => validateModel3dUrl(model3d.url, 'gltf'),
    [model3d.url]
  );
  const safeUsdzUrl = React.useMemo(
    () => validateModel3dUrl(model3d.usdzUrl, 'usdz'),
    [model3d.usdzUrl]
  );

  const isIosQuickLook = React.useSyncExternalStore(
    subscribeNoop,
    getIosQuickLookSnapshot,
    () => false
  );

  if (!safeGltfUrl) return null;

  if (activated) {
    return (
      <DynamicProductModelViewer
        model3d={model3d}
        productName={productName}
        className={className}
      />
    );
  }

  const sizeLabel = formatFileSize(model3d.fileSizeBytes);
  const resolvedPoster: PublicMediaDTO = model3d.posterUrl
    ? {
        url: model3d.posterUrl,
        alt: `${productName} — 3D preview`,
        placeholderKind: posterMedia?.placeholderKind ?? 'workspace',
        accentTone: posterMedia?.accentTone ?? 'slate',
      }
    : posterMedia ?? {
        alt: `${productName} — 3D preview`,
        placeholderKind: 'workspace',
        accentTone: 'slate',
      };

  return (
    <div
      className={cn(
        'relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-border bg-elevated',
        className
      )}
    >
      <ResponsiveImage
        media={resolvedPoster}
        preset="detail"
        aspectClass="aspect-[4/3]"
        sizes="(max-width: 1024px) 100vw, 55vw"
      />

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/35 p-6 text-center">
        <Button
          type="button"
          size="lg"
          onClick={() => setActivated(true)}
          className="gap-2 shadow-md"
        >
          <Box className="size-4" aria-hidden="true" />
          <span>{isEn ? 'Interactive 3D View' : 'Xem mô hình 3D'}</span>
        </Button>

        <p className="rounded-md bg-slate-950/70 px-2.5 py-1 text-xs text-white/90">
          {isEn
            ? `360° interactive model (${model3d.format.toUpperCase()}${sizeLabel ? ` · ${sizeLabel}` : ''})`
            : `Mô hình xoay 360° (${model3d.format.toUpperCase()}${sizeLabel ? ` · ${sizeLabel}` : ''})`}
        </p>

        {safeUsdzUrl && isIosQuickLook && (
          <a
            rel="ar"
            href={safeUsdzUrl}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-slate-950/75 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-950/90"
          >
            <Smartphone className="size-3.5" aria-hidden="true" />
            <span>{isEn ? 'Open in Apple AR' : 'Xem thực tế tăng cường (AR)'}</span>
          </a>
        )}
      </div>
    </div>
  );
}
