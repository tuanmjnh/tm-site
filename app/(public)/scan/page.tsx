import type { Metadata } from 'next';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { loadBootstrap } from '@/server/loaders/storefront';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { PageHeading } from '@/components/site/page-heading';
import { QrScannerClient } from '@/components/qr/qr-scanner-client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();
  const dict = getDictionary(locale);
  try {
    const { data: bootstrap } = await loadBootstrap(locale);
    return buildPageMetadata({
      baseUrl: appUrl,
      brandName: bootstrap.brand.name,
      title: dict.qr.title,
      description: dict.qr.subtitle,
      canonicalPath: '/scan',
    });
  } catch {
    return { title: dict.qr.title };
  }
}

export default async function ScanQrPage() {
  const locale = await getServerLocale();
  const dict = getDictionary(locale);

  return (
    <SiteContainer className="py-8 sm:py-12 space-y-8">
      <div>
        <Breadcrumbs
          items={[
            { label: dict.common.home, href: '/' },
            { label: dict.common.scanQr, href: '/scan' },
          ]}
        />
        <PageHeading
          eyebrow="QR & SKU"
          title={dict.qr.title}
          description={dict.qr.subtitle}
        />
      </div>

      <QrScannerClient />
    </SiteContainer>
  );
}
