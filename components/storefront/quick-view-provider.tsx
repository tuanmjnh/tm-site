'use client';

import * as React from 'react';
import type { PublicProductCardDTO } from '@/lib/api/schemas';
import { ProductQuickViewDialog } from '@/components/storefront/product-quick-view-dialog';

interface QuickViewContextValue {
  openQuickView: (product: PublicProductCardDTO) => void;
  closeQuickView: () => void;
}

const QuickViewContext = React.createContext<QuickViewContextValue | null>(null);

export function QuickViewProvider({ children }: { children: React.ReactNode }) {
  const [activeProduct, setActiveProduct] =
    React.useState<PublicProductCardDTO | null>(null);

  const openQuickView = React.useCallback((product: PublicProductCardDTO) => {
    setActiveProduct(product);
  }, []);

  const closeQuickView = React.useCallback(() => {
    setActiveProduct(null);
  }, []);

  const value = React.useMemo(
    () => ({ openQuickView, closeQuickView }),
    [openQuickView, closeQuickView]
  );

  return (
    <QuickViewContext.Provider value={value}>
      {children}
      <ProductQuickViewDialog
        product={activeProduct}
        onOpenChange={(open) => {
          if (!open) setActiveProduct(null);
        }}
      />
    </QuickViewContext.Provider>
  );
}

export function useQuickView(): QuickViewContextValue {
  const ctx = React.useContext(QuickViewContext);
  if (!ctx) {
    throw new Error('useQuickView must be used within QuickViewProvider');
  }
  return ctx;
}
