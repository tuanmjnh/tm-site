import Link from 'next/link';
import { ArrowRight, Box } from 'lucide-react';
import type { PublicProductCardDTO } from '@/lib/api/schemas';
import type { AppLocale } from '@/lib/i18n/dictionaries';
import { SectionContainer } from '@/components/site/site-container';
import { SectionHeading } from '@/components/site/page-heading';
import { ProductGrid } from '@/components/storefront/product-grid';
import { Reveal } from '@/components/motion/motion-primitives';

export function Model3DShowcaseSection({
  products,
  locale = 'vi',
}: {
  products: PublicProductCardDTO[];
  locale?: AppLocale;
}) {
  if (!products.length) return null;
  const isEn = locale === 'en';

  return (
    <SectionContainer
      id="models-3d"
      className="overflow-x-clip border-b border-border bg-subtle/25"
    >
      <Reveal>
        <SectionHeading
          eyebrow={isEn ? 'Interactive 3D view' : 'Trải nghiệm 3D trực quan'}
          title={
            isEn ? 'Explore products in 3D' : 'Sản phẩm hỗ trợ xem mô hình 3D'
          }
          description={
            isEn
              ? 'Open any item below to rotate, zoom, and inspect proportions before ordering.'
              : 'Mở trang chi tiết để xoay, phóng to và quan sát tỷ lệ sản phẩm trực tiếp trên trình duyệt.'
          }
          actions={
            <Link
              href="/products"
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-foreground transition-colors hover:text-primary"
            >
              <Box className="size-4 text-primary" aria-hidden="true" />
              <span>{isEn ? 'View catalog' : 'Khám phá thêm'}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          }
        />
      </Reveal>

      <ProductGrid products={products.slice(0, 3)} columns={3} directionalScroll />
    </SectionContainer>
  );
}
