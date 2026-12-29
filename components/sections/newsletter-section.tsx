'use client';

import * as React from 'react';
import { ArrowRight, CheckCircle2, Loader2, Mail } from 'lucide-react';
import type { AppLocale } from '@/lib/i18n/dictionaries';
import { SectionContainer } from '@/components/site/site-container';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function NewsletterSection({
  brandName,
  locale = 'vi',
}: {
  brandName: string;
  locale?: AppLocale;
}) {
  const isEn = locale === 'en';
  const [email, setEmail] = React.useState('');
  const [status, setStatus] = React.useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = React.useState<string>('');

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!EMAIL_RE.test(cleanEmail)) {
      setStatus('error');
      setFeedback(
        isEn
          ? 'Please enter a valid email address.'
          : 'Vui lòng nhập địa chỉ email hợp lệ.'
      );
      return;
    }

    setStatus('submitting');
    setFeedback('');

    try {
      const res = await fetch('/api/v1/public/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'contact',
          customerName: isEn ? 'Newsletter Subscriber' : 'Độc giả bản tin',
          email: cleanEmail,
          phone: '',
          company: '',
          subject: isEn
            ? 'Newsletter & updates subscription'
            : 'Đăng ký nhận bản tin & ưu đãi',
          message: isEn
            ? `Subscribed to product updates, guides, and promotions from the ${brandName} homepage.`
            : `Khách hàng đăng ký nhận tin tức, cẩm nang và ưu đãi mới nhất từ trang chủ ${brandName}.`,
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(
          data?.error?.message ||
            (isEn
              ? 'Could not complete your subscription. Please try again.'
              : 'Chưa thể gửi đăng ký lúc này. Vui lòng thử lại sau.')
        );
      }

      setStatus('success');
      setEmail('');
      setFeedback(
        isEn
          ? 'Thank you for subscribing. We will keep you updated with new releases and guides.'
          : 'Đăng ký thành công. Chúng tôi sẽ gửi thông tin sản phẩm, cẩm nang và ưu đãi mới đến bạn.'
      );
    } catch (err) {
      setStatus('error');
      setFeedback(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not complete your subscription. Please try again.'
            : 'Chưa thể gửi đăng ký lúc này. Vui lòng thử lại sau.'
      );
    }
  }

  return (
    <SectionContainer
      id="newsletter"
      className="border-t border-border py-10 sm:py-12"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        <div className="max-w-xl space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-text-muted">
            <Mail className="size-3.5" aria-hidden="true" />
            <span>{isEn ? 'Updates & offers' : 'Bản tin & Ưu đãi'}</span>
          </p>
          <h2 className="text-balance text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            {isEn
              ? 'Stay ahead with new arrivals & practical guides'
              : 'Nhận thông báo sản phẩm mới, cẩm nang và ưu đãi định kỳ'}
          </h2>
          <p className="text-sm text-text-secondary">
            {isEn
              ? 'No spam — only curated catalog updates and useful insights from our team.'
              : 'Chỉ gửi nội dung chọn lọc, không làm phiền. Bạn có thể ngừng nhận bất kỳ lúc nào.'}
          </p>
        </div>

        <div className="w-full max-w-md space-y-2">
          {status === 'success' ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-border bg-subtle px-4 py-3 text-sm text-foreground"
            >
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>{feedback}</span>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="flex flex-col gap-2.5 sm:flex-row"
              noValidate
            >
              <label htmlFor="home-newsletter-email" className="sr-only">
                {isEn ? 'Email address' : 'Địa chỉ email'}
              </label>
              <Input
                id="home-newsletter-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (status === 'error') {
                    setStatus('idle');
                    setFeedback('');
                  }
                }}
                placeholder={
                  isEn ? 'Enter your email address' : 'Nhập địa chỉ email của bạn'
                }
                disabled={status === 'submitting'}
                aria-invalid={status === 'error'}
                className="h-10 flex-1 bg-elevated"
              />
              <Button
                type="submit"
                size="default"
                disabled={status === 'submitting'}
                className="h-10 shrink-0 whitespace-nowrap"
              >
                {status === 'submitting' ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowRight className="size-4" aria-hidden="true" />
                )}
                <span>{isEn ? 'Subscribe' : 'Đăng ký'}</span>
              </Button>
            </form>
          )}

          {status === 'error' && feedback && (
            <p role="alert" className="text-xs font-medium text-danger">
              {feedback}
            </p>
          )}
        </div>
      </div>
    </SectionContainer>
  );
}
