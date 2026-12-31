'use client';

import * as React from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import type { PublicBootstrapDTO } from '@/lib/api/schemas';
import { SiteContainer } from '@/components/site/site-container';
import { useLocale } from '@/components/i18n/locale-provider';

export function AnnouncementBar({
  announcement,
}: {
  announcement?: PublicBootstrapDTO['announcement'];
}) {
  const { locale } = useLocale();
  const [dismissed, setDismissed] = React.useState(false);

  if (!announcement || dismissed) return null;

  return (
    <div className="border-b border-border bg-subtle text-xs text-text-secondary">
      <SiteContainer className="flex min-h-9 items-center justify-between gap-4 py-1.5">
        <p className="truncate">
          <span>{announcement.message}</span>
          {announcement.href && announcement.actionLabel && (
            <>
              <span aria-hidden="true" className="mx-2 text-text-muted">
                ·
              </span>
              <Link
                href={announcement.href}
                className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
              >
                {announcement.actionLabel}
              </Link>
            </>
          )}
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={locale === 'en' ? 'Dismiss announcement' : 'Ẩn thông báo'}
          className="inline-flex size-6 shrink-0 items-center justify-center rounded text-text-muted transition-colors hover:bg-elevated hover:text-foreground cursor-pointer"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </SiteContainer>
    </div>
  );
}
