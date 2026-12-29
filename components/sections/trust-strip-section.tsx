import Link from 'next/link';
import { Headphones, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import type { AppLocale } from '@/lib/i18n/dictionaries';
import { SiteContainer } from '@/components/site/site-container';

interface TrustItem {
  key: string;
  title: string;
  description: string;
  href: string;
  icon: typeof ShieldCheck;
}

export function TrustStripSection({ locale = 'vi' }: { locale?: AppLocale }) {
  const isEn = locale === 'en';

  const items: TrustItem[] = [
    {
      key: 'authentic',
      title: isEn ? 'Genuine & VAT Ready' : 'Chính hãng & Hóa đơn VAT',
      description: isEn
        ? 'Electronic VAT invoice for orders & B2B'
        : 'Xuất hóa đơn điện tử cho cá nhân & doanh nghiệp',
      href: '/about',
      icon: ShieldCheck,
    },
    {
      key: 'warranty',
      title: isEn ? '15-Day Exchange & Warranty' : 'Đổi mới 15 ngày & Bảo hành',
      description: isEn
        ? 'Tracked clearly by IMEI / Serial number'
        : 'Quản lý rõ ràng theo mã IMEI / Serial',
      href: '/content/chinh-sach-bao-hanh',
      icon: RefreshCw,
    },
    {
      key: 'shipping',
      title: isEn ? 'Delivery & Installation' : 'Giao hàng & Lắp đặt',
      description: isEn
        ? 'Nationwide dispatch from active branches'
        : 'Điều phối giao lắp nhanh từ hệ thống chi nhánh',
      href: '/content/chinh-sach-van-chuyen',
      icon: Truck,
    },
    {
      key: 'support',
      title: isEn ? 'Technical & B2B Support' : 'Tư vấn kỹ thuật & B2B',
      description: isEn
        ? 'Project quotes within 1 business day'
        : 'Phản hồi báo giá dự án trong 1 ngày làm việc',
      href: '/contact',
      icon: Headphones,
    },
  ];

  return (
    <section
      aria-label={isEn ? 'Service commitments' : 'Cam kết dịch vụ'}
      className="border-b border-border bg-subtle/40"
    >
      <SiteContainer className="py-6 sm:py-7">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-border">
          {items.map((item, idx) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`group flex items-start gap-3 transition-colors hover:text-primary ${
                  idx > 0 ? 'lg:pl-6' : ''
                } ${idx < items.length - 1 ? 'lg:pr-6' : ''}`}
              >
                <Icon
                  className="mt-0.5 size-5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
                    {item.title}
                  </p>
                  <p className="text-xs leading-relaxed text-text-muted">
                    {item.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </SiteContainer>
    </section>
  );
}
