import type { Metadata } from 'next';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { PageHeading } from '@/components/site/page-heading';
import { AccountDashboardClient } from '@/components/account/account-dashboard-client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const isEn = locale === 'en';
  return {
    title: isEn ? 'Customer Account' : 'Tài khoản khách hàng',
    description: isEn
      ? 'Sign in with Google to manage shipping addresses, order history, and saved products.'
      : 'Đăng nhập Google, quản lý địa chỉ giao hàng, đơn hàng và danh sách sản phẩm yêu thích tại TM-Site.',
    robots: { index: false, follow: false },
  };
}

export default async function AccountPage() {
  const locale = await getServerLocale();
  const dict = getDictionary(locale);

  return (
    <SiteContainer className="py-8 sm:py-12 space-y-8">
      <div>
        <Breadcrumbs
          items={[
            { label: dict.common.home, href: '/' },
            { label: dict.common.account, href: '/account' },
          ]}
        />
        <PageHeading
          title={dict.account.title}
          description={dict.account.subtitle}
        />
      </div>

      <AccountDashboardClient />
    </SiteContainer>
  );
}
