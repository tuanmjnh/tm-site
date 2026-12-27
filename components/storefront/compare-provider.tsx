'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { useLocale } from '@/components/i18n/locale-provider';

export interface CompareItemSummary {
  id: string;
  slug: string;
  name: string;
  sku?: string;
  thumbnailUrl?: string;
  priceAmount?: number;
  currency?: string;
  categoryName: string;
  canonicalPath: string;
}

interface CompareContextValue {
  items: CompareItemSummary[];
  maxItems: number;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
  isCompared: (productId: string) => boolean;
  toggleCompare: (item: CompareItemSummary) => void;
  replaceCompareItems: (nextItems: CompareItemSummary[]) => void;
  removeCompare: (productId: string) => void;
  clearCompare: () => void;
}

const STORAGE_KEY = 'tm-site:compare:v1';
const MAX_COMPARE_ITEMS = 3;

const CompareContext = React.createContext<CompareContextValue | null>(null);

const listeners = new Set<() => void>();
let cachedSnapshot: CompareItemSummary[] = [];
let initializedClient = false;

function readFromStorage(): CompareItemSummary[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is CompareItemSummary =>
          Boolean(x) &&
          typeof x.id === 'string' &&
          typeof x.slug === 'string' &&
          typeof x.name === 'string'
      )
      .slice(0, MAX_COMPARE_ITEMS);
  } catch {
    return [];
  }
}

function writeToStorage(next: CompareItemSummary[]) {
  cachedSnapshot = next.slice(0, MAX_COMPARE_ITEMS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedSnapshot));
    } catch {
      // Ignore quota errors
    }
  }
  for (const listener of listeners) {
    listener();
  }
}

function subscribeCompare(listener: () => void) {
  if (!initializedClient && typeof window !== 'undefined') {
    initializedClient = true;
    cachedSnapshot = readFromStorage();
  }
  listeners.add(listener);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cachedSnapshot = readFromStorage();
      listener();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function getClientSnapshot(): CompareItemSummary[] {
  if (!initializedClient && typeof window !== 'undefined') {
    initializedClient = true;
    cachedSnapshot = readFromStorage();
  }
  return cachedSnapshot;
}

const EMPTY_SERVER_SNAPSHOT: CompareItemSummary[] = [];
function getServerSnapshot(): CompareItemSummary[] {
  return EMPTY_SERVER_SNAPSHOT;
}

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const items = React.useSyncExternalStore(
    subscribeCompare,
    getClientSnapshot,
    getServerSnapshot
  );
  const [modalOpen, setModalOpen] = React.useState(false);

  const isCompared = React.useCallback(
    (productId: string) => items.some((entry) => entry.id === productId),
    [items]
  );

  const removeCompare = React.useCallback(
    (productId: string) => {
      const current = getClientSnapshot();
      const target = current.find((entry) => entry.id === productId);
      const next = current.filter((entry) => entry.id !== productId);
      writeToStorage(next);
      if (target) {
        toast.message(
          isEn
            ? `Removed ${target.name} from comparison`
            : `Đã bỏ ${target.name} khỏi danh sách so sánh`
        );
      }
      if (next.length === 0) {
        setModalOpen(false);
      }
    },
    [isEn]
  );

  const clearCompare = React.useCallback(() => {
    writeToStorage([]);
    setModalOpen(false);
    toast.message(
      isEn ? 'Comparison list cleared' : 'Đã xóa toàn bộ danh sách so sánh'
    );
  }, [isEn]);

  const toggleCompare = React.useCallback(
    (item: CompareItemSummary) => {
      const current = getClientSnapshot();
      const exists = current.some((entry) => entry.id === item.id);
      if (exists) {
        writeToStorage(current.filter((entry) => entry.id !== item.id));
        toast.message(
          isEn
            ? `Removed ${item.name} from comparison`
            : `Đã bỏ ${item.name} khỏi danh sách so sánh`
        );
        return;
      }
      if (current.length >= MAX_COMPARE_ITEMS) {
        toast.warning(
          isEn
            ? `You can compare up to ${MAX_COMPARE_ITEMS} products at once.`
            : `Chỉ có thể so sánh tối đa ${MAX_COMPARE_ITEMS} sản phẩm cùng lúc.`
        );
        return;
      }
      const next = [...current, item];
      writeToStorage(next);
      toast.success(
        isEn
          ? `Added ${item.name} to comparison (${next.length}/${MAX_COMPARE_ITEMS})`
          : `Đã thêm ${item.name} để so sánh (${next.length}/${MAX_COMPARE_ITEMS})`
      );
    },
    [isEn]
  );

  const replaceCompareItems = React.useCallback(
    (nextItems: CompareItemSummary[]) => {
      writeToStorage(nextItems.slice(0, MAX_COMPARE_ITEMS));
    },
    []
  );

  const value = React.useMemo<CompareContextValue>(
    () => ({
      items,
      maxItems: MAX_COMPARE_ITEMS,
      modalOpen,
      setModalOpen,
      isCompared,
      toggleCompare,
      replaceCompareItems,
      removeCompare,
      clearCompare,
    }),
    [
      items,
      modalOpen,
      isCompared,
      toggleCompare,
      replaceCompareItems,
      removeCompare,
      clearCompare,
    ]
  );

  return (
    <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
  );
}

export function useCompare(): CompareContextValue {
  const ctx = React.useContext(CompareContext);
  if (!ctx) {
    return {
      items: [],
      maxItems: MAX_COMPARE_ITEMS,
      modalOpen: false,
      setModalOpen: () => {},
      isCompared: () => false,
      toggleCompare: () => {},
      replaceCompareItems: () => {},
      removeCompare: () => {},
      clearCompare: () => {},
    };
  }
  return ctx;
}
