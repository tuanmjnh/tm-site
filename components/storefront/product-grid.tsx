'use client';

import type { PublicProductCardDTO } from '@/lib/api/schemas';
import {
  useCatalogViewMode,
  type CatalogViewMode,
} from '@/components/storefront/catalog-view-context';
import { ProductCard } from '@/components/storefront/product-card';
import {
  ScrollDirectional,
  StaggerGrid,
  StaggerItem,
  type ScrollMotionDirection,
} from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

export function ProductGrid({
  products,
  compact = false,
  columns = 3,
  layout,
  directionalScroll = false,
  className,
}: {
  products: PublicProductCardDTO[];
  compact?: boolean;
  columns?: 2 | 3;
  layout?: CatalogViewMode;
  directionalScroll?: boolean;
  className?: string;
}) {
  const { viewMode } = useCatalogViewMode();
  const activeLayout: CatalogViewMode = layout ?? viewMode;

  if (activeLayout === 'list') {
    return (
      <StaggerGrid className={cn('flex flex-col gap-4', className)}>
        {products.map((product) => (
          <StaggerItem key={product.id}>
            <ProductCard product={product} layout="list" />
          </StaggerItem>
        ))}
      </StaggerGrid>
    );
  }

  return (
    <StaggerGrid
      className={cn(
        'grid grid-cols-1 sm:grid-cols-2',
        activeLayout === 'compact'
          ? 'gap-4 md:grid-cols-3 xl:grid-cols-4'
          : columns === 3
            ? 'gap-6 lg:grid-cols-3'
            : 'gap-6',
        className
      )}
    >
      {products.map((product, idx) => {
        const card = (
          <ProductCard
            product={product}
            compact={compact || activeLayout === 'compact'}
            layout={activeLayout}
          />
        );

        if (directionalScroll) {
          const dir: ScrollMotionDirection =
            idx % 3 === 0 ? 'left' : idx % 3 === 1 ? 'up' : 'right';
          return (
            <ScrollDirectional key={product.id} direction={dir} distance={36}>
              {card}
            </ScrollDirectional>
          );
        }

        return <StaggerItem key={product.id}>{card}</StaggerItem>;
      })}
    </StaggerGrid>
  );
}
