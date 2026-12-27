'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import type { PublicHomeResponseDTO } from '@/lib/api/schemas';
import { Button } from '@/components/ui/button';
import { SiteContainer } from '@/components/site/site-container';
import { ResponsiveImage } from '@/components/site/responsive-image';
import { ARCHITECTURAL_EASE } from '@/components/motion/motion-primitives';

export function HeroSection({
  hero,
}: {
  hero: PublicHomeResponseDTO['hero'];
}) {
  const sectionRef = React.useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const textY = useSpring(useTransform(scrollYProgress, [0, 1], [0, -32]), {
    stiffness: 160,
    damping: 26,
    mass: 0.35,
  });
  const textX = useSpring(useTransform(scrollYProgress, [0, 1], [0, -24]), {
    stiffness: 160,
    damping: 26,
    mass: 0.35,
  });
  const mediaY = useSpring(useTransform(scrollYProgress, [0, 1], [0, 42]), {
    stiffness: 160,
    damping: 26,
    mass: 0.35,
  });
  const mediaX = useSpring(useTransform(scrollYProgress, [0, 1], [0, 24]), {
    stiffness: 160,
    damping: 26,
    mass: 0.35,
  });

  return (
    <section
      ref={sectionRef}
      className="overflow-x-clip border-b border-border py-12 sm:py-16 lg:py-20"
    >
      <SiteContainer>
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Primary typographic column with subtle left+up scroll parallax */}
          <motion.div
            style={{ x: textX, y: textY }}
            className="flex flex-col justify-between gap-8 will-change-transform lg:col-span-7"
          >
            <div className="space-y-5">
              {hero.eyebrow && (
                <motion.p
                  initial={false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, ease: ARCHITECTURAL_EASE }}
                  className="text-xs font-medium tracking-wide text-text-muted"
                >
                  {hero.eyebrow}
                </motion.p>
              )}

              <motion.h1
                initial={false}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.48,
                  delay: 0.06,
                  ease: ARCHITECTURAL_EASE,
                }}
                className="text-3xl font-semibold leading-[1.12] tracking-tight text-foreground sm:text-4xl lg:text-[2.85rem]"
              >
                {hero.headline}
              </motion.h1>

              <motion.p
                initial={false}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.48,
                  delay: 0.14,
                  ease: ARCHITECTURAL_EASE,
                }}
                className="max-w-xl text-base leading-relaxed text-text-secondary sm:text-lg"
              >
                {hero.subheadline}
              </motion.p>

              <motion.div
                initial={false}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.45,
                  delay: 0.22,
                  ease: ARCHITECTURAL_EASE,
                }}
                className="flex flex-wrap items-center gap-3 pt-2"
              >
                <motion.div whileTap={{ scale: 0.98 }}>
                  <Button asChild size="lg">
                    <Link href={hero.primaryAction.href}>
                      <span>{hero.primaryAction.label}</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </motion.div>
                {hero.secondaryAction && (
                  <motion.div whileTap={{ scale: 0.98 }}>
                    <Button asChild variant="outline" size="lg">
                      <Link href={hero.secondaryAction.href}>
                        {hero.secondaryAction.label}
                      </Link>
                    </Button>
                  </motion.div>
                )}
              </motion.div>
            </div>
          </motion.div>

          {/* Focal visual Bento frame with opposite right+down scroll parallax */}
          <motion.div
            style={{ x: mediaX, y: mediaY }}
            initial={false}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              duration: 0.56,
              delay: 0.12,
              ease: ARCHITECTURAL_EASE,
            }}
            className="will-change-transform lg:col-span-5"
          >
            <div className="tm-bento-surface flex h-full flex-col justify-between p-4">
              <ResponsiveImage
                media={hero.visual}
                preset="hero"
                aspectClass="aspect-[4/3] lg:h-full lg:min-h-[300px]"
                priority
                sizes="(max-width: 1024px) 100vw, 42vw"
              />
            </div>
          </motion.div>
        </div>
      </SiteContainer>
    </section>
  );
}
