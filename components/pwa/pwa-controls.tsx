'use client';

import * as React from 'react';
import { Download, Share, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useLocale } from '@/components/i18n/locale-provider';
import {
  useOnlineStatus,
  usePWAInstall,
} from '@/components/pwa/use-pwa-install';
import { cn } from '@/lib/utils';

export function ServiceWorkerRegistrar() {
  React.useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !window.isSecureContext
    ) {
      return;
    }

    if (process.env.NODE_ENV !== 'production') {
      // Unregister any stale service workers and clear old caches in dev/preview
      // so mismatched /_next/static/ chunks never break React hydration.
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(registrations.map((reg) => reg.unregister()))
        )
        .catch(() => undefined);

      if ('caches' in window) {
        window.caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((key) => key.startsWith('tm-site-'))
                .map((key) => window.caches.delete(key))
            )
          )
          .catch(() => undefined);
      }
      return;
    }

    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Ignore registration errors in restricted preview sandboxes
    });
  }, []);

  return null;
}

export function PWAInstallButton({
  compact = false,
  className,
  showAlwaysInSettings = false,
}: {
  compact?: boolean;
  className?: string;
  showAlwaysInSettings?: boolean;
}) {
  const { dict } = useLocale();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = React.useState(false);

  if (isInstalled) {
    if (!showAlwaysInSettings) return null;
    return (
      <p className="text-xs font-medium text-status-success">
        {dict.customizer.pwaInstalled}
      </p>
    );
  }

  if (isInstallable) {
    return (
      <Button
        type="button"
        variant={compact ? 'outline' : 'default'}
        size={compact ? 'sm' : 'default'}
        onClick={() => void install()}
        className={cn('whitespace-nowrap shrink-0', className)}
      >
        <Download className="size-4" aria-hidden="true" />
        <span>{compact ? dict.pwa.installShort : dict.pwa.installTitle}</span>
      </Button>
    );
  }

  if (isIOS || showAlwaysInSettings) {
    return (
      <>
        <Button
          type="button"
          variant="outline"
          size={compact ? 'sm' : 'default'}
          onClick={() => setShowGuide(true)}
          className={cn('whitespace-nowrap shrink-0', className)}
        >
          <Download className="size-4" aria-hidden="true" />
          <span>{compact ? dict.pwa.installShort : dict.pwa.installTitle}</span>
        </Button>

        <Dialog open={showGuide} onOpenChange={setShowGuide}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>{dict.pwa.iosGuideTitle}</DialogTitle>
              <DialogDescription>
                {dict.customizer.pwaInstallDesc}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 pt-2 text-sm text-text-secondary">
              <div className="flex items-start gap-2.5 rounded-lg border border-border bg-subtle p-3">
                <Share
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <div className="space-y-1.5">
                  <p>{dict.pwa.iosStep1}</p>
                  <p>{dict.pwa.iosStep2}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => setShowGuide(false)}
              >
                {dict.common.close}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const { dict } = useLocale();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-18 left-4 z-50 flex items-center gap-2 rounded-lg border border-border bg-elevated px-3.5 py-2 text-xs font-medium text-status-warning shadow-lg md:bottom-4"
    >
      <WifiOff className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{dict.pwa.offlineBanner}</span>
    </div>
  );
}
