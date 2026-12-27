'use client';

import Image from 'next/image';
import { Check } from 'lucide-react';
import type { PublicProductDetailDTO } from '@/lib/api/schemas';
import { PriceDisplay } from '@/components/site/price-display';
import { AvailabilityBadge } from '@/components/site/availability-badge';
import { useLocale } from '@/components/i18n/locale-provider';
import { getSizedImageUrl } from '@/lib/media/image-sizing';
import {
  formatAttributeKeyLabel,
  formatOptionValueLabel,
  formatVariantAttributesInline,
} from '@/lib/storefront/display-labels';
import { cn } from '@/lib/utils';

export function ProductVariantMatrix({
  product,
  selectedVariantId,
  onSelectVariantId,
}: {
  product: PublicProductDetailDTO;
  selectedVariantId: string | null;
  onSelectVariantId: (id: string) => void;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';

  if (product.variants.length <= 1) {
    return null;
  }

  return (
    <div id="product-variants-matrix" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-foreground">
            {isEn
              ? `Compare all ${product.variants.length} configurations`
              : `Bảng đối chiếu ${product.variants.length} phiên bản cấu hình`}
          </h3>
          <p className="text-xs text-text-muted">
            {isEn
              ? 'Select any configuration row to preview pricing, SKU, barcode, stock level, and finish photo.'
              : 'Nhấn chọn từng dòng để xem nhanh hình ảnh, mã SKU, Barcode, tồn kho và đơn giá chi tiết.'}
          </p>
        </div>
      </div>

      {/* Mobile card list */}
      <div className="space-y-2.5 md:hidden">
        {product.variants.map((variant) => {
          const isSelected = variant.id === selectedVariantId;
          const thumbUrl = variant.thumbnail?.url || product.thumbnail.url;
          const stockCount = variant.stock;

          return (
            <button
              key={variant.id}
              type="button"
              onClick={() => onSelectVariantId(variant.id)}
              className={cn(
                'w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer space-y-2.5',
                isSelected
                  ? 'border-primary bg-[var(--accent-selected)]'
                  : 'border-border bg-elevated hover:border-primary/45'
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {thumbUrl ? (
                    <span className="relative size-10 shrink-0 overflow-hidden rounded-lg border border-border bg-subtle">
                      <Image
                        src={getSizedImageUrl(thumbUrl, 'thumb') ?? thumbUrl}
                        alt={variant.label}
                        fill
                        sizes="40px"
                        referrerPolicy="no-referrer"
                        className="object-cover"
                      />
                    </span>
                  ) : variant.swatchHex ? (
                    <span
                      aria-hidden="true"
                      className="size-6 shrink-0 rounded-full border border-[var(--border-strong)]"
                      style={{ backgroundColor: variant.swatchHex }}
                    />
                  ) : null}

                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {variant.label}
                    </p>
                    <p className="font-mono text-[11px] text-text-muted tm-tabular">
                      {variant.sku || '—'}
                      {variant.barcode ? ` · ${variant.barcode}` : ''}
                    </p>
                  </div>
                </div>

                <PriceDisplay price={variant.price ?? product.price} size="sm" />
              </div>

              {variant.attributes.length > 0 && (
                <p className="text-xs text-text-secondary">
                  {formatVariantAttributesInline(variant.attributes, locale)}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/70">
                <div className="flex items-center gap-2 text-xs">
                  <AvailabilityBadge
                    status={variant.availability ?? product.availability}
                  />
                  {typeof stockCount === 'number' && (
                    <span className="text-text-muted tm-tabular">
                      · {stockCount} {product.uom || (isEn ? 'units' : 'sp')}
                    </span>
                  )}
                </div>

                <span
                  className={cn(
                    'text-xs font-medium',
                    isSelected ? 'text-primary' : 'text-text-muted'
                  )}
                >
                  {isSelected
                    ? isEn
                      ? 'Selected'
                      : 'Đang chọn'
                    : isEn
                      ? 'Select'
                      : 'Chọn'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Desktop responsive table */}
      <div className="hidden md:block tm-bento-surface overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-subtle/50 text-xs font-medium text-text-muted">
              <th className="px-4 py-3">{isEn ? 'Variant' : 'Phiên bản'}</th>
              <th className="px-4 py-3">SKU / Barcode</th>
              <th className="px-4 py-3">{isEn ? 'Specs' : 'Thuộc tính'}</th>
              <th className="px-4 py-3">{isEn ? 'Stock' : 'Kho'}</th>
              <th className="px-4 py-3 text-right">{isEn ? 'Price' : 'Đơn giá'}</th>
              <th className="px-4 py-3 text-right">
                {isEn ? 'Selection' : 'Trạng thái'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {product.variants.map((variant) => {
              const isSelected = variant.id === selectedVariantId;
              const thumbUrl = variant.thumbnail?.url || product.thumbnail.url;
              const availability =
                variant.availability ?? product.availability;
              const stockCount = variant.stock;

              return (
                <tr
                  key={variant.id}
                  onClick={() => onSelectVariantId(variant.id)}
                  className={cn(
                    'transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-[var(--accent-selected)]'
                      : 'hover:bg-subtle/40'
                  )}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {thumbUrl ? (
                        <span className="relative size-9 shrink-0 overflow-hidden rounded-md border border-border bg-subtle">
                          <Image
                            src={
                              getSizedImageUrl(thumbUrl, 'thumb') ?? thumbUrl
                            }
                            alt={variant.label}
                            fill
                            sizes="36px"
                            referrerPolicy="no-referrer"
                            className="object-cover"
                          />
                        </span>
                      ) : variant.swatchHex ? (
                        <span
                          aria-hidden="true"
                          className="size-4 shrink-0 rounded-full border border-[var(--border-strong)]"
                          style={{ backgroundColor: variant.swatchHex }}
                        />
                      ) : null}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {variant.swatchHex && thumbUrl && (
                            <span
                              aria-hidden="true"
                              className="size-2.5 shrink-0 rounded-full border border-[var(--border-strong)]"
                              style={{ backgroundColor: variant.swatchHex }}
                            />
                          )}
                          <span className="font-semibold text-foreground text-sm">
                            {variant.label}
                          </span>
                        </div>
                        <span className="text-[11px] text-text-muted">
                          {formatAttributeKeyLabel(variant.optionName, locale)}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3 font-mono text-text-secondary tm-tabular">
                    <div>{variant.sku || product.sku || '—'}</div>
                    {variant.barcode && (
                      <div className="text-[11px] text-text-muted">
                        {variant.barcode}
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-3 text-text-secondary">
                    {variant.attributes.length > 0 ? (
                      <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                        {variant.attributes.map((attr, idx) => (
                          <span key={`${attr.k}-${idx}`}>
                            {idx > 0 && (
                              <span className="mr-2 text-text-muted">·</span>
                            )}
                            <span className="text-text-muted">
                              {formatAttributeKeyLabel(attr.k, locale)}:
                            </span>{' '}
                            <span className="font-medium text-foreground">
                              {formatOptionValueLabel(attr.v, locale)}
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span>{variant.label}</span>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    <div className="space-y-0.5">
                      <AvailabilityBadge status={availability} />
                      {typeof stockCount === 'number' && (
                        <p className="text-[11px] text-text-muted tm-tabular">
                          {stockCount} {product.uom || (isEn ? 'units' : 'cái')}
                        </p>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex justify-end">
                      <PriceDisplay
                        price={variant.price ?? product.price}
                        size="sm"
                      />
                    </div>
                  </td>

                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectVariantId(variant.id);
                      }}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-surface text-foreground hover:border-primary/45'
                      )}
                    >
                      {isSelected && (
                        <Check className="size-3" aria-hidden="true" />
                      )}
                      <span>
                        {isSelected
                          ? isEn
                            ? 'Selected'
                            : 'Đang chọn'
                          : isEn
                            ? 'Select'
                            : 'Chọn'}
                      </span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
