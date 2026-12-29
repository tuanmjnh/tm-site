'use client';

import * as React from 'react';
import {
  Database,
  Loader2,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/components/i18n/locale-provider';
import { PWAInstallButton } from '@/components/pwa/pwa-controls';
import { useOnlineStatus } from '@/components/pwa/use-pwa-install';

interface CacheStats {
  supported: boolean;
  cacheCount: number;
  entryCount: number;
  estimatedBytes: number | null;
  swStatus: 'active' | 'inactive' | 'dev' | 'unsupported';
}

function formatBytes(bytes: number | null, isEn: boolean): string {
  if (bytes === null) return isEn ? 'N/A' : 'Chưa rõ';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function readBrowserCacheStats(): Promise<CacheStats> {
  if (typeof window === 'undefined') {
    return {
      supported: false,
      cacheCount: 0,
      entryCount: 0,
      estimatedBytes: null,
      swStatus: 'unsupported',
    };
  }

  const cachesSupported = 'caches' in window;
  let cacheCount = 0;
  let entryCount = 0;

  if (cachesSupported) {
    try {
      const keys = await window.caches.keys();
      cacheCount = keys.length;
      const counts = await Promise.all(
        keys.map(async (key) => {
          try {
            const cache = await window.caches.open(key);
            const requests = await cache.keys();
            return requests.length;
          } catch {
            return 0;
          }
        })
      );
      entryCount = counts.reduce((sum, n) => sum + n, 0);
    } catch {
      // Restricted browser context
    }
  }

  let estimatedBytes: number | null = null;
  if ('storage' in navigator && typeof navigator.storage?.estimate === 'function') {
    try {
      const estimate = await navigator.storage.estimate();
      if (typeof estimate.usage === 'number') {
        estimatedBytes = estimate.usage;
      }
    } catch {
      estimatedBytes = null;
    }
  }

  let swStatus: CacheStats['swStatus'] = 'unsupported';
  if ('serviceWorker' in navigator) {
    if (process.env.NODE_ENV !== 'production') {
      swStatus = 'dev';
    } else {
      try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        const hasActive = registrations.some((r) => Boolean(r.active));
        swStatus = hasActive ? 'active' : 'inactive';
      } catch {
        swStatus = 'inactive';
      }
    }
  }

  return {
    supported: cachesSupported,
    cacheCount,
    entryCount,
    estimatedBytes,
    swStatus,
  };
}

export function PWACacheManager() {
  const { locale, dict } = useLocale();
  const isEn = locale === 'en';
  const isOnline = useOnlineStatus();
  const [stats, setStats] = React.useState<CacheStats | null>(null);
  const [busyAction, setBusyAction] = React.useState<'refresh' | 'clear' | null>(
    null
  );

  React.useEffect(() => {
    let cancelled = false;
    void readBrowserCacheStats().then((result) => {
      if (!cancelled) {
        setStats(result);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleRefresh() {
    setBusyAction('refresh');
    try {
      if (
        typeof navigator !== 'undefined' &&
        'serviceWorker' in navigator &&
        process.env.NODE_ENV === 'production'
      ) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.allSettled(regs.map((r) => r.update()));
      }
      const nextStats = await readBrowserCacheStats();
      setStats(nextStats);
      toast.success(
        isEn
          ? 'PWA cache status refreshed.'
          : 'Đã cập nhật trạng thái dữ liệu PWA.'
      );
    } catch {
      toast.error(
        isEn
          ? 'Could not refresh cache info.'
          : 'Không thể cập nhật thông tin cache.'
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleClearCache() {
    if (typeof window === 'undefined' || !('caches' in window)) {
      toast.error(
        isEn
          ? 'Cache storage is not available in this browser.'
          : 'Trình duyệt không hỗ trợ quản lý Cache Storage.'
      );
      return;
    }

    setBusyAction('clear');
    try {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));

      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.allSettled(regs.map((reg) => reg.update()));
      }

      const nextStats = await readBrowserCacheStats();
      setStats(nextStats);
      toast.success(
        isEn
          ? `Cleared ${keys.length} offline cache store(s). Your cart and account remain safe.`
          : `Đã xóa ${keys.length} bộ nhớ cache offline. Giỏ hàng và tài khoản vẫn được giữ nguyên.`
      );
    } catch {
      toast.error(
        isEn
          ? 'Failed to clear offline cache.'
          : 'Không thể xóa bộ nhớ cache offline.'
      );
    } finally {
      setBusyAction(null);
    }
  }

  const swLabel = (() => {
    if (!stats) return '—';
    switch (stats.swStatus) {
      case 'active':
        return isEn ? 'Active' : 'Đang hoạt động';
      case 'dev':
        return isEn ? 'Dev mode (bypass)' : 'Chế độ thử nghiệm';
      case 'inactive':
        return isEn ? 'Inactive' : 'Chưa kích hoạt';
      default:
        return isEn ? 'Unsupported' : 'Không hỗ trợ';
    }
  })();

  const hasCaches = (stats?.cacheCount ?? 0) > 0 || (stats?.entryCount ?? 0) > 0;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-subtle/50 p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Database className="size-3.5 text-primary" aria-hidden="true" />
            <span>{dict.customizer.pwaLabel}</span>
          </p>
          <p className="text-[11px] leading-relaxed text-text-muted">
            {dict.customizer.pwaCacheDesc}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-text-secondary">
          {isOnline ? (
            <>
              <Wifi className="size-3 text-status-success" aria-hidden="true" />
              <span>{isEn ? 'Online' : 'Trực tuyến'}</span>
            </>
          ) : (
            <>
              <WifiOff className="size-3 text-status-warning" aria-hidden="true" />
              <span>{isEn ? 'Offline' : 'Ngoại tuyến'}</span>
            </>
          )}
        </span>
      </div>

      {/* Real storage & cache metrics */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-border bg-elevated px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-text-muted">
            {isEn ? 'Storage used' : 'Dung lượng lưu'}
          </p>
          <p className="mt-0.5 font-mono text-xs font-semibold text-foreground tm-tabular">
            {stats ? formatBytes(stats.estimatedBytes, isEn) : '—'}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-elevated px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-text-muted">
            {isEn ? 'Cached items' : 'Mục đã cache'}
          </p>
          <p className="mt-0.5 font-mono text-xs font-semibold text-foreground tm-tabular">
            {stats
              ? isEn
                ? `${stats.entryCount} items`
                : `${stats.entryCount} mục`
              : '—'}
          </p>
        </div>
      </div>

      <p className="text-[11px] text-text-muted">
        Service Worker:{' '}
        <span className="font-medium text-text-secondary">{swLabel}</span>
      </p>

      <PWAInstallButton showAlwaysInSettings className="w-full" />

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busyAction !== null}
          onClick={() => void handleRefresh()}
          className="h-8 gap-1.5 text-xs"
        >
          {busyAction === 'refresh' ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="size-3.5" aria-hidden="true" />
          )}
          <span>{isEn ? 'Check updates' : 'Làm mới'}</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busyAction !== null || (!hasCaches && stats !== null)}
          onClick={() => void handleClearCache()}
          className="h-8 gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          {busyAction === 'clear' ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Trash2 className="size-3.5" aria-hidden="true" />
          )}
          <span>{dict.customizer.clearPwaCache}</span>
        </Button>
      </div>
    </div>
  );
}
