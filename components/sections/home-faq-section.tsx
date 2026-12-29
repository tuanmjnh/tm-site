import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ExtractedFaqItem } from '@/lib/content/faq-parser';
import type { AppLocale } from '@/lib/i18n/dictionaries';
import { SectionContainer } from '@/components/site/site-container';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Reveal } from '@/components/motion/motion-primitives';

export function HomeFaqSection({
  items,
  locale = 'vi',
}: {
  items: ExtractedFaqItem[];
  locale?: AppLocale;
}) {
  if (!items || items.length === 0) return null;
  const isEn = locale === 'en';

  return (
    <SectionContainer id="faq" className="border-t border-border">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        <Reveal className="space-y-4 lg:col-span-4">
          <p className="text-xs font-medium tracking-wide text-text-muted">
            {isEn ? 'Frequently asked questions' : 'Giải đáp nhanh'}
          </p>
          <h2 className="text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {isEn ? 'Common questions before ordering' : 'Câu hỏi thường gặp'}
          </h2>
          <p className="text-sm leading-relaxed text-text-secondary">
            {isEn
              ? 'Quick answers on B2B quotes, VAT invoicing, delivery, and warranty policy.'
              : 'Tổng hợp nhanh các thông tin về báo giá B2B, hóa đơn VAT, thanh toán và bảo hành.'}
          </p>
          <Link
            href="/content/cau-hoi-thuong-gap"
            className="inline-flex items-center gap-1.5 pt-1 text-sm font-medium text-primary transition-colors hover:underline"
          >
            <span>{isEn ? 'Read all FAQs' : 'Xem tất cả câu hỏi'}</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Reveal>

        <div className="lg:col-span-8">
          <Accordion
            type="single"
            collapsible
            defaultValue={items[0]?.id}
            className="border-t border-border"
          >
            {items.map((item) => (
              <AccordionItem key={item.id} value={item.id}>
                <AccordionTrigger className="py-5 text-base font-medium leading-snug">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent className="pb-5 text-sm leading-relaxed text-text-secondary">
                  {item.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </SectionContainer>
  );
}
