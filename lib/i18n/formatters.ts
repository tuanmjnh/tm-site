import {
  formatCurrencyAmount,
  formatDate as formatCoreDate,
  removeVietnameseAccents,
  type CurrencyDisplayOptions,
} from '@tuanmjnh/tm-core';
import type { PublicCurrencyConfig } from '@tuanmjnh/tm-admin-contracts/public/v1';
import type { AvailabilityStatus, PublicPriceDTO } from '@/lib/api/schemas';

export function buildCurrencyDisplayOptions(
  currencyConfig?: PublicCurrencyConfig,
  currencyCode?: string
): CurrencyDisplayOptions {
  if (!currencyConfig) {
    return {
      symbol: currencyCode === 'USD' ? '$' : '₫',
      currencyCode: currencyCode ?? 'VND',
      decimalPlaces: currencyCode === 'USD' ? 2 : 0,
      position: currencyCode === 'USD' ? 'prefix' : 'suffix',
      space: currencyCode !== 'USD',
      numberFormat: currencyCode === 'USD' ? 'en-US' : 'vi-VN',
    };
  }

  const matched = currencyConfig.currencies.find(
    (c) => c.code === (currencyCode ?? currencyConfig.baseCurrency)
  );

  return {
    symbol: matched?.symbol ?? currencyConfig.baseCurrency,
    currencyCode: matched?.code ?? currencyConfig.baseCurrency,
    decimalPlaces: matched?.decimalPlaces ?? currencyConfig.decimalPlaces,
    position: currencyConfig.currencyPosition,
    space: currencyConfig.currencySpace,
    numberFormat:
      (matched?.code ?? currencyConfig.baseCurrency) === 'VND'
        ? 'vi-VN'
        : 'en-US',
  };
}

/**
 * Formats a public numeric amount using `@tuanmjnh/tm-core#formatCurrencyAmount`.
 * Respects R-06: never performs implicit minor-unit scaling or FX conversion.
 */
export function formatCurrency(
  amount: number,
  currency = 'VND',
  locale: 'vi' | 'en' = 'vi',
  currencyConfig?: PublicCurrencyConfig
): string {
  const opts = buildCurrencyDisplayOptions(currencyConfig, currency);
  return formatCurrencyAmount(amount, {
    ...opts,
    numberFormat:
      opts.numberFormat ?? (locale === 'vi' ? 'vi-VN' : 'en-US'),
  });
}

export function formatPrice(
  amount: number,
  currency = 'VND',
  locale: 'vi' | 'en' = 'vi'
): string {
  return formatCurrency(amount, currency, locale);
}

export function formatPublicPrice(
  price: PublicPriceDTO | undefined,
  locale: 'vi' | 'en' = 'vi',
  currencyConfig?: PublicCurrencyConfig
): { current: string | null; compareAt: string | null } {
  if (!price || price.amount <= 0) {
    return { current: null, compareAt: null };
  }
  return {
    current: formatCurrency(price.amount, price.currency, locale, currencyConfig),
    compareAt:
      price.compareAtAmount && price.compareAtAmount > price.amount
        ? formatCurrency(
            price.compareAtAmount,
            price.currency,
            locale,
            currencyConfig
          )
        : null,
  };
}

export function formatDate(
  isoDate: string | undefined,
  locale: 'vi' | 'en' = 'vi'
): string {
  if (!isoDate) return '';
  return formatCoreDate(isoDate, locale === 'vi' ? 'vi-VN' : 'en-US');
}

export function getAvailabilityMeta(
  status: AvailabilityStatus | undefined,
  locale: 'vi' | 'en' = 'vi'
): {
  label: string;
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
} | null {
  if (!status) return null;

  const map: Record<
    AvailabilityStatus,
    {
      vi: string;
      en: string;
      tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
    }
  > = {
    in_stock: { vi: 'Còn hàng', en: 'In stock', tone: 'success' },
    low_stock: { vi: 'Sắp hết hàng', en: 'Low stock', tone: 'warning' },
    out_of_stock: { vi: 'Tạm hết hàng', en: 'Out of stock', tone: 'danger' },
    preorder: { vi: 'Đặt trước', en: 'Pre-order', tone: 'info' },
    contact_for_price: {
      vi: 'Liên hệ báo giá',
      en: 'Contact for quote',
      tone: 'neutral',
    },
  };

  const entry = map[status];
  return { label: entry[locale], tone: entry.tone };
}

export function normalizeVietnameseText(input: string): string {
  return removeVietnameseAccents(input).toLowerCase().trim();
}
