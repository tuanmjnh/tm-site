import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { PublicProductCardDTO } from '@/lib/api/schemas';
import type { AppLocale } from '@/lib/i18n/dictionaries';
import { SectionContainer } from '@/components/site/site-container';
import { SectionHeading } from '@/components/site/page-heading';
import { ProductGrid } from '@/components/storefront/product-grid';
import { Reveal } from '@/components/motion/motion-primitives';

export function FeaturedProductsSection({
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
      id="featured-products"
      className="overflow-x-clip border-b border-border"
    >
      <Reveal>
        <SectionHeading
          eyebrow={isEn ? 'Public selection' : 'Tuyển chọn công khai'}
          title={isEn ? 'Featured products' : 'Sản phẩm nổi bật'}
          description={
            isEn
              ? 'Verified pricing, SKU codes, and live availability ready for instant checkout.'
              : 'Thông tin giá, mã SKU và tình trạng sẵn hàng sẵn sàng đặt mua trực tuyến.'
          }
          actions={
            <Link
              href="/products"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground transition-colors hover:text-primary"
            >
              <span>{isEn ? 'Browse full catalog' : 'Xem toàn bộ danh mục'}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          }
        />
      </Reveal>
      <ProductGrid products={products} columns={3} directionalScroll />
    </SectionContainer>
  );
}
