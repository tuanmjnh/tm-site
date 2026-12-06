import type { Metadata } from 'next';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { PageHeading } from '@/components/site/page-heading';
import { CartPageClient } from '@/components/commerce/cart-page-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Giỏ hàng — Shopping Cart',
  description: 'Quản lý giỏ hàng, mã ưu đãi và tiến hành thanh toán tại TM Studio.',
  robots: { index: false, follow: false },
};

export default async function CartPage() {
  const locale = await getServerLocale();
  const dict = getDictionary(locale);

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
          description={dict.common.freeShippingLabel}
        />
      </div>

      <CartPageClient />
    </SiteContainer>
  );
}
