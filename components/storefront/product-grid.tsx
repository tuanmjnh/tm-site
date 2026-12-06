'use client';

import type { PublicProductCardDTO } from '@/lib/api/schemas';
import { ProductCard } from '@/components/storefront/product-card';
import {
  StaggerGrid,
  StaggerItem,
} from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

export function ProductGrid({
  products,
  compact = false,
  columns = 3,
  className,
}: {
  products: PublicProductCardDTO[];
  compact?: boolean;
  columns?: 2 | 3;
  className?: string;
}) {
  return (
    <StaggerGrid
      className={cn(
        'grid grid-cols-1 gap-6 sm:grid-cols-2',
        columns === 3 && 'lg:grid-cols-3',
        className
      )}
    >
      {products.map((product) => (
        <StaggerItem key={product.id}>
          <ProductCard product={product} compact={compact} />
        </StaggerItem>
      ))}
    </StaggerGrid>
  );
}
