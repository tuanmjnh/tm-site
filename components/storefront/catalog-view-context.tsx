'use client';

import * as React from 'react';

export type CatalogViewMode = 'grid' | 'compact' | 'list';

const STORAGE_KEY = 'tm_catalog_view_mode';
const VIEW_CHANGE_EVENT = 'tm:catalog-view-change';

interface CatalogViewContextValue {
  viewMode: CatalogViewMode;
  setViewMode: (mode: CatalogViewMode) => void;
}

const CatalogViewContext = React.createContext<CatalogViewContextValue>({
  viewMode: 'grid',
  setViewMode: () => {},
});

let memoryMode: CatalogViewMode | null = null;

function readStoredMode(fallback: CatalogViewMode): CatalogViewMode {
  if (memoryMode) return memoryMode;
  if (typeof window === 'undefined') return fallback;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'grid' || saved === 'compact' || saved === 'list') {
      memoryMode = saved;
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return fallback;
}

function subscribeStorage(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      memoryMode = null;
      callback();
    }
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(VIEW_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(VIEW_CHANGE_EVENT, callback);
  };
}

export function CatalogViewProvider({
  children,
  defaultMode = 'grid',
}: {
  children: React.ReactNode;
  defaultMode?: CatalogViewMode;
}) {
  const viewMode = React.useSyncExternalStore(
    subscribeStorage,
    () => readStoredMode(defaultMode),
    () => defaultMode
  );

  const setViewMode = React.useCallback((mode: CatalogViewMode) => {
    memoryMode = mode;
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Ignore storage write errors in restricted iframes
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(VIEW_CHANGE_EVENT));
    }
  }, []);

  const value = React.useMemo(
    () => ({ viewMode, setViewMode }),
    [viewMode, setViewMode]
  );

  return (
    <CatalogViewContext.Provider value={value}>
      {children}
    </CatalogViewContext.Provider>
  );
}

export function useCatalogViewMode(): CatalogViewContextValue {
  return React.useContext(CatalogViewContext);
}
