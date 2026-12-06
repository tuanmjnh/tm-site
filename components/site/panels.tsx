import * as React from 'react';
import { cn } from '@/lib/utils';

export function GlassPanel({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'tm-glass rounded-xl border border-border p-4 sm:p-5',
        className
      )}
    >
      {children}
    </div>
  );
}

export function BentoPanel({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'tm-bento-surface rounded-xl p-5 sm:p-6 transition-colors duration-150',
        className
      )}
    >
      {children}
    </div>
  );
}
