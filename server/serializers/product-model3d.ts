import { ProductModel3DDocSchema } from '@tuanmjnh/tm-data-contracts';
import { getServerEnv } from '@/lib/config/env';
import { resolveModel3dAssetUrl } from '@/lib/media/validate-model3d-url';
import type { PublicProductModel3DDTO } from '@/lib/api/schemas';
import { normalizeMongoValue } from './normalize-mongo-doc';

/**
 * Validates and serializes persisted `product.model3d` against `@tuanmjnh/tm-data-contracts@0.2.0`
 * `ProductModel3DDocSchema` into a strict public DTO.
 *
 * Guarantees:
 *  - Normalizes BSON ObjectIds (`assetId`, `posterAssetId`, `usdzAssetId`) before Zod v4 parsing
 *  - Joins relative `/api/media/file/...` and `/assets/...` paths with configured `tm-admin` origin
 *  - Returns `undefined` when `model3d` is missing, invalid, or uses an unsafe URL
 *  - NEVER allows `.usdz` URLs to be assigned to `url` (which feeds Three.js `GLTFLoader`)
 *  - Strips internal storage/admin fields (`assetId`, `posterAssetId`, `usdzAssetId`, `checksum`)
 *  - Defaults `autoRotate` to `false` and `cameraControls` to `true`
 */
export function serializePublicProductModel3D(
  rawModel3d: unknown,
  fallbackPosterUrl?: string,
  adminOrigin?: string | null
): PublicProductModel3DDTO | undefined {
  if (!rawModel3d || typeof rawModel3d !== 'object') return undefined;

  let parsed: ReturnType<typeof ProductModel3DDocSchema.safeParse>;
  try {
    parsed = ProductModel3DDocSchema.safeParse(normalizeMongoValue(rawModel3d));
  } catch {
    return undefined;
  }
  if (!parsed.success) return undefined;

  const resolvedAdminOrigin =
    adminOrigin !== undefined ? adminOrigin : getServerEnv().adminApiUrl;
  const data = parsed.data;
  const safeGltfUrl = resolveModel3dAssetUrl(
    data.url,
    'gltf',
    resolvedAdminOrigin
  );
  if (!safeGltfUrl) return undefined;

  const safePosterUrl =
    resolveModel3dAssetUrl(data.posterUrl, 'poster', resolvedAdminOrigin) ??
    resolveModel3dAssetUrl(fallbackPosterUrl, 'poster', resolvedAdminOrigin) ??
    undefined;

  const safeUsdzUrl =
    resolveModel3dAssetUrl(data.usdzUrl, 'usdz', resolvedAdminOrigin) ??
    undefined;

  return {
    url: safeGltfUrl,
    format: data.format === 'gltf' ? 'gltf' : 'glb',
    ...(safePosterUrl ? { posterUrl: safePosterUrl } : {}),
    ...(safeUsdzUrl ? { usdzUrl: safeUsdzUrl } : {}),
    autoRotate: Boolean(data.autoRotate),
    cameraControls: data.cameraControls !== false,
    autoPlayAnimation: Boolean(data.autoPlayAnimation),
    ...(typeof data.fileSizeBytes === 'number' &&
    Number.isFinite(data.fileSizeBytes) &&
    data.fileSizeBytes > 0
      ? { fileSizeBytes: Math.round(data.fileSizeBytes) }
      : {}),
  };
}
