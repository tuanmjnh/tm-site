import type { Metadata } from 'next';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { PageHeading } from '@/components/site/page-heading';
import { OrderLookupClient } from '@/components/commerce/order-lookup-client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const isEn = locale === 'en';
  return {
    title: isEn ? 'Guest Order Lookup' : 'Tra cứu đơn hàng',
    description: isEn
      ? 'Check your order status using your order code and checkout phone number.'
      : 'Tra cứu trạng thái đơn hàng bằng mã đơn hàng và số điện thoại đặt hàng tại TM-Site.',
    robots: { index: false, follow: false },
  };
}

export default async function OrderLookupPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const [locale, sp] = await Promise.all([getServerLocale(), searchParams]);
  const dict = getDictionary(locale);
  const rawCode = typeof sp.code === 'string' ? sp.code.trim().toUpperCase() : '';
  const initialCode = /^[A-Z0-9-]{4,32}$/.test(rawCode) ? rawCode : '';

  return (
    <SiteContainer className="py-8 sm:py-12 space-y-8">
      <div>
        <Breadcrumbs
          items={[
            { label: dict.common.home, href: '/' },
            { label: dict.orderLookup.title, href: '/orders/lookup' },
          ]}
        />
        <PageHeading
          eyebrow="TM-Admin"
          title={dict.orderLookup.title}
          description={dict.orderLookup.subtitle}
        />
      </div>

      <OrderLookupClient initialCode={initialCode} />
    </SiteContainer>
  );
}
