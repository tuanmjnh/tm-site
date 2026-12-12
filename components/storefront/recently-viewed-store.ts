'use client';

import * as React from 'react';

export interface RecentlyViewedItem {
  id: string;
  slug: string;
  sku?: string;
  name: string;
  categoryName: string;
  thumbnailUrl?: string;
  priceAmount?: number;
  currency?: string;
  canonicalPath: string;
  viewedAt: number;
}

const STORAGE_KEY = 'tm-site:recently-viewed:v1';
const MAX_RECENT_ITEMS = 8;

const listeners = new Set<() => void>();
let cachedSnapshot: RecentlyViewedItem[] = [];
let initialized = false;

function readStorage(): RecentlyViewedItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is RecentlyViewedItem =>
          Boolean(entry) &&
          typeof entry.id === 'string' &&
          typeof entry.slug === 'string' &&
          typeof entry.name === 'string' &&
          typeof entry.canonicalPath === 'string'
      )
      .slice(0, MAX_RECENT_ITEMS);
  } catch {
    return [];
  }
}

function writeStorage(next: RecentlyViewedItem[]) {
  cachedSnapshot = next.slice(0, MAX_RECENT_ITEMS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedSnapshot));
    } catch {
      // Ignore quota / private browsing errors
    }
  }
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  if (!initialized && typeof window !== 'undefined') {
    initialized = true;
    cachedSnapshot = readStorage();
  }
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      cachedSnapshot = readStorage();
      listener();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function getClientSnapshot(): RecentlyViewedItem[] {
  if (!initialized && typeof window !== 'undefined') {
    initialized = true;
    cachedSnapshot = readStorage();
  }
  return cachedSnapshot;
}

const EMPTY_SERVER_SNAPSHOT: RecentlyViewedItem[] = [];
function getServerSnapshot(): RecentlyViewedItem[] {
  return EMPTY_SERVER_SNAPSHOT;
}

export function recordRecentlyViewed(
  item: Omit<RecentlyViewedItem, 'viewedAt'>
): void {
  if (typeof window === 'undefined' || !item.id || !item.slug) return;
  const current = getClientSnapshot();
  const filtered = current.filter((entry) => entry.id !== item.id);
  const next: RecentlyViewedItem[] = [
    { ...item, viewedAt: Date.now() },
    ...filtered,
  ].slice(0, MAX_RECENT_ITEMS);
  writeStorage(next);
}

export function clearRecentlyViewed(): void {
  writeStorage([]);
}

export function useRecentlyViewed(): RecentlyViewedItem[] {
  return React.useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );
}
