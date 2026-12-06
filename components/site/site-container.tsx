import * as React from 'react';
import { cn } from '@/lib/utils';

export function SiteContainer({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8', className)}>
      {children}
    </div>
  );
}

export function SectionContainer({
  className,
  children,
  id,
}: {
  className?: string;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className={cn('py-12 sm:py-16 lg:py-20', className)}>
      <SiteContainer>{children}</SiteContainer>
    </section>
  );
}
