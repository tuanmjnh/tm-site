import type { Metadata } from 'next';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { formatPrice } from '@/lib/i18n/formatters';
import { loadBootstrap } from '@/server/loaders/storefront';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { PageHeading } from '@/components/site/page-heading';
import { CartPageClient } from '@/components/commerce/cart-page-client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const isEn = locale === 'en';
  return {
    title: isEn ? 'Shopping Cart' : 'Giỏ hàng',
    description: isEn
      ? 'Manage items in your cart, apply promo codes, and proceed to checkout.'
      : 'Quản lý giỏ hàng, mã ưu đãi và tiến hành thanh toán.',
    robots: { index: false, follow: false },
  };
}

export default async function CartPage() {
  const locale = await getServerLocale();
  const dict = getDictionary(locale);

  let freeShippingDescription: string | undefined;
  try {
    const { data: bootstrap } = await loadBootstrap(locale);
    const threshold = bootstrap.commerce?.freeShippingThreshold;
    if (typeof threshold === 'number' && threshold > 0) {
      const formattedThreshold = formatPrice(
        threshold,
        bootstrap.currency || 'VND',
        locale
      );
      freeShippingDescription =
        locale === 'en'
          ? `Complimentary shipping on orders from ${formattedThreshold}`
          : `Miễn phí vận chuyển cho đơn từ ${formattedThreshold}`;
    }
  } catch {
    // Keep description omitted when unavailable
  }

  return (
    <SiteContainer className="py-8 sm:py-12 space-y-8">
      <div>
        <Breadcrumbs
          items={[
            { label: dict.common.home, href: '/' },
            { label: dict.common.cart, href: '/cart' },
          ]}
        />
        <PageHeading
          title={dict.cart.title}
          description={freeShippingDescription}
        />
      </div>

      <CartPageClient />
    </SiteContainer>
  );
}
