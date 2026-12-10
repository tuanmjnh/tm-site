'use client';

import * as React from 'react';
import { useTheme } from 'next-themes';
import {
  Check,
  CloudCheck,
  Globe,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useLocale } from '@/components/i18n/locale-provider';
import {
  useAppearance,
  type AccentPreset,
  type DensityPreset,
  type RadiusPreset,
  type SurfacePreset,
} from '@/components/site/appearance-provider';
import { PWAInstallButton } from '@/components/pwa/pwa-controls';
import { cn } from '@/lib/utils';

const ACCENT_OPTIONS: {
  id: AccentPreset;
  labelVi: string;
  labelEn: string;
  swatch: string;
}[] = [
  { id: 'cobalt', labelVi: 'Cobalt', labelEn: 'Cobalt', swatch: '#1d4ed8' },
  { id: 'emerald', labelVi: 'Ngọc lục', labelEn: 'Emerald', swatch: '#047857' },
  { id: 'amber', labelVi: 'Đồng ấm', labelEn: 'Amber', swatch: '#b45309' },
  { id: 'rose', labelVi: 'Đỏ rượu', labelEn: 'Crimson', swatch: '#be123c' },
  { id: 'violet', labelVi: 'Tím chàm', labelEn: 'Indigo', swatch: '#6d28d9' },
  {
    id: 'monochrome',
    labelVi: 'Đơn sắc',
    labelEn: 'Mono',
    swatch: '#18181b',
  },
];

export function AppearanceCustomizerSheet({
  onSyncPreferences,
  isSignedIn = false,
  triggerVariant = 'icon',
}: {
  onSyncPreferences?: (prefs: {
    accent: AccentPreset;
    surface: SurfacePreset;
    radius: RadiusPreset;
    density: DensityPreset;
    locale: 'vi' | 'en';
  }) => void;
  isSignedIn?: boolean;
  triggerVariant?: 'icon' | 'button';
}) {
  const { locale, dict, setLocale } = useLocale();
  const { theme, setTheme } = useTheme();
  const { settings, updateSettings, resetSettings } = useAppearance();

  function handleUpdate<K extends keyof typeof settings>(
    key: K,
    value: (typeof settings)[K]
  ) {
    updateSettings({ [key]: value });
    onSyncPreferences?.({ ...settings, [key]: value, locale });
  }

  function handleLocaleChange(nextLocale: 'vi' | 'en') {
    setLocale(nextLocale);
    onSyncPreferences?.({ ...settings, locale: nextLocale });
  }

  function handleReset() {
    resetSettings();
    setTheme('system');
    onSyncPreferences?.({
      accent: 'cobalt',
      surface: 'glass',
      radius: 'balanced',
      density: 'comfortable',
      locale,
    });
  }

  return (
    <Sheet>
      <SheetTrigger asChild>
        {triggerVariant === 'button' ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2 whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            <span>{dict.common.customize}</span>
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={dict.header.openCustomizer}
            title={dict.header.openCustomizer}
            className="size-8 text-text-secondary hover:text-foreground"
          >
            <Palette className="size-4" aria-hidden="true" />
          </Button>
        )}
      </SheetTrigger>

      <SheetContent
        side="right"
        className="w-[340px] sm:w-[400px] overflow-y-auto p-6"
      >
        <SheetHeader className="p-0 pb-4 text-left">
          <SheetTitle className="flex items-center gap-2 text-base">
            <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
            <span>{dict.customizer.title}</span>
          </SheetTitle>
          <SheetDescription className="text-xs leading-relaxed">
            {dict.customizer.subtitle}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-6 pt-2">
          {/* Language VI / EN */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Globe className="size-3.5 text-text-muted" aria-hidden="true" />
              <span>{dict.customizer.languageLabel}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['vi', 'en'] as const).map((code) => {
                const active = locale === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleLocaleChange(code)}
                    className={cn(
                      'flex h-10 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap',
                      active
                        ? 'border-primary bg-[var(--accent-selected)] text-foreground'
                        : 'border-border bg-elevated text-text-secondary hover:border-[var(--border-strong)] hover:text-foreground'
                    )}
                  >
                    <span className="font-mono text-xs uppercase">{code}</span>
                    <span>{code === 'vi' ? 'Tiếng Việt' : 'English'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Separator />

          {/* Theme Mode Light / Dark / System */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-foreground">
              {dict.customizer.themeModeLabel}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'light', label: dict.customizer.light, Icon: Sun },
                { id: 'dark', label: dict.customizer.dark, Icon: Moon },
                { id: 'system', label: dict.customizer.system, Icon: Monitor },
              ].map(({ id, label, Icon }) => {
                const active = theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTheme(id)}
                    className={cn(
                      'flex h-10 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                      active
                        ? 'border-primary bg-[var(--accent-selected)] text-foreground'
                        : 'border-border bg-elevated text-text-secondary hover:border-[var(--border-strong)] hover:text-foreground'
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Separator />

          {/* Accent Color Palette */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-foreground">
              {dict.customizer.accentLabel}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {ACCENT_OPTIONS.map((option) => {
                const active = settings.accent === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => handleUpdate('accent', option.id)}
                    className={cn(
                      'flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer',
                      active
                        ? 'border-primary bg-[var(--accent-selected)] text-foreground'
                        : 'border-border bg-elevated text-text-secondary hover:border-[var(--border-strong)] hover:text-foreground'
                    )}
                  >
                    <span
                      className="flex size-4 shrink-0 items-center justify-center rounded-full border border-black/10 dark:border-white/20"
                      style={{ backgroundColor: option.swatch }}
                    >
                      {active && (
                        <Check className="size-2.5 text-white" aria-hidden="true" />
                      )}
                    </span>
                    <span className="truncate">
                      {locale === 'en' ? option.labelEn : option.labelVi}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <Separator />

          {/* Surface Finish */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-foreground">
              {dict.customizer.surfaceLabel}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'glass', label: dict.customizer.surfaceGlass },
                  { id: 'solid', label: dict.customizer.surfaceSolid },
                ] as const
              ).map((item) => {
                const active = settings.surface === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleUpdate('surface', item.id)}
                    className={cn(
                      'h-10 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                      active
                        ? 'border-primary bg-[var(--accent-selected)] text-foreground'
                        : 'border-border bg-elevated text-text-secondary hover:border-[var(--border-strong)] hover:text-foreground'
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Corner Radius */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-foreground">
              {dict.customizer.radiusLabel}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'sharp', label: dict.customizer.radiusSharp },
                  { id: 'balanced', label: dict.customizer.radiusBalanced },
                  { id: 'rounded', label: dict.customizer.radiusRounded },
                ] as const
              ).map((item) => {
                const active = settings.radius === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleUpdate('radius', item.id)}
                    className={cn(
                      'h-9 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                      active
                        ? 'border-primary bg-[var(--accent-selected)] text-foreground'
                        : 'border-border bg-elevated text-text-secondary hover:border-[var(--border-strong)] hover:text-foreground'
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Layout Density */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-foreground">
              {dict.customizer.densityLabel}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'compact', label: dict.customizer.densityCompact },
                  {
                    id: 'comfortable',
                    label: dict.customizer.densityComfortable,
                  },
                ] as const
              ).map((item) => {
                const active = settings.density === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleUpdate('density', item.id)}
                    className={cn(
                      'h-9 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                      active
                        ? 'border-primary bg-[var(--accent-selected)] text-foreground'
                        : 'border-border bg-elevated text-text-secondary hover:border-[var(--border-strong)] hover:text-foreground'
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <Separator />

          {/* PWA Section */}
          <div className="space-y-2.5 rounded-lg border border-border bg-subtle/60 p-3.5">
            <p className="text-xs font-semibold text-foreground">
              {dict.customizer.pwaLabel}
            </p>
            <p className="text-xs leading-relaxed text-text-secondary">
              {dict.customizer.pwaInstallDesc}
            </p>
            <PWAInstallButton showAlwaysInSettings className="w-full" />
          </div>

          {isSignedIn && (
            <p className="flex items-center gap-1.5 text-xs text-text-muted">
              <CloudCheck
                className="size-3.5 shrink-0 text-status-success"
                aria-hidden="true"
              />
              <span>{dict.customizer.syncedCloud}</span>
            </p>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            className="w-full"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>{dict.customizer.resetDefaults}</span>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
