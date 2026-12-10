import 'server-only';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const MAX_CACHE_ENTRIES = 200;

declare global {
  var __tmSiteServerMemoryCache: Map<string, CacheEntry<unknown>> | undefined;
  var __tmSiteServerInflightCache: Map<string, Promise<unknown>> | undefined;
}

function getValueStore(): Map<string, CacheEntry<unknown>> {
  if (!globalThis.__tmSiteServerMemoryCache) {
    globalThis.__tmSiteServerMemoryCache = new Map();
  }
  return globalThis.__tmSiteServerMemoryCache;
}

function getInflightStore(): Map<string, Promise<unknown>> {
  if (!globalThis.__tmSiteServerInflightCache) {
    globalThis.__tmSiteServerInflightCache = new Map();
  }
  return globalThis.__tmSiteServerInflightCache;
}

/**
 * Bounded in-memory TTL cache with in-flight promise coalescing for
 * server-side MongoDB/API reads. Automatically clears expired entries
 * and supports explicit invalidation from `/api/v1/revalidate`.
 */
export async function withServerTtlCache<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  const store = getValueStore();
  const now = Date.now();
  const cached = store.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.value as T;
  }

  const inflight = getInflightStore();
  const existingPromise = inflight.get(key);
  if (existingPromise) {
    return (await existingPromise) as T;
  }

  const promise = loader()
    .then((result) => {
      if (store.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = store.keys().next().value;
        if (oldestKey !== undefined) {
          store.delete(oldestKey);
        }
      }
      store.set(key, { value: result, expiresAt: Date.now() + ttlMs });
      return result;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, promise);
  return await promise;
}

export function invalidateServerTtlCache(prefix?: string): void {
  const store = getValueStore();
  if (!prefix) {
    store.clear();
    return;
  }
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}
