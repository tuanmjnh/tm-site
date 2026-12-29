import Link from 'next/link';
import { ArrowRight, Phone } from 'lucide-react';
import type { AppLocale } from '@/lib/i18n/dictionaries';
import { SectionContainer } from '@/components/site/site-container';
import { Button } from '@/components/ui/button';
import { Reveal } from '@/components/motion/motion-primitives';

export function QuoteCtaSection({
  brandName,
  phone,
  email,
  locale = 'vi',
}: {
  brandName: string;
  phone?: string;
  email?: string;
  locale?: AppLocale;
}) {
  const isEn = locale === 'en';
  const cleanPhone = phone?.replace(/\s+/g, '') || '';

  return (
    <SectionContainer id="project-quote" className="pt-0 pb-4 sm:pb-6">
      <Reveal>
        <div className="tm-bento-surface flex flex-col gap-6 p-7 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-medium tracking-wide text-text-muted">
              {isEn ? 'B2B & project consultation' : 'Tư vấn dự án & Báo giá B2B'}
            </p>
            <h2 className="text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {isEn
                ? `Need volume pricing or tailored advice from ${brandName}?`
                : `Cần báo giá số lượng lớn hoặc tư vấn cấu hình từ ${brandName}?`}
            </h2>
            <p className="text-sm leading-relaxed text-text-secondary sm:text-base">
              {isEn
                ? 'Send your product list or project brief. Our team responds with itemized VAT pricing and delivery lead times within 1 business day.'
                : 'Gửi danh sách mã hàng hoặc nhu cầu triển khai. Đội ngũ tư vấn sẽ phản hồi báo giá chi tiết kèm VAT và tiến độ giao hàng trong 1 ngày làm việc.'}
              {email && (
                <>
                  {' '}
                  <a
                    href={`mailto:${email}`}
                    className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                  >
                    {email}
                  </a>
                </>
              )}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link href="/contact">
                <span>{isEn ? 'Request a quote' : 'Gửi yêu cầu báo giá'}</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>

            {phone && cleanPhone && (
              <Button asChild variant="outline" size="lg">
                <a href={`tel:${cleanPhone}`}>
                  <Phone className="size-4" aria-hidden="true" />
                  <span className="font-mono">{phone}</span>
                </a>
              </Button>
            )}
          </div>
        </div>
      </Reveal>
    </SectionContainer>
  );
}
