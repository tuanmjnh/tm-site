import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { getDictionary } from '@/lib/i18n/dictionaries';
import {
  buildOrganizationJsonLd,
  buildPageMetadata,
} from '@/lib/seo/metadata';
import { loadBootstrap } from '@/server/loaders/storefront';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { PageHeading } from '@/components/site/page-heading';
import { ResponsiveImage } from '@/components/site/responsive-image';
import { JsonLd } from '@/components/site/json-ld';
import { Button } from '@/components/ui/button';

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
      title: dict.common.about,
      description: bootstrap.brand.description,
      canonicalPath: '/about',
      ogImage: '/images/editorial-showroom-about.jpg',
    });
  } catch {
    return { title: dict.common.about };
  }
}

export default async function AboutPage() {
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();
  const dict = getDictionary(locale);
  const isEn = locale === 'en';
  const { data: bootstrap } = await loadBootstrap(locale);

  const metrics = isEn
    ? [
        { value: '420+', label: 'Architecture & tech studios equipped (2021–2026)' },
        { value: 'Ra 97+', label: 'Verified optical CRI standard across luminaires' },
        { value: '24 mo', label: 'SKU-tracked official replacement warranty' },
        { value: '98.6%', label: 'On-time nationwide dispatch rate (2025–2026)' },
      ]
    : [
        { value: '420+', label: 'Studio kiến trúc & văn phòng đã lắp đặt (2021–2026)' },
        { value: 'Ra 97+', label: 'Tiêu chuẩn quang phổ hoàn màu toàn bộ đèn bàn' },
        { value: '24 tháng', label: 'Bảo hành chính hãng định danh theo mã SKU & QR' },
        { value: '98,6%', label: 'Tỷ lệ giao hàng đúng hẹn toàn quốc (2025–2026)' },
      ];

  const milestones = isEn
    ? [
        {
          year: '2021',
          title: 'Founding the Optical & CNC Workshop',
          detail:
            'Started in Ho Chi Minh City with our first machined 6063-T5 aluminum task luminaire prototype designed for architectural drafting desks.',
        },
        {
          year: '2023',
          title: 'Workspace Systems & ISO 354 Acoustics',
          detail:
            'Expanded into Monolith monitor risers and recycled PET fluted acoustic wall panels tested to NRC 0.85 absorption performance.',
        },
        {
          year: '2025',
          title: 'District 1 Flagship Showroom',
          detail:
            'Opened our daylight-calibrated material gallery at 42 Nguyen Dinh Chieu for architects and individual creators to experience finishes firsthand.',
        },
        {
          year: '2026',
          title: 'Direct Digital Storefront & QR Traceability',
          detail:
            'Launched TM-Site integrated with TM-Admin public contracts, SKU QR verification, Google account sync, and installable PWA commerce.',
        },
      ]
    : [
        {
          year: '2021',
          title: 'Khởi đầu từ xưởng Quang học & CNC',
          detail:
            'Thành lập tại TP. Hồ Chí Minh với nguyên mẫu đèn bàn nhôm CNC 6063-T5 đầu tiên dành riêng cho bàn vẽ kiến trúc.',
        },
        {
          year: '2023',
          title: 'Mở rộng hệ bàn làm việc & tiêu âm ISO 354',
          detail:
            'Ra mắt dòng kệ màn hình Monolith và tấm tiêu âm sợi PET tái chế đạt chứng nhận hấp thụ âm NRC 0.85.',
        },
        {
          year: '2025',
          title: 'Khai trương Showroom Quận 1',
          detail:
            'Đưa vào vận hành không gian trải nghiệm vật liệu và ánh sáng chuẩn tại 42 Nguyễn Đình Chiểu phục vụ khách cá nhân và dự án.',
        },
        {
          year: '2026',
          title: 'Nền tảng thương mại số & định danh QR',
          detail:
            'Ra mắt TM-Site đồng bộ trực tiếp TM-Admin, tra cứu sản phẩm bằng mã QR, tài khoản Google và ứng dụng web PWA.',
        },
      ];

  return (
    <SiteContainer className="py-8 sm:py-12 space-y-14">
      <JsonLd data={buildOrganizationJsonLd(appUrl, bootstrap)} />

      <div>
        <Breadcrumbs
          items={[
            { label: dict.common.home, href: '/' },
            { label: dict.common.about, href: '/about' },
          ]}
        />

        <PageHeading
          eyebrow={isEn ? 'Company Profile' : 'Hồ sơ doanh nghiệp'}
          title={
            isEn
              ? 'Quiet precision for spaces where thoughtful work happens.'
              : 'Kỹ thuật chính xác cho những không gian làm việc tập trung.'
          }
          description={bootstrap.brand.description}
        />
      </div>

      {/* Showroom editorial photograph + key metrics */}
      <div className="space-y-6">
        <div className="tm-bento-surface p-3 sm:p-4">
          <ResponsiveImage
            media={{
              url: '/images/editorial-showroom-about.jpg',
              alt: isEn
                ? 'TM Studio District 1 Architectural Lighting Showroom'
                : 'Showroom trưng bày thiết bị chiếu sáng & kiến trúc TM Studio Quận 1',
              placeholderKind: 'brand',
              accentTone: 'slate',
            }}
            aspectClass="aspect-[16/9] sm:aspect-[21/9]"
            priority
            sizes="(max-width: 1280px) 100vw, 1216px"
          />
        </div>

        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.value} className="tm-bento-surface p-5 space-y-1.5">
              <dt className="font-mono text-2xl font-semibold tracking-tight text-foreground tm-tabular sm:text-3xl">
                {metric.value}
              </dt>
              <dd className="text-xs leading-relaxed text-text-secondary">
                {metric.label}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Mission & Showroom info split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="tm-bento-surface p-6 sm:p-8 space-y-4 lg:col-span-7">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            {isEn
              ? 'Industrial Design Built to Be Repaired, Not Replaced'
              : 'Thiết kế công nghiệp bền bỉ, dễ bảo trì theo tiêu chuẩn mở'}
          </h2>
          <p className="text-sm leading-relaxed text-text-secondary">
            {isEn
              ? 'TM Studio develops architectural task lighting, CNC-extruded desk organizers, and high-absorption acoustic modules in Ho Chi Minh City. Every fixture is measured in-house for color fidelity (Ra 97+, R9 > 92), flicker-free constant current drive, and mechanical longevity.'
              : 'TM Studio nghiên cứu và hoàn thiện thiết bị chiếu sáng kiến trúc, hệ phụ kiện bàn làm việc nhôm định hình và vật liệu tiêu âm hiệu suất cao ngay tại TP. Hồ Chí Minh. Mỗi sản phẩm xuất xưởng đều qua kiểm chuẩn quang phổ (Ra 97+, R9 > 92), nguồn dòng phẳng không nhấp nháy và độ bền cơ học.'}
          </p>
          <p className="text-sm leading-relaxed text-text-secondary">
            {isEn
              ? 'We pair physical craftsmanship with transparent digital infrastructure: every product carries a unique SKU and scannable QR label linking straight to its official specification sheet, warranty record, and replacement parts catalog.'
              : 'Chúng tôi kết hợp độ hoàn thiện vật lý cùng hạ tầng số minh bạch: mỗi sản phẩm đều gắn mã SKU và mã QR định danh giúp khách hàng tra cứu ngay thông số kỹ thuật, lịch sử bảo hành 24 tháng và linh kiện thay thế.'}
          </p>
        </div>

        <div className="tm-bento-surface p-6 sm:p-8 space-y-4 lg:col-span-5">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            {isEn ? 'Showroom & Headquarters' : 'Showroom & Trụ sở chính'}
          </h2>
          <dl className="divide-y divide-border text-sm">
            <div className="flex items-start gap-3 py-3">
              <MapPin
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div>
                <dt className="text-xs text-text-muted">
                  {isEn ? 'Address' : 'Địa chỉ'}
                </dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {bootstrap.contact.address}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3 py-3">
              <Phone
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div>
                <dt className="text-xs text-text-muted">
                  {isEn ? 'Hotline' : 'Điện thoại'}
                </dt>
                <dd className="mt-0.5 font-mono font-medium text-foreground">
                  {bootstrap.contact.phone}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3 py-3">
              <Mail
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div>
                <dt className="text-xs text-text-muted">Email</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {bootstrap.contact.email}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3 py-3">
              <Clock
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div>
                <dt className="text-xs text-text-muted">
                  {isEn ? 'Showroom Hours' : 'Giờ mở cửa'}
                </dt>
                <dd className="mt-0.5 text-text-secondary">
                  {bootstrap.contact.hours}
                </dd>
              </div>
            </div>
          </dl>
        </div>
      </div>

      {/* Company Timeline */}
      <section className="space-y-6">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">
          {isEn ? 'Milestones (2021 – 2026)' : 'Chặng đường phát triển (2021 – 2026)'}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {milestones.map((m) => (
            <div key={m.year} className="tm-bento-surface p-5 space-y-2">
              <span className="font-mono text-xs font-semibold text-primary">
                {m.year}
              </span>
              <h3 className="text-base font-semibold text-foreground">
                {m.title}
              </h3>
              <p className="text-xs leading-relaxed text-text-secondary">
                {m.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild size="lg">
          <Link href="/products">
            <span>
              {isEn ? 'Explore product catalog' : 'Khám phá danh mục sản phẩm'}
            </span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/contact">
            {isEn ? 'Book a showroom visit' : 'Đặt lịch trải nghiệm showroom'}
          </Link>
        </Button>
      </div>
    </SiteContainer>
  );
}
