'use client';

import * as React from 'react';
import { motion } from 'motion/react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useLocale } from '@/components/i18n/locale-provider';
import { useFirebaseAuth } from '@/components/firebase/firebase-provider';
import { ARCHITECTURAL_EASE } from '@/components/motion/motion-primitives';

const InquiryFormSchema = z.object({
  type: z.enum(['contact', 'wholesale', 'warranty', 'support']),
  customerName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  company: z.string().trim().max(120).optional().or(z.literal('')),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(2000),
});

type InquiryFormValues = z.infer<typeof InquiryFormSchema>;

export function ContactForm({
  initialProduct,
  initialSlug,
}: {
  initialProduct?: string;
  initialSlug?: string;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const { user, profile } = useFirebaseAuth();

  const [submittedTicket, setSubmittedTicket] = React.useState<{
    ticketCode: string;
    createdAt: string;
  } | null>(null);

  const inquiryTypes: { value: InquiryFormValues['type']; label: string }[] =
    isEn
      ? [
          { value: 'contact', label: 'General inquiry & consultation' },
          { value: 'wholesale', label: 'Project quote / B2B wholesale' },
          { value: 'warranty', label: 'Product warranty' },
          { value: 'support', label: 'Technical support' },
        ]
      : [
          { value: 'contact', label: 'Tư vấn & Liên hệ chung' },
          { value: 'wholesale', label: 'Báo giá dự án / Đại lý (B2B)' },
          { value: 'warranty', label: 'Bảo hành sản phẩm' },
          { value: 'support', label: 'Hỗ trợ kỹ thuật' },
        ];

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InquiryFormValues>({
    resolver: zodResolver(InquiryFormSchema),
    defaultValues: {
      type: initialProduct ? 'wholesale' : 'contact',
      customerName: profile?.displayName ?? user?.displayName ?? '',
      email: profile?.email ?? user?.email ?? '',
      phone: profile?.phone ?? '',
      company: '',
      subject: initialProduct
        ? isEn
          ? `Product consultation: ${initialProduct}`
          : `Yêu cầu tư vấn sản phẩm: ${initialProduct}`
        : '',
      message: initialSlug
        ? isEn
          ? `Interested in product /products/${initialSlug}. `
          : `Quan tâm sản phẩm mã đường dẫn /products/${initialSlug}. `
        : '',
    },
  });

  async function onSubmit(values: InquiryFormValues) {
    try {
      const res = await fetch('/api/v1/public/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const json = await res.json();

      if (!res.ok) {
        const errMessage =
          json?.error?.message ??
          (isEn
            ? 'Unable to send your request right now.'
            : 'Không thể gửi yêu cầu lúc này.');
        toast.error(errMessage);
        return;
      }

      setSubmittedTicket({
        ticketCode: json.ticketCode ?? 'TM-INQ',
        createdAt: json.createdAt ?? '',
      });
      toast.success(
        isEn
          ? `Inquiry ticket ${json.ticketCode ?? ''} created.`
          : `Đã tạo phiếu tiếp nhận ${json.ticketCode ?? ''}.`
      );
      reset();
    } catch {
      toast.error(
        isEn
          ? 'Network error. Please try again.'
          : 'Lỗi kết nối mạng. Vui lòng thử lại.'
      );
    }
  }

  if (submittedTicket) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.35, ease: ARCHITECTURAL_EASE }}
        className="tm-bento-surface p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-center gap-2.5 text-status-success">
          <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">
            {isEn ? 'Inquiry ticket created' : 'Đã tạo phiếu tiếp nhận'}{' '}
            <span className="font-mono">{submittedTicket.ticketCode}</span>
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-text-secondary">
          {isEn
            ? 'Your request has been validated and recorded. Our engineering advisors will respond within 1 business day.'
            : 'Yêu cầu của bạn đã được xác thực và ghi nhận thành công. Đội ngũ kỹ thuật sẽ phản hồi trong vòng 1 ngày làm việc.'}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setSubmittedTicket(null)}
        >
          {isEn ? 'Send another request' : 'Gửi yêu cầu khác'}
        </Button>
      </motion.div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="tm-bento-surface p-6 sm:p-8 space-y-5"
    >
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="inquiry-type">
            {isEn ? 'Inquiry type' : 'Loại yêu cầu'}
          </Label>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="inquiry-type">
                  <SelectValue
                    placeholder={
                      isEn ? 'Select inquiry type' : 'Chọn loại yêu cầu'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {inquiryTypes.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="contact-company">
            {isEn
              ? 'Company / Studio (optional)'
              : 'Đơn vị / Công ty (tuỳ chọn)'}
          </Label>
          <Input
            id="contact-company"
            autoComplete="organization"
            placeholder={
              isEn ? 'Company or studio name' : 'Tên công ty hoặc studio'
            }
            {...register('company')}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="contact-name">
            {isEn ? 'Full name' : 'Họ và tên'}
          </Label>
          <Input
            id="contact-name"
            autoComplete="name"
            placeholder={isEn ? 'Alex Nguyen' : 'Nguyễn Minh Tuấn'}
            aria-invalid={Boolean(errors.customerName)}
            aria-describedby={
              errors.customerName ? 'contact-name-error' : undefined
            }
            {...register('customerName')}
          />
          {errors.customerName && (
            <p
              id="contact-name-error"
              role="alert"
              className="text-xs text-status-danger"
            >
              {isEn
                ? 'Please enter at least 2 characters.'
                : 'Vui lòng nhập họ tên tối thiểu 2 ký tự.'}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="contact-email">Email</Label>
          <Input
            id="contact-email"
            type="email"
            autoComplete="email"
            placeholder="name@company.vn"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'contact-email-error' : undefined}
            {...register('email')}
          />
          {errors.email && (
            <p
              id="contact-email-error"
              role="alert"
              className="text-xs text-status-danger"
            >
              {isEn
                ? 'Please enter a valid email address.'
                : 'Địa chỉ email không hợp lệ.'}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="contact-phone">
            {isEn ? 'Phone number (optional)' : 'Số điện thoại (tuỳ chọn)'}
          </Label>
          <Input
            id="contact-phone"
            type="tel"
            autoComplete="tel"
            placeholder="+84 90 123 4567"
            {...register('phone')}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="contact-subject">
            {isEn ? 'Subject' : 'Chủ đề'}
          </Label>
          <Input
            id="contact-subject"
            placeholder={
              isEn
                ? 'Project quote or hardware specification'
                : 'Tư vấn báo giá hoặc cấu hình sản phẩm'
            }
            aria-invalid={Boolean(errors.subject)}
            aria-describedby={
              errors.subject ? 'contact-subject-error' : undefined
            }
            {...register('subject')}
          />
          {errors.subject && (
            <p
              id="contact-subject-error"
              role="alert"
              className="text-xs text-status-danger"
            >
              {isEn
                ? 'Please enter a subject (min 3 characters).'
                : 'Vui lòng nhập chủ đề yêu cầu.'}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="contact-message">
          {isEn ? 'Message details' : 'Nội dung chi tiết'}
        </Label>
        <Textarea
          id="contact-message"
          rows={5}
          placeholder={
            isEn
              ? 'Describe your studio setup, estimated quantities, or technical requirements...'
              : 'Mô tả nhu cầu sử dụng, số lượng dự kiến hoặc yêu cầu kỹ thuật...'
          }
          aria-invalid={Boolean(errors.message)}
          aria-describedby={
            errors.message ? 'contact-message-error' : undefined
          }
          {...register('message')}
        />
        {errors.message && (
          <p
            id="contact-message-error"
            role="alert"
            className="text-xs text-status-danger"
          >
            {isEn
              ? 'Please enter at least 10 characters.'
              : 'Nội dung cần tối thiểu 10 ký tự.'}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <p className="text-xs text-text-muted">
          {isEn
            ? 'Submitted via TM-Admin v1 public inquiry API with instant tracking code.'
            : 'Gửi qua hợp đồng công khai TM-Admin v1 và trả về mã phiếu theo dõi.'}
        </p>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          )}
          <span>
            {isSubmitting
              ? isEn
                ? 'Sending...'
                : 'Đang gửi...'
              : isEn
                ? 'Send inquiry'
                : 'Gửi yêu cầu'}
          </span>
        </Button>
      </div>
    </form>
  );
}
