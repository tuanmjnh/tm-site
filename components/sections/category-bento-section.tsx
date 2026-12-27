import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { PublicCategoryDTO } from '@/lib/api/schemas';
import type { AppLocale } from '@/lib/i18n/dictionaries';
import { SectionContainer } from '@/components/site/site-container';
import { SectionHeading } from '@/components/site/page-heading';
import { CategoryCard } from '@/components/storefront/category-card';
import {
  Reveal,
  ScrollDirectional,
} from '@/components/motion/motion-primitives';

export function CategoryBentoSection({
  categories,
  locale = 'vi',
}: {
  categories: PublicCategoryDTO[];
  locale?: AppLocale;
}) {
  if (!categories.length) return null;
  const isEn = locale === 'en';

  return (
    <SectionContainer
      id="categories"
      className="overflow-x-clip border-b border-border"
    >
      <Reveal>
        <SectionHeading
          eyebrow={isEn ? 'Catalog structure' : 'Cấu trúc danh mục'}
          title={isEn ? 'Featured product lines' : 'Nhóm sản phẩm tiêu biểu'}
          description={
            isEn
              ? 'Curated architectural hardware lines synchronized live from TM-Admin public categories.'
              : 'Phân nhóm trực tiếp từ hệ thống danh mục công khai trên TM-Admin.'
          }
          actions={
            <Link
              href="/products"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground transition-colors hover:text-primary"
            >
              <span>{isEn ? 'All products' : 'Tất cả sản phẩm'}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          }
        />
      </Reveal>

      {/* Asymmetric Bento grid: top-left/bottom-left glide from left, top-right/bottom-right from right */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
        {categories.slice(0, 4).map((category, idx) => {
          const spanClass =
            idx === 0
              ? 'md:col-span-7'
              : idx === 1
                ? 'md:col-span-5'
                : idx === 2
                  ? 'md:col-span-5'
                  : 'md:col-span-7';
          const direction = idx % 2 === 0 ? 'left' : 'right';

          return (
            <ScrollDirectional
              key={category.id}
              direction={direction}
              distance={44}
              className={spanClass}
            >
              <CategoryCard
                category={category}
                featured={idx === 0 || idx === 3}
              />
            </ScrollDirectional>
          );
        })}
      </div>
    </SectionContainer>
  );
}
