'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

export const ARCHITECTURAL_EASE: [number, number, number, number] = [
  0.22, 1, 0.36, 1,
];

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.75,
};

export const SPRING_GENTLE = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 26,
  mass: 0.9,
};

/**
 * Smooth, GPU-accelerated route entrance wrapper inside SiteShell.
 * Uses `initial={false}` on mount so SSR content is NEVER trapped at opacity 0/0.001,
 * while still subtly settling vertical position on client route transitions.
 */
export function PageTransition({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <motion.div
      key={pathname}
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: ARCHITECTURAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Subtle section reveal wrapper. Never hides SSR or below-the-fold content
 * behind opacity 0/0.001 (prevents blank screens in iframes, slow hydration,
 * and Motion v15 initial opacity mounting quirks).
 */
export function Reveal({
  children,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}

/**
 * Container + child pair for product, category, and article grids.
 * Keeps cards immediately visible at opacity 1 on SSR and client navigation.
 */
export function StaggerGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}) {
  return <div className={className}>{children}</div>;
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn('h-full', className)}>{children}</div>;
}
