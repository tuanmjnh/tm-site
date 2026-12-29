'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Phone,
  Send,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { PublicBootstrapDTO } from '@/lib/api/schemas';
import { useConsultationContext } from '@/components/site/consultation-context';
import { useLocale } from '@/components/i18n/locale-provider';
import { useFirebaseAuth } from '@/components/firebase/firebase-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { SPRING_SNAPPY } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

function buildZaloHref(phone?: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.length < 8) return null;
  // Convert leading Vietnamese country code 84 -> 0 for standard zalo.me lookup
  const normalized =
    digits.startsWith('84') && digits.length >= 10
      ? `0${digits.slice(2)}`
      : digits;
  return `https://zalo.me/${normalized}`;
}

export function QuickConsultationBar({
  contact,
  brandName,
}: {
  contact: PublicBootstrapDTO['contact'];
  brandName: string;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const { activeProduct } = useConsultationContext();
  const { user, profile } = useFirebaseAuth();

  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [note, setNote] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [ticketCode, setTicketCode] = React.useState<string | null>(null);

  const primaryPhone =
    contact.locations.find((loc) => loc.isDefault && loc.phone)?.phone ||
    contact.phone;
  const telHref = primaryPhone
    ? `tel:${primaryPhone.replace(/[^+\d]/g, '')}`
    : null;
  const zaloHref = buildZaloHref(primaryPhone);

  const productSummary = activeProduct
    ? [
        activeProduct.productName,
        activeProduct.variantLabel ? `(${activeProduct.variantLabel})` : '',
        activeProduct.sku ? `[${activeProduct.sku}]` : '',
      ]
        .filter(Boolean)
        .join(' ')
    : '';

  const contactPageHref = activeProduct
    ? `/contact?product=${encodeURIComponent(productSummary)}&slug=${encodeURIComponent(activeProduct.productSlug)}`
    : '/contact';

  function handleOpenToggle() {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setTicketCode(null);
        if (!name && (profile?.displayName || user?.displayName)) {
          setName(profile?.displayName ?? user?.displayName ?? '');
        }
        if (!email && (profile?.email || user?.email)) {
          setEmail(profile?.email ?? user?.email ?? '');
        }
        if (!phone && profile?.phone) {
          setPhone(profile.phone);
        }
        if (!note && activeProduct) {
          setNote(
            isEn
              ? `Please quote & advise on ${productSummary}${activeProduct.priceText ? ` (${activeProduct.priceText})` : ''}.`
              : `Nhờ tư vấn và báo giá sản phẩm ${productSummary}${activeProduct.priceText ? ` (${activeProduct.priceText})` : ''}.`
          );
        }
      }
      return next;
    });
  }

  async function handleQuickQuoteSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    const trimmedNote = note.trim();

    if (trimmedName.length < 2) {
      toast.error(
        isEn ? 'Please enter your name.' : 'Vui lòng nhập họ tên của bạn.'
      );
      return;
    }
    if (!trimmedPhone && !trimmedEmail) {
      toast.error(
        isEn
          ? 'Please enter a phone number or email.'
          : 'Vui lòng nhập số điện thoại hoặc email để nhận phản hồi.'
      );
      return;
    }

    const fallbackEmail =
      trimmedEmail ||
      `quick-${trimmedPhone.replace(/[^\d]/g, '') || 'guest'}@tm-site.local`;
    const subject = activeProduct
      ? isEn
        ? `Quick quote: ${productSummary}`.slice(0, 155)
        : `Báo giá nhanh: ${productSummary}`.slice(0, 155)
      : isEn
        ? `Quick consultation request — ${brandName}`.slice(0, 155)
        : `Yêu cầu tư vấn nhanh — ${brandName}`.slice(0, 155);

    const fullMessage = [
      trimmedNote ||
        (isEn
          ? 'Please call me back for product consultation and quotation.'
          : 'Vui lòng liên hệ tư vấn và gửi báo giá chi tiết.'),
      activeProduct ? `URL: /products/${activeProduct.productSlug}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/public/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: activeProduct ? 'wholesale' : 'contact',
          customerName: trimmedName,
          email: fallbackEmail,
          phone: trimmedPhone,
          subject,
          message:
            fullMessage.length >= 10
              ? fullMessage
              : `${fullMessage} (${brandName})`,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(
          json?.error?.message ??
            (isEn
              ? 'Unable to submit quick quote right now.'
              : 'Chưa thể gửi yêu cầu báo giá lúc này.')
        );
        return;
      }
      setTicketCode(json.ticketCode ?? 'TM-INQ');
      setNote('');
      toast.success(
        isEn
          ? `Request recorded (${json.ticketCode ?? 'TM-INQ'}).`
          : `Đã tiếp nhận yêu cầu (${json.ticketCode ?? 'TM-INQ'}).`
      );
    } catch {
      toast.error(
        isEn
          ? 'Network error. Please try again.'
          : 'Lỗi kết nối mạng. Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] right-3.5 z-30 md:bottom-6 md:right-6">
      <AnimatePresence>
        {open && (
          <motion.div
            key="quick-consult-panel"
            initial={false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={SPRING_SNAPPY}
            role="dialog"
            aria-label={isEn ? 'Quick consultation' : 'Tư vấn & báo giá nhanh'}
            className="mb-3 w-[calc(100vw-2rem)] max-w-sm rounded-xl border border-border bg-elevated shadow-xl overflow-hidden animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2 duration-150"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-border bg-subtle/60 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">
                  {isEn ? 'Quick consultation' : 'Tư vấn & Báo giá nhanh'}
                </p>
                <p className="text-[11px] text-text-muted truncate">
                  {contact.hours || brandName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={isEn ? 'Close consultation panel' : 'Đóng khung tư vấn'}
                className="inline-flex size-7 items-center justify-center rounded-lg text-text-muted hover:bg-background hover:text-foreground cursor-pointer"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 space-y-3.5">
              {/* Active Product Context Banner */}
              {activeProduct && (
                <div className="rounded-lg border border-primary/30 bg-[var(--accent-selected)] px-3 py-2 text-xs">
                  <p className="text-[11px] font-medium text-primary">
                    {isEn ? 'Active product' : 'Sản phẩm đang xem'}
                  </p>
                  <p className="font-semibold text-foreground line-clamp-1">
                    {activeProduct.productName}
                  </p>
                  <p className="text-[11px] text-text-secondary truncate">
                    {[
                      activeProduct.variantLabel,
                      activeProduct.sku,
                      activeProduct.priceText,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              )}

              {/* Direct Call & Zalo Channels */}
              <div className="grid grid-cols-2 gap-2">
                {telHref && (
                  <a
                    href={telHref}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary whitespace-nowrap"
                  >
                    <Phone className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="font-mono tm-tabular truncate">
                      {primaryPhone}
                    </span>
                  </a>
                )}
                {zaloHref && (
                  <a
                    href={zaloHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary whitespace-nowrap"
                  >
                    <MessageCircle className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{isEn ? 'Chat on Zalo' : 'Chat Zalo'}</span>
                  </a>
                )}
              </div>

              {/* Instant Quick Quote Form */}
              {ticketCode ? (
                <div className="rounded-lg border border-border bg-subtle/50 p-3.5 space-y-2">
                  <div className="flex items-center gap-2 text-status-success text-xs font-semibold">
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                    <span>
                      {isEn ? 'Ticket created:' : 'Đã tạo phiếu:'}{' '}
                      <span className="font-mono">{ticketCode}</span>
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary">
                    {isEn
                      ? 'Our advisors have received your request and will contact you shortly.'
                      : 'Đội ngũ tư vấn đã nhận yêu cầu và sẽ liên hệ lại với bạn sớm nhất.'}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setTicketCode(null)}
                    className="w-full h-8 text-xs"
                  >
                    {isEn ? 'Send another note' : 'Gửi thêm yêu cầu'}
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleQuickQuoteSubmit} className="space-y-2.5">
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isEn ? 'Your name *' : 'Họ và tên *'}
                    aria-label={isEn ? 'Your name' : 'Họ và tên'}
                    className="h-9 text-xs"
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={isEn ? 'Phone *' : 'Số điện thoại *'}
                      aria-label={isEn ? 'Phone number' : 'Số điện thoại'}
                      className="h-9 text-xs font-mono tm-tabular"
                    />
                    <Input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email"
                      aria-label="Email"
                      className="h-9 text-xs"
                    />
                  </div>
                  <Textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Quantity, delivery timeline, or technical questions...'
                        : 'Số lượng dự kiến, tiến độ hoặc câu hỏi kỹ thuật...'
                    }
                    aria-label={isEn ? 'Consultation note' : 'Nội dung cần tư vấn'}
                    className="text-xs resize-none"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={submitting}
                    className="w-full h-9 text-xs gap-1.5"
                  >
                    {submitting ? (
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="size-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {submitting
                        ? isEn
                          ? 'Sending...'
                          : 'Đang gửi...'
                        : isEn
                          ? 'Request quick quote'
                          : 'Gửi yêu cầu báo giá nhanh'}
                    </span>
                  </Button>
                </form>
              )}

              <div className="flex items-center justify-between border-t border-border pt-2.5 text-[11px] text-text-muted">
                <span>
                  {isEn ? 'Need full project brief?' : 'Cần báo giá dự án chi tiết?'}
                </span>
                <Link
                  href={contactPageHref}
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline whitespace-nowrap"
                >
                  <span>{isEn ? 'Contact page' : 'Trang liên hệ'}</span>
                  <ArrowUpRight className="size-3" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compact Floating Trigger Button */}
      <div className="flex justify-end">
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={handleOpenToggle}
          aria-expanded={open}
          aria-label={
            isEn ? 'Open quick consultation' : 'Mở tư vấn & báo giá nhanh'
          }
          className={cn(
            'group inline-flex h-9 w-9 items-center justify-center rounded-full border p-0 text-xs font-medium shadow-md transition-all duration-200 cursor-pointer whitespace-nowrap md:h-9 md:w-auto md:min-w-9 md:px-2.5 md:hover:px-3 md:focus-visible:px-3',
            open
              ? 'border-border bg-elevated text-foreground'
              : 'border-primary/40 bg-primary text-primary-foreground hover:opacity-95'
          )}
        >
          {open ? (
            <X className="size-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <MessageCircle className="size-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="hidden overflow-hidden md:grid md:grid-cols-[0fr] md:transition-[grid-template-columns,margin] md:duration-200 md:ease-out md:group-hover:ml-1.5 md:group-hover:grid-cols-[1fr] md:group-focus-visible:ml-1.5 md:group-focus-visible:grid-cols-[1fr]">
            <span className="overflow-hidden">
              {open
                ? isEn
                  ? 'Close'
                  : 'Đóng'
                : activeProduct
                  ? isEn
                    ? 'Quick quote'
                    : 'Tư vấn SP này'
                  : isEn
                    ? 'Consult'
                    : 'Tư vấn nhanh'}
            </span>
          </span>
        </motion.button>
      </div>
    </div>
  );
}
