'use client';

import * as React from 'react';

export interface ActiveProductConsultation {
  productName: string;
  productSlug: string;
  sku?: string;
  variantLabel?: string;
  priceText?: string;
}

interface ConsultationContextValue {
  activeProduct: ActiveProductConsultation | null;
  setActiveProduct: (product: ActiveProductConsultation | null) => void;
}

const ConsultationContext =
  React.createContext<ConsultationContextValue | null>(null);

export function ConsultationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [activeProduct, setActiveProduct] =
    React.useState<ActiveProductConsultation | null>(null);

  const value = React.useMemo(
    () => ({ activeProduct, setActiveProduct }),
    [activeProduct]
  );

  return (
    <ConsultationContext.Provider value={value}>
      {children}
    </ConsultationContext.Provider>
  );
}

export function useConsultationContext(): ConsultationContextValue {
  const ctx = React.useContext(ConsultationContext);
  if (!ctx) {
    return {
      activeProduct: null,
      setActiveProduct: () => {},
    };
  }
  return ctx;
}
