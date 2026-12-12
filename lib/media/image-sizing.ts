export type ImageSizePreset = 'thumb' | 'card' | 'detail' | 'hero' | 'lightbox';

export interface ImagePresetConfig {
  maxWidth: number;
  quality: number;
  sizes: string;
}

export const IMAGE_SIZE_PRESETS: Record<ImageSizePreset, ImagePresetConfig> = {
  thumb: {
    maxWidth: 240,
    quality: 65,
    sizes: '(max-width: 640px) 84px, 120px',
  },
  card: {
    maxWidth: 680,
    quality: 75,
    sizes: '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 31vw',
  },
  detail: {
    maxWidth: 1200,
    quality: 82,
    sizes: '(max-width: 1024px) 100vw, 55vw',
  },
  hero: {
    maxWidth: 1440,
    quality: 85,
    sizes: '(max-width: 1024px) 100vw, 50vw',
  },
  lightbox: {
    maxWidth: 2048,
    quality: 92,
    sizes: '100vw',
  },
};

/**
 * Produces a display-size-appropriate URL for known image CDNs (Cloudinary,
 * Unsplash) while leaving local paths and arbitrary hosts untouched for
 * Next.js `<Image>` optimization. Fullscreen slideshow (`lightbox`) explicitly
 * requests a separate high-resolution variant (`2048px`) from card/thumbnail sizes.
 */
export function getSizedImageUrl(
  rawUrl: string | undefined | null,
  preset: ImageSizePreset = 'card'
): string | undefined {
  if (!rawUrl || !rawUrl.trim()) return undefined;
  const trimmed = rawUrl.trim();

  // Keep relative paths, SVGs, and data URLs untouched
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:') ||
    /\.svg(\?.*)?$/i.test(trimmed)
  ) {
    return trimmed;
  }

  const { maxWidth, quality } = IMAGE_SIZE_PRESETS[preset];

  try {
    const parsed = new URL(trimmed);

    // Cloudinary delivery URLs: insert/replace width & auto format transform after /upload/
    if (
      parsed.hostname === 'res.cloudinary.com' &&
      parsed.pathname.includes('/upload/')
    ) {
      const uploadMarker = '/upload/';
      const idx = parsed.pathname.indexOf(uploadMarker);
      const before = parsed.pathname.slice(0, idx + uploadMarker.length);
      const after = parsed.pathname.slice(idx + uploadMarker.length);
      const segments = after.split('/');
      const firstSeg = segments[0] ?? '';

      const cloudQuality =
        preset === 'lightbox'
          ? 'q_auto:best'
          : preset === 'thumb'
            ? 'q_auto:eco'
            : 'q_auto:good';
      const transform = `f_auto,${cloudQuality},w_${maxWidth},c_limit`;

      // If first segment looks like an existing Cloudinary transform (not a version `v1234` and not filename)
      const isExistingTransform =
        firstSeg.length > 0 &&
        !/^v\d+$/.test(firstSeg) &&
        /(^|,)(w_|h_|c_|f_|q_|dpr_|ar_)/.test(firstSeg);

      if (isExistingTransform) {
        const cleaned = firstSeg
          .split(',')
          .filter(
            (part) =>
              !part.startsWith('w_') &&
              !part.startsWith('q_') &&
              !part.startsWith('f_') &&
              !part.startsWith('c_')
          );
        segments[0] = [...cleaned, transform].join(',');
        parsed.pathname = `${before}${segments.join('/')}`;
      } else {
        parsed.pathname = `${before}${transform}/${after}`;
      }
      return parsed.toString();
    }

    // Unsplash delivery URLs
    if (
      parsed.hostname === 'images.unsplash.com' ||
      parsed.hostname === 'plus.unsplash.com'
    ) {
      parsed.searchParams.set('auto', 'format');
      parsed.searchParams.set('fit', 'max');
      parsed.searchParams.set('w', String(maxWidth));
      parsed.searchParams.set('q', String(quality));
      if (preset !== 'thumb') {
        parsed.searchParams.delete('h');
      }
      return parsed.toString();
    }

    // Pexels delivery URLs (avoid downloading raw 4K/6K originals)
    if (parsed.hostname === 'images.pexels.com') {
      parsed.searchParams.set('auto', 'compress');
      parsed.searchParams.set('cs', 'tinysrgb');
      parsed.searchParams.set('w', String(maxWidth));
      return parsed.toString();
    }
  } catch {
    return trimmed;
  }

  return trimmed;
}
