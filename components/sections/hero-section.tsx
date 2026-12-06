'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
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
  return (
    <section className="border-b border-border py-12 sm:py-16 lg:py-20">
      <SiteContainer className="space-y-10">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Primary typographic column with staggered architectural reveal */}
          <div className="flex flex-col justify-between gap-8 lg:col-span-7">
            <div className="space-y-5">
              {hero.eyebrow && (
                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, ease: ARCHITECTURAL_EASE }}
                  className="text-xs font-medium tracking-wide text-text-muted"
                >
                  {hero.eyebrow}
                </motion.p>
              )}

              <motion.h1
                initial={{ opacity: 0, y: 18 }}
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
                initial={{ opacity: 0, y: 16 }}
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
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.45,
                  delay: 0.22,
                  ease: ARCHITECTURAL_EASE,
                }}
                className="flex flex-wrap items-center gap-3 pt-2"
              >
                <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
                  <Button asChild size="lg">
                    <Link href={hero.primaryAction.href}>
                      <span>{hero.primaryAction.label}</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </motion.div>
                {hero.secondaryAction && (
                  <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
                    <Button asChild variant="outline" size="lg">
                      <Link href={hero.secondaryAction.href}>
                        {hero.secondaryAction.label}
                      </Link>
                    </Button>
                  </motion.div>
                )}
              </motion.div>
            </div>
          </div>

          {/* Focal visual Bento frame with gentle architectural scale-in */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{
              duration: 0.56,
              delay: 0.12,
              ease: ARCHITECTURAL_EASE,
            }}
            className="lg:col-span-5"
          >
            <div className="tm-bento-surface flex h-full flex-col justify-between p-4">
              <ResponsiveImage
                media={hero.visual}
                aspectClass="aspect-[4/3] lg:h-full lg:min-h-[300px]"
                priority
                sizes="(max-width: 1024px) 100vw, 42vw"
                caption="LUMEN · MONOLITH · ATELIER"
              />
            </div>
          </motion.div>
        </div>

        {/* Full-width technical highlights strip below hero split */}
        {hero.highlights.length > 0 && (
          <motion.dl
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.45,
              delay: 0.28,
              ease: ARCHITECTURAL_EASE,
            }}
            className="grid grid-cols-1 gap-4 border-t border-border pt-6 sm:grid-cols-3"
          >
            {hero.highlights.map((item) => (
              <div key={item.label} className="space-y-1">
                <dt className="text-xs text-text-muted">{item.label}</dt>
                <dd className="font-mono text-base font-semibold text-foreground tm-tabular">
                  {item.value}
                </dd>
              </div>
            ))}
          </motion.dl>
        )}
      </SiteContainer>
    </section>
  );
}
