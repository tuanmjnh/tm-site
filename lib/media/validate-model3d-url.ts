/**
 * Safe URL validation for 3D product assets (`glb`, `gltf`, `usdz`, and poster images).
 *
 * Security & correctness rules:
 *  - Permits HTTPS URLs or safe site-relative paths (`/...`, rejecting protocol-relative `//...`)
 *  - Rejects `javascript:`, `data:`, `blob:`, `file:`, and embedded credentials
 *  - Blocks private/loopback IP ranges to prevent local-network fetches
 *  - Strictly separates GLTF/GLB URLs from USDZ URLs so `usdzUrl` is NEVER passed to `GLTFLoader`
 */

const PRIVATE_OR_LOOPBACK_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^\[?::1\]?$/,
  /\.local$/i,
  /\.internal$/i,
];

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return PRIVATE_OR_LOOPBACK_HOST_PATTERNS.some((pattern) =>
    pattern.test(lower)
  );
}

export type Model3dAssetKind = 'gltf' | 'usdz' | 'poster';

export function validateModel3dUrl(
  input: string | null | undefined,
  expectedKind: Model3dAssetKind
): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  if (/[<>\s]/.test(trimmed)) return null;

  let pathnameLower = '';

  if (trimmed.startsWith('/')) {
    // Reject protocol-relative URLs like //evil.example/model.glb
    if (trimmed.startsWith('//') || trimmed === '/') return null;
    pathnameLower = trimmed.split(/[?#]/)[0]?.toLowerCase() ?? '';
  } else {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return null;
    }

    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (isBlockedHost(parsed.hostname)) return null;

    pathnameLower = parsed.pathname.toLowerCase();
  }

  // Strict format guard: never allow `.usdz` to be passed to Three.js GLTFLoader
  if (expectedKind === 'gltf') {
    if (pathnameLower.endsWith('.usdz') || pathnameLower.endsWith('.reality')) {
      return null;
    }
    return trimmed;
  }

  if (expectedKind === 'usdz') {
    if (pathnameLower.endsWith('.glb') || pathnameLower.endsWith('.gltf')) {
      return null;
    }
    return trimmed;
  }

  // Poster image
  if (
    pathnameLower.endsWith('.glb') ||
    pathnameLower.endsWith('.gltf') ||
    pathnameLower.endsWith('.usdz')
  ) {
    return null;
  }
  return trimmed;
}
