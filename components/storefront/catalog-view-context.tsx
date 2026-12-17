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

function readStoredMode(fallback: CatalogViewMode): CatalogViewMode {
  if (typeof window === 'undefined') return fallback;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'grid' || saved === 'compact' || saved === 'list') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return fallback;
}

function subscribeStorage(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener(VIEW_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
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
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
      window.dispatchEvent(new Event(VIEW_CHANGE_EVENT));
    } catch {
      // Ignore storage write errors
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
