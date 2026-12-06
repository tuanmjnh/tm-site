'use client';

import * as React from 'react';

export type AccentPreset =
  | 'cobalt'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet'
  | 'monochrome';
export type SurfacePreset = 'glass' | 'solid';
export type RadiusPreset = 'sharp' | 'balanced' | 'rounded';
export type DensityPreset = 'compact' | 'comfortable';

export interface AppearanceSettings {
  accent: AccentPreset;
  surface: SurfacePreset;
  radius: RadiusPreset;
  density: DensityPreset;
}

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  accent: 'cobalt',
  surface: 'glass',
  radius: 'balanced',
  density: 'comfortable',
};

const STORAGE_KEY = 'tm-site-appearance-v1';

interface AppearanceContextValue {
  settings: AppearanceSettings;
  updateSettings: (partial: Partial<AppearanceSettings>) => void;
  resetSettings: () => void;
  hydrateSettings: (next: Partial<AppearanceSettings>) => void;
}

const AppearanceContext = React.createContext<AppearanceContextValue | null>(
  null
);

function applyToDocument(settings: AppearanceSettings) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.accent = settings.accent;
  root.dataset.surface = settings.surface;
  root.dataset.radius = settings.radius;
  root.dataset.density = settings.density;
}

function readStoredAppearance(): AppearanceSettings {
  if (typeof window === 'undefined') return DEFAULT_APPEARANCE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const parsed = JSON.parse(raw) as Partial<AppearanceSettings>;
    return {
      accent: parsed.accent ?? DEFAULT_APPEARANCE.accent,
      surface: parsed.surface ?? DEFAULT_APPEARANCE.surface,
      radius: parsed.radius ?? DEFAULT_APPEARANCE.radius,
      density: parsed.density ?? DEFAULT_APPEARANCE.density,
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function AppearanceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, setSettings] =
    React.useState<AppearanceSettings>(DEFAULT_APPEARANCE);

  React.useEffect(() => {
    let active = true;
    const stored = readStoredAppearance();
    applyToDocument(stored);
    void Promise.resolve().then(() => {
      if (active) {
        setSettings(stored);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const persist = React.useCallback((next: AppearanceSettings) => {
    applyToDocument(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const updateSettings = React.useCallback(
    (partial: Partial<AppearanceSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const hydrateSettings = React.useCallback(
    (partial: Partial<AppearanceSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const resetSettings = React.useCallback(() => {
    setSettings(DEFAULT_APPEARANCE);
    persist(DEFAULT_APPEARANCE);
  }, [persist]);

  const value = React.useMemo(
    () => ({ settings, updateSettings, resetSettings, hydrateSettings }),
    [settings, updateSettings, resetSettings, hydrateSettings]
  );

  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance(): AppearanceContextValue {
  const ctx = React.useContext(AppearanceContext);
  if (!ctx) {
    throw new Error('useAppearance must be used within AppearanceProvider');
  }
  return ctx;
}
