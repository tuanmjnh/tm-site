'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { ArrowUp } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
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

const SCROLL_SPRING_CONFIG = {
  stiffness: 140,
  damping: 24,
  mass: 0.35,
  restDelta: 0.01,
};

export type ScrollMotionDirection = 'left' | 'right' | 'up' | 'down';

/**
 * Smooth floating back-to-top button on the bottom-left (avoids colliding with the
 * bottom-right consultation trigger and mobile bottom nav bar).
 */
export function BackToTopButton({ locale = 'vi' }: { locale?: 'vi' | 'en' }) {
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 480);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          key="back-to-top"
          type="button"
          onClick={scrollToTop}
          aria-label={locale === 'en' ? 'Back to top' : 'Lên đầu trang'}
          title={locale === 'en' ? 'Back to top' : 'Lên đầu trang'}
          initial={{ opacity: 0, y: 12, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.92 }}
          whileTap={{ scale: 0.92 }}
          transition={SPRING_SNAPPY}
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] left-4 z-40 inline-flex size-10 items-center justify-center rounded-full border border-border bg-[var(--overlay-floating)] text-foreground shadow-lg backdrop-blur-md transition-colors hover:border-primary/50 hover:text-primary cursor-pointer md:bottom-6 md:left-6 print:hidden"
        >
          <ArrowUp className="size-4" aria-hidden="true" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/**
 * Smooth, GPU-accelerated route entrance wrapper inside SiteShell.
 * Keeps SSR content immediately readable (high initial opacity) while
 * settling smoothly on client navigation.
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
      initial={{ opacity: 0.94, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: ARCHITECTURAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Scroll-linked directional glide wrapper (left / right / up / down).
 * Directly tracks scroll position on the GPU via transform only, settling cleanly
 * at (0, 0) while centered in the viewport. Never hides content at opacity 0.
 */
export function ScrollDirectional({
  children,
  direction = 'up',
  distance = 40,
  className,
}: {
  children: React.ReactNode;
  direction?: ScrollMotionDirection;
  distance?: number;
  className?: string;
}) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  const isHorizontal = direction === 'left' || direction === 'right';
  // left: enters from -distance; right: from +distance; up: from +distance (below); down: from -distance (above)
  const startOffset =
    direction === 'left' || direction === 'down' ? -distance : distance;
  const endOffset = -startOffset * 0.28;

  const rawCoord = useTransform(
    scrollYProgress,
    [0, 0.34, 0.72, 1],
    [startOffset, 0, 0, endOffset]
  );
  const smoothCoord = useSpring(rawCoord, SCROLL_SPRING_CONFIG);

  const style = isHorizontal ? { x: smoothCoord } : { y: smoothCoord };

  return (
    <div ref={ref} className={cn('h-full', className)}>
      <motion.div style={style} className="h-full will-change-transform">
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Subtle section reveal wrapper triggered on scroll-into-view.
 * Keeps content immediately visible at opacity 1 on SSR (no opacity-0 traps).
 */
export function Reveal({
  children,
  delay = 0,
  y = 20,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ y }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.45, delay, ease: ARCHITECTURAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Container + child pair for product, category, and article grids.
 * Keeps cards immediately visible on SSR while animating layout reflows,
 * filter swaps, and infinite-scroll arrivals smoothly on the GPU.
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
  return (
    <motion.div
      layout="position"
      initial={{ y: 14, scale: 0.985 }}
      animate={{ y: 0, scale: 1 }}
      transition={{ duration: 0.28, ease: ARCHITECTURAL_EASE }}
      className={cn('h-full', className)}
    >
      {children}
    </motion.div>
  );
}
