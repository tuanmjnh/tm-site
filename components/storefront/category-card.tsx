'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import type { PublicCategoryDTO } from '@/lib/api/schemas';
import { ResponsiveImage } from '@/components/site/responsive-image';
import { useLocale } from '@/components/i18n/locale-provider';
import { SPRING_SNAPPY } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

export function CategoryCard({
  category,
  featured = false,
  className,
}: {
  category: PublicCategoryDTO;
  featured?: boolean;
  className?: string;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={SPRING_SNAPPY}
      className="h-full"
    >
      <Link
        href={`/categories/${category.slug}`}
        className={cn(
          'group tm-bento-surface flex h-full flex-col justify-between overflow-hidden p-5 transition-colors duration-150 hover:border-[var(--border-strong)]',
          className
        )}
      >
        <div className="space-y-4">
          <ResponsiveImage
            media={
              category.image ?? {
                alt: category.name,
                placeholderKind: 'workspace',
                accentTone: 'slate',
              }
            }
            aspectClass={featured ? 'aspect-[16/9]' : 'aspect-[16/10]'}
            caption={category.slug}
            className="group-hover:[&_img]:scale-[1.03]"
          />

          <div className="space-y-1.5">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-semibold tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-lg">
                {category.name}
              </h3>
              <ArrowUpRight
                className="mt-0.5 size-4 shrink-0 text-text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                aria-hidden="true"
              />
            </div>

            {category.description && (
              <p className="text-sm leading-relaxed text-text-secondary line-clamp-2">
                {category.description}
              </p>
            )}
          </div>
        </div>

        {typeof category.productCount === 'number' && (
          <p className="mt-4 border-t border-border pt-3 text-xs text-text-muted tm-tabular">
            {isEn
              ? `${category.productCount} products available`
              : `${category.productCount} sản phẩm công khai`}
          </p>
        )}
      </Link>
    </motion.div>
  );
}
