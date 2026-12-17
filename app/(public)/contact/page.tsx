import type { Metadata } from 'next';
import { Clock, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { buildExternalGoogleMapsUrl } from '@/lib/maps/validate-embed-url';
import { buildLocalBusinessJsonLd, buildPageMetadata } from '@/lib/seo/metadata';
import { loadBootstrap } from '@/server/loaders/storefront';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { JsonLd } from '@/components/site/json-ld';
import { PageHeading } from '@/components/site/page-heading';
import { ContactForm } from '@/components/sections/contact-form';
import { CompanyLocations } from '@/components/site/company-locations';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();
  try {
    const { data: bootstrap } = await loadBootstrap(locale);
    return buildPageMetadata({
      baseUrl: appUrl,
      brandName: bootstrap.brand.name,
      title: locale === 'en' ? 'Contact & Consultation' : 'Liên hệ & Tư vấn',
      description:
        locale === 'en'
          ? `Contact the engineering and project consultation team at ${bootstrap.brand.name}.`
          : `Liên hệ đội ngũ kỹ thuật và tư vấn báo giá của ${bootstrap.brand.name}.`,
      canonicalPath: '/contact',
    });
  } catch {
    return { title: locale === 'en' ? 'Contact' : 'Liên hệ' };
  }
}

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string; slug?: string }>;
}) {
  const sp = await searchParams;
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();
  const isEn = locale === 'en';
  const { data: bootstrap } = await loadBootstrap(locale);
  const primaryLocation =
    bootstrap.contact.locations.find((loc) => loc.isDefault) ??
    bootstrap.contact.locations[0];
  const primaryMapsUrl =
    primaryLocation?.externalMapUrl ||
    buildExternalGoogleMapsUrl(bootstrap.contact.address);

  return (
    <SiteContainer className="py-10 sm:py-12 space-y-10">
      <JsonLd data={buildLocalBusinessJsonLd(appUrl, bootstrap)} />
      <div>
        <Breadcrumbs
          items={[
            { label: isEn ? 'Home' : 'Trang chủ', href: '/' },
            { label: isEn ? 'Contact' : 'Liên hệ', href: '/contact' },
          ]}
        />

        <PageHeading
          eyebrow={
            isEn ? 'Customer & Project Support' : 'Hỗ trợ khách hàng & Dự án'
          }
          title={
            isEn
              ? 'Contact our engineering advisors'
              : 'Liên hệ đội ngũ tư vấn'
          }
          description={
            isEn
              ? 'Request project pricing, optical specifications, or architectural workspace configuration advice. We reply within 1 business day.'
              : 'Gửi yêu cầu báo giá, thông số kỹ thuật hoặc tư vấn cấu hình không gian làm việc. Phản hồi trong vòng 1 ngày làm việc.'
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ContactForm initialProduct={sp.product} initialSlug={sp.slug} />
        </div>

        <aside className="space-y-6 lg:col-span-5">
          <div className="tm-bento-surface p-6 space-y-5">
            <h2 className="text-base font-semibold text-foreground">
              {isEn ? 'Direct channels' : 'Kênh liên hệ trực tiếp'}
            </h2>

            <ul className="space-y-4 text-sm">
              <li className="flex items-start gap-3">
                <Mail
                  className="mt-0.5 size-4 shrink-0 text-text-muted"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs text-text-muted">Email</p>
                  <a
                    href={`mailto:${bootstrap.contact.email}`}
                    className="font-medium text-foreground hover:text-primary transition-colors"
                  >
                    {bootstrap.contact.email}
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Phone
                  className="mt-0.5 size-4 shrink-0 text-text-muted"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs text-text-muted">
                    {isEn ? 'Phone' : 'Điện thoại'}
                  </p>
                  <a
                    href={`tel:${bootstrap.contact.phone.replace(/\s+/g, '')}`}
                    className="font-mono font-medium text-foreground hover:text-primary transition-colors"
                  >
                    {bootstrap.contact.phone}
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <MapPin
                  className="mt-0.5 size-4 shrink-0 text-text-muted"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs text-text-muted">
                    {isEn ? 'Showroom & Studio' : 'Văn phòng & Showroom'}
                  </p>
                  <p className="text-text-secondary">
                    {bootstrap.contact.address}
                  </p>
                  <a
                    href={primaryMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <span>
                      {isEn ? 'Open Google Maps' : 'Xem bản đồ Google Maps'}
                    </span>
                    <ExternalLink className="size-3 opacity-75" aria-hidden="true" />
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Clock
                  className="mt-0.5 size-4 shrink-0 text-text-muted"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs text-text-muted">
                    {isEn ? 'Working hours' : 'Giờ tiếp nhận'}
                  </p>
                  <p className="text-text-secondary">{bootstrap.contact.hours}</p>
                </div>
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {bootstrap.contact.locations.length > 0 && (
        <CompanyLocations
          locations={bootstrap.contact.locations}
          className="border-t border-border pt-10"
        />
      )}
    </SiteContainer>
  );
}
