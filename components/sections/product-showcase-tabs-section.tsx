'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { PublicProductCardDTO } from '@/lib/api/schemas';
import type { AppLocale } from '@/lib/i18n/dictionaries';
import { SectionContainer } from '@/components/site/site-container';
import { SectionHeading } from '@/components/site/page-heading';
import { ProductGrid } from '@/components/storefront/product-grid';
import { Reveal } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

type ShowcaseTab = 'new' | 'sale';

export function ProductShowcaseTabsSection({
  newArrivals,
  saleProducts,
  locale = 'vi',
}: {
  newArrivals: PublicProductCardDTO[];
  saleProducts: PublicProductCardDTO[];
  locale?: AppLocale;
}) {
  const isEn = locale === 'en';
  const hasNew = newArrivals.length > 0;
  const hasSale = saleProducts.length > 0;
  const [activeTab, setActiveTab] = React.useState<ShowcaseTab>(
    hasNew ? 'new' : 'sale'
  );

  if (!hasNew && !hasSale) return null;

  const effectiveTab: ShowcaseTab =
    activeTab === 'sale' && hasSale ? 'sale' : hasNew ? 'new' : 'sale';
  const displayedProducts =
    effectiveTab === 'sale' ? saleProducts : newArrivals;

  const title =
    hasNew && hasSale
      ? effectiveTab === 'sale'
        ? isEn
          ? 'Current offers'
          : 'Sản phẩm đang ưu đãi'
        : isEn
          ? 'Recently updated'
          : 'Sản phẩm mới cập nhật'
      : hasSale
        ? isEn
          ? 'Current offers'
          : 'Sản phẩm đang ưu đãi'
        : isEn
          ? 'Recently updated'
          : 'Sản phẩm mới cập nhật';

  const description =
    effectiveTab === 'sale'
      ? isEn
        ? 'Live discounted items with verified compare-at pricing.'
        : 'Các mẫu đang có mức giá ưu đãi trực tiếp từ hệ thống.'
      : isEn
        ? 'Freshly stocked and updated items across our catalog.'
        : 'Những sản phẩm vừa được bổ sung và cập nhật tồn kho mới nhất.';

  return (
    <SectionContainer
      id="catalog-showcase"
      className="overflow-x-clip border-b border-border"
    >
      <Reveal>
        <SectionHeading
          eyebrow={isEn ? 'Catalog updates' : 'Cập nhật kho hàng'}
          title={title}
          description={description}
          actions={
            <div className="flex flex-wrap items-center gap-4">
              {hasNew && hasSale && (
                <div
                  role="tablist"
                  aria-label={
                    isEn ? 'Switch product group' : 'Chọn nhóm sản phẩm'
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-subtle p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={effectiveTab === 'new'}
                    onClick={() => setActiveTab('new')}
                    className={cn(
                      'cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                      effectiveTab === 'new'
                        ? 'bg-elevated text-foreground shadow-xs'
                        : 'text-text-secondary hover:text-foreground'
                    )}
                  >
                    {isEn ? 'New arrivals' : 'Mới cập nhật'}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={effectiveTab === 'sale'}
                    onClick={() => setActiveTab('sale')}
                    className={cn(
                      'cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                      effectiveTab === 'sale'
                        ? 'bg-elevated text-foreground shadow-xs'
                        : 'text-text-secondary hover:text-foreground'
                    )}
                  >
                    {isEn ? 'On sale' : 'Đang ưu đãi'}
                  </button>
                </div>
              )}

              <Link
                href="/products"
                className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-foreground transition-colors hover:text-primary"
              >
                <span>{isEn ? 'View all' : 'Xem tất cả'}</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          }
        />
      </Reveal>

      <ProductGrid
        key={effectiveTab}
        products={displayedProducts}
        columns={3}
        directionalScroll
      />
    </SectionContainer>
  );
}
