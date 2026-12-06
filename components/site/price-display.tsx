'use client';

import type { PublicPriceDTO } from '@/lib/api/schemas';
import { formatPublicPrice } from '@/lib/i18n/formatters';
import { useLocale } from '@/components/i18n/locale-provider';
import { cn } from '@/lib/utils';

export function PriceDisplay({
  price,
  locale,
  size = 'md',
  className,
}: {
  price?: PublicPriceDTO;
  locale?: 'vi' | 'en';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const { locale: activeLocale, dict } = useLocale();
  const { current, compareAt } = formatPublicPrice(price, locale ?? activeLocale);

  if (!current) {
    return (
      <span className={cn('text-sm font-medium text-text-secondary', className)}>
        {dict.common.contactForPrice}
      </span>
    );
  }

  return (
    <div className={cn('flex flex-wrap items-baseline gap-2 tm-tabular', className)}>
      <span
        className={cn(
          'font-mono font-semibold text-product-price',
          size === 'sm' && 'text-sm',
          size === 'md' && 'text-base',
          size === 'lg' && 'text-2xl tracking-tight'
        )}
      >
        {current}
      </span>
      {compareAt && (
        <span className="font-mono text-xs text-product-old-price line-through">
          {compareAt}
        </span>
      )}
      {price?.discountPercent ? (
        <span className="font-mono text-xs font-medium text-product-promo">
          -{price.discountPercent}%
        </span>
      ) : null}
    </div>
  );
}
