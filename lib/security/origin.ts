/**
 * Validates that a mutating browser request originates from the active host.
 * Handles comma-separated `x-forwarded-host` values emitted by reverse proxies
 * (e.g. Cloud Run / preview gateways) so legitimate same-origin requests are
 * never falsely rejected with HTTP 403.
 */
export function isAllowedSameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;

  const candidates = new Set<string>();
  const forwardedHost = req.headers.get('x-forwarded-host');
  if (forwardedHost) {
    for (const part of forwardedHost.split(',')) {
      const trimmed = part.trim().toLowerCase();
      if (trimmed) candidates.add(trimmed);
    }
  }
  const host = req.headers.get('host');
  if (host) {
    const trimmed = host.trim().toLowerCase();
    if (trimmed) candidates.add(trimmed);
  }

  if (candidates.size === 0) return true;

  try {
    const originHost = new URL(origin).host.toLowerCase();
    return candidates.has(originHost);
  } catch {
    return false;
  }
}
