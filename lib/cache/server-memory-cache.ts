interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  staleUntil: number;
  tags: ReadonlySet<string>;
}

export interface ServerTtlCacheOptions {
  tags?: readonly string[];
  /**
   * Extra window (ms) after `ttlMs` during which a stale value may be returned
   * immediately while a single deduplicated refresh runs in the background.
   */
  staleWhileRevalidateMs?: number;
}

const MAX_CACHE_ENTRIES = 250;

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

function storeEntry<T>(
  store: Map<string, CacheEntry<unknown>>,
  key: string,
  value: T,
  ttlMs: number,
  options?: ServerTtlCacheOptions
): void {
  if (store.has(key)) {
    store.delete(key);
  } else if (store.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey !== undefined) {
      store.delete(oldestKey);
    }
  }
  const now = Date.now();
  const swrMs = Math.max(0, options?.staleWhileRevalidateMs ?? 0);
  const tagSet = new Set<string>(
    (options?.tags ?? []).map((t) => t.trim()).filter(Boolean)
  );
  store.set(key, {
    value,
    expiresAt: now + ttlMs,
    staleUntil: now + ttlMs + swrMs,
    tags: tagSet,
  });
}

function triggerLoad<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
  options?: ServerTtlCacheOptions
): Promise<T> {
  const store = getValueStore();
  const inflight = getInflightStore();
  const existingPromise = inflight.get(key);
  if (existingPromise) {
    return existingPromise as Promise<T>;
  }

  const promise = loader()
    .then((result) => {
      storeEntry(store, key, result, ttlMs, options);
      return result;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}

/**
 * Bounded in-memory TTL cache with tag-based selective invalidation,
 * stale-while-revalidate background refresh, and in-flight promise coalescing
 * for server-side MongoDB/API reads.
 */
export async function withServerTtlCache<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
  options?: ServerTtlCacheOptions
): Promise<T> {
  const store = getValueStore();
  const now = Date.now();
  const cached = store.get(key);

  if (cached) {
    if (cached.expiresAt > now) {
      // Fresh cache hit
      return cached.value as T;
    }
    if (cached.staleUntil > now) {
      // Stale-while-revalidate hit: return immediately & refresh silently in background
      void triggerLoad(key, ttlMs, loader, options).catch(() => {
        // Keep serving stale value until staleUntil expires if refresh fails transiently
      });
      return cached.value as T;
    }
    store.delete(key);
  }

  return await triggerLoad(key, ttlMs, loader, options);
}

/**
 * Evicts cache entries by prefix (or clears the entire store when omitted).
 */
export function invalidateServerTtlCache(prefix?: string): number {
  const store = getValueStore();
  if (!prefix) {
    const count = store.size;
    store.clear();
    return count;
  }
  let evicted = 0;
  for (const key of Array.from(store.keys())) {
    if (key.startsWith(prefix)) {
      store.delete(key);
      evicted += 1;
    }
  }
  return evicted;
}

/**
 * Selectively evicts only cached entries tagged with any of the provided tags.
 * Passing `tm:all` clears the entire in-memory cache store.
 */
export function invalidateServerTtlCacheByTags(tags: readonly string[]): number {
  const store = getValueStore();
  const normalized = tags.map((t) => t.trim()).filter(Boolean);
  if (normalized.length === 0) return 0;

  if (normalized.includes('tm:all')) {
    const count = store.size;
    store.clear();
    return count;
  }

  const targetSet = new Set(normalized);
  let evicted = 0;
  for (const [key, entry] of Array.from(store.entries())) {
    for (const tag of entry.tags) {
      if (targetSet.has(tag)) {
        store.delete(key);
        evicted += 1;
        break;
      }
    }
  }
  return evicted;
}

export function getServerTtlCacheStats(): {
  size: number;
  inflightCount: number;
  maxEntries: number;
} {
  return {
    size: getValueStore().size,
    inflightCount: getInflightStore().size,
    maxEntries: MAX_CACHE_ENTRIES,
  };
}
