export interface SavedWishlistEntry {
  productId: string;
  slug: string;
  name: string;
  price: number;
  thumbnailUrl: string;
  categoryName: string;
}

/**
 * Formats saved wishlist items into a clean, shareable plain-text list
 * suitable for sending via Zalo, email, or messaging apps.
 */
export function buildWishlistShareText(
  items: readonly SavedWishlistEntry[],
  options: {
    origin?: string;
    locale?: 'vi' | 'en';
  } = {}
): string {
  const isEn = options.locale === 'en';
  const origin = (options.origin ?? '').replace(/\/+$/, '');

  if (items.length === 0) {
    return '';
  }

  const lines: string[] = [
    isEn
      ? `Saved Products (${items.length})`
      : `Danh sách sản phẩm quan tâm (${items.length})`,
    '',
  ];

  items.forEach((item, index) => {
    const priceLabel =
      item.price > 0
        ? `${item.price.toLocaleString(isEn ? 'en-US' : 'vi-VN')} ₫`
        : isEn
          ? 'Contact for quote'
          : 'Liên hệ báo giá';
    const path = `/products/${item.slug}`;
    const fullUrl = origin ? `${origin}${path}` : path;
    lines.push(`${index + 1}. ${item.name} — ${priceLabel}`);
    lines.push(`   ${fullUrl}`);
  });

  return lines.join('\n');
}

/**
 * Builds a pre-filled `/contact` inquiry URL listing up to 5 saved product names.
 */
export function buildWishlistInquiryHref(
  items: readonly SavedWishlistEntry[],
  locale: 'vi' | 'en' = 'vi'
): string {
  if (items.length === 0) return '/contact';
  const topNames = items
    .slice(0, 5)
    .map((item) => item.name.trim())
    .filter(Boolean);
  const extraCount = Math.max(0, items.length - topNames.length);
  const summary =
    extraCount > 0
      ? locale === 'en'
        ? `${topNames.join(', ')} (+${extraCount} more)`
        : `${topNames.join(', ')} (+${extraCount} sản phẩm khác)`
      : topNames.join(', ');

  return `/contact?product=${encodeURIComponent(summary)}`;
}
