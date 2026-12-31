import * as React from 'react';
import Link from 'next/link';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}) {
  return (
    <div className="tm-bento-surface flex flex-col items-center justify-center rounded-xl px-6 py-14 text-center">
      <div className="mb-4 flex size-11 items-center justify-center rounded-lg bg-subtle text-text-muted">
        <Inbox className="size-5" aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-text-secondary">
        {description}
      </p>
      {actionLabel && actionHref && (
        <Button asChild variant="outline" className="mt-6">
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      )}
      {actionLabel && onAction && !actionHref && (
        <Button variant="outline" onClick={onAction} className="mt-6">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data right now',
  description = 'The connection to TM-Admin is temporarily interrupted. Please try again in a few minutes.',
  retryLabel = 'Try again',
  homeLabel = 'Back to home',
  onRetry,
  homeHref = '/',
}: {
  title?: string;
  description?: string;
  retryLabel?: string;
  homeLabel?: string;
  onRetry?: () => void;
  homeHref?: string;
}) {
  return (
    <div
      role="alert"
      className="tm-bento-surface flex flex-col items-center justify-center rounded-xl px-6 py-14 text-center"
    >
      <div className="mb-4 flex size-11 items-center justify-center rounded-lg bg-[var(--status-danger-surface)] text-status-danger">
        <AlertCircle className="size-5" aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-text-secondary">
        {description}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {onRetry && (
          <Button variant="default" onClick={onRetry}>
            <RefreshCw className="size-4" aria-hidden="true" />
            {retryLabel}
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href={homeHref}>{homeLabel}</Link>
        </Button>
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="tm-bento-surface overflow-hidden rounded-xl p-4">
          <Skeleton className="aspect-[4/3] w-full rounded-lg" />
          <div className="mt-4 space-y-2.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
      ))}
    </div>
  );
}
