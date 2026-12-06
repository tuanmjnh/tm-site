'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  getDictionary,
  type AppLocale,
  type Dictionary,
} from '@/lib/i18n/dictionaries';

interface LocaleContextValue {
  locale: AppLocale;
  dict: Dictionary;
  setLocale: (next: AppLocale) => void;
}

const LocaleContext = React.createContext<LocaleContextValue | null>(null);

const STORAGE_KEY = 'tm-site-locale';

export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: AppLocale;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = React.useState<AppLocale>(initialLocale);

  React.useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = React.useCallback(
    (next: AppLocale) => {
      if (next === locale) return;
      setLocaleState(next);
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore storage restrictions
      }
      document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000; SameSite=Lax`;
      document.documentElement.lang = next;
      router.refresh();
    },
    [locale, router]
  );

  const dict = React.useMemo(() => getDictionary(locale), [locale]);

  const value = React.useMemo(
    () => ({ locale, dict, setLocale }),
    [locale, dict, setLocale]
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = React.useContext(LocaleContext);
  if (!ctx) {
    throw new Error('useLocale must be used within LocaleProvider');
  }
  return ctx;
}
