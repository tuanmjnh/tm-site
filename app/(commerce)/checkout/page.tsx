import type { Metadata } from 'next';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { PageHeading } from '@/components/site/page-heading';
import { CheckoutPageClient } from '@/components/commerce/checkout-page-client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const isEn = locale === 'en';
  return {
    title: isEn ? 'Checkout' : 'Thanh toán',
    description: isEn
      ? 'Complete your order with standard delivery and secure checkout.'
      : 'Hoàn tất đơn hàng với giao hàng tiêu chuẩn và thanh toán an toàn tại TM-Site.',
    robots: { index: false, follow: false },
  };
}

export default async function CheckoutPage() {
  const locale = await getServerLocale();
  const dict = getDictionary(locale);

  return (
    <SiteContainer className="py-8 sm:py-12 space-y-8">
      <div>
        <Breadcrumbs
          items={[
            { label: dict.common.home, href: '/' },
            { label: dict.common.cart, href: '/cart' },
            { label: dict.common.checkout, href: '/checkout' },
          ]}
        />
        <PageHeading
          title={dict.checkout.title}
          description={dict.checkout.subtitle}
        />
      </div>

      <CheckoutPageClient />
    </SiteContainer>
  );
}
