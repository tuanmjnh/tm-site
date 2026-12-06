'use client';

import { CheckCircle2, Clock, Info, XCircle } from 'lucide-react';
import type { AvailabilityStatus } from '@/lib/api/schemas';
import { getAvailabilityMeta } from '@/lib/i18n/formatters';
import { useLocale } from '@/components/i18n/locale-provider';
import { cn } from '@/lib/utils';

export function AvailabilityBadge({
  status,
  locale,
  className,
}: {
  status?: AvailabilityStatus;
  locale?: 'vi' | 'en';
  className?: string;
}) {
  const { locale: activeLocale } = useLocale();
  const meta = getAvailabilityMeta(status, locale ?? activeLocale);
  if (!meta) return null;

  const toneClass =
    meta.tone === 'success'
      ? 'text-status-success'
      : meta.tone === 'warning'
        ? 'text-status-warning'
        : meta.tone === 'danger'
          ? 'text-status-danger'
          : meta.tone === 'info'
            ? 'text-status-info'
            : 'text-text-secondary';

  const Icon =
    meta.tone === 'success'
      ? CheckCircle2
      : meta.tone === 'danger'
        ? XCircle
        : meta.tone === 'warning' || meta.tone === 'info'
          ? Clock
          : Info;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap',
        toneClass,
        className
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
