'use client';

import * as React from 'react';
import { motion } from 'motion/react';
import { useForm, Controller, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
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
import {
  StrictInquirySchema,
  getInquiryErrorMessage,
  type InquiryFieldName,
  type StrictInquiryFormValues,
  type StrictInquiryInput,
} from '@/lib/validation/inquiry';
import { ARCHITECTURAL_EASE } from '@/components/motion/motion-primitives';

const FIELD_ORDER: InquiryFieldName[] = [
  'customerName',
  'email',
  'phone',
  'company',
  'subject',
  'message',
];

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

  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = React.useState<{
    ticketCode: string;
    createdAt: string;
  } | null>(null);

  const inquiryTypes: { value: StrictInquiryInput['type']; label: string }[] =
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
    setError,
    setFocus,
    setValue,
    getValues,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<StrictInquiryFormValues, unknown, StrictInquiryInput>({
    resolver: zodResolver(StrictInquirySchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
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

  // Pre-fill signed-in profile values once auth resolves without overwriting user edits
  const profileName = profile?.displayName ?? user?.displayName ?? '';
  const profileEmail = profile?.email ?? user?.email ?? '';
  const profilePhone = profile?.phone ?? '';

  React.useEffect(() => {
    if (profileName && !dirtyFields.customerName && !getValues('customerName')) {
      setValue('customerName', profileName, { shouldValidate: false });
    }
    if (profileEmail && !dirtyFields.email && !getValues('email')) {
      setValue('email', profileEmail, { shouldValidate: false });
    }
    if (profilePhone && !dirtyFields.phone && !getValues('phone')) {
      setValue('phone', profilePhone, { shouldValidate: false });
    }
  }, [
    profileName,
    profileEmail,
    profilePhone,
    dirtyFields.customerName,
    dirtyFields.email,
    dirtyFields.phone,
    getValues,
    setValue,
  ]);

  function onInvalid(formErrors: FieldErrors<StrictInquiryFormValues>) {
    const firstField = FIELD_ORDER.find((name) => Boolean(formErrors[name]));
    const firstCode = firstField ? formErrors[firstField]?.message : undefined;
    const msg = getInquiryErrorMessage(
      typeof firstCode === 'string' ? firstCode : undefined,
      locale
    );
    setSubmitError(
      isEn
        ? `Please review the form: ${msg}`
        : `Chưa thể gửi yêu cầu: ${msg}`
    );
    toast.error(msg);
    if (firstField) {
      setFocus(firstField);
    }
  }

  async function onSubmit(values: StrictInquiryInput) {
    setSubmitError(null);
    try {
      const res = await fetch('/api/v1/public/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const json = (await res.json().catch(() => null)) as {
        ticketCode?: string;
        createdAt?: string;
        error?: {
          message?: string;
          fieldErrors?: Partial<Record<InquiryFieldName, string>>;
        };
      } | null;

      if (!res.ok) {
        const fieldErrors = json?.error?.fieldErrors;
        if (fieldErrors) {
          let focused = false;
          for (const key of FIELD_ORDER) {
            const msg = fieldErrors[key];
            if (!msg) continue;
            setError(key, { type: 'server', message: msg });
            if (!focused) {
              setFocus(key);
              focused = true;
            }
          }
        }
        const errMessage =
          json?.error?.message ??
          (isEn
            ? 'Unable to send your request right now.'
            : 'Không thể gửi yêu cầu lúc này.');
        setSubmitError(errMessage);
        toast.error(errMessage);
        return;
      }

      setSubmittedTicket({
        ticketCode: json?.ticketCode ?? 'TM-INQ',
        createdAt: json?.createdAt ?? '',
      });
      toast.success(
        isEn
          ? `Inquiry ticket ${json?.ticketCode ?? ''} created.`
          : `Đã tạo phiếu tiếp nhận ${json?.ticketCode ?? ''}.`
      );
      reset({
        type: 'contact',
        customerName: profileName,
        email: profileEmail,
        phone: profilePhone,
        company: '',
        subject: '',
        message: '',
      });
    } catch {
      const netMsg = isEn
        ? 'Network error. Please check your connection and try again.'
        : 'Lỗi kết nối mạng. Vui lòng kiểm tra đường truyền và thử lại.';
      setSubmitError(netMsg);
      toast.error(netMsg);
    }
  }

  if (submittedTicket) {
    return (
      <motion.div
        initial={false}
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
          onClick={() => {
            setSubmitError(null);
            setSubmittedTicket(null);
          }}
        >
          {isEn ? 'Send another request' : 'Gửi yêu cầu khác'}
        </Button>
      </motion.div>
    );
  }

  const fieldErrorText = (name: InquiryFieldName): string | null => {
    const err = errors[name];
    if (!err?.message) return null;
    if (err.type === 'server') return String(err.message);
    return getInquiryErrorMessage(String(err.message), locale);
  };

  const nameError = fieldErrorText('customerName');
  const emailError = fieldErrorText('email');
  const phoneError = fieldErrorText('phone');
  const subjectError = fieldErrorText('subject');
  const messageError = fieldErrorText('message');

  return (
    <form
      onSubmit={handleSubmit(onSubmit, onInvalid)}
      noValidate
      className="tm-bento-surface p-6 sm:p-8 space-y-5"
    >
      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-status-danger/40 bg-[var(--status-danger-surface)] px-4 py-3 text-xs leading-relaxed text-status-danger"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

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
            {isEn ? 'Full name' : 'Họ và tên'}{' '}
            <span className="text-status-danger" aria-hidden="true">
              *
            </span>
          </Label>
          <Input
            id="contact-name"
            required
            autoComplete="name"
            placeholder={isEn ? 'Alex Nguyen' : 'Nguyễn Minh Tuấn'}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? 'contact-name-error' : undefined}
            {...register('customerName')}
          />
          {nameError && (
            <p
              id="contact-name-error"
              role="alert"
              className="text-xs text-status-danger"
            >
              {nameError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="contact-email">
            Email{' '}
            <span className="text-status-danger" aria-hidden="true">
              *
            </span>
          </Label>
          <Input
            id="contact-email"
            type="email"
            required
            autoComplete="email"
            placeholder="name@company.vn"
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? 'contact-email-error' : undefined}
            {...register('email')}
          />
          {emailError && (
            <p
              id="contact-email-error"
              role="alert"
              className="text-xs text-status-danger"
            >
              {emailError}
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
            aria-invalid={Boolean(phoneError)}
            aria-describedby={phoneError ? 'contact-phone-error' : undefined}
            {...register('phone')}
          />
          {phoneError && (
            <p
              id="contact-phone-error"
              role="alert"
              className="text-xs text-status-danger"
            >
              {phoneError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="contact-subject">
            {isEn ? 'Subject' : 'Chủ đề'}{' '}
            <span className="text-status-danger" aria-hidden="true">
              *
            </span>
          </Label>
          <Input
            id="contact-subject"
            required
            placeholder={
              isEn
                ? 'Project quote or hardware specification'
                : 'Tư vấn báo giá hoặc cấu hình sản phẩm'
            }
            aria-invalid={Boolean(subjectError)}
            aria-describedby={
              subjectError ? 'contact-subject-error' : undefined
            }
            {...register('subject')}
          />
          {subjectError && (
            <p
              id="contact-subject-error"
              role="alert"
              className="text-xs text-status-danger"
            >
              {subjectError}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="contact-message">
          {isEn ? 'Message details' : 'Nội dung chi tiết'}{' '}
          <span className="text-status-danger" aria-hidden="true">
            *
          </span>
        </Label>
        <Textarea
          id="contact-message"
          required
          rows={5}
          placeholder={
            isEn
              ? 'Describe your studio setup, estimated quantities, or technical requirements...'
              : 'Mô tả nhu cầu sử dụng, số lượng dự kiến hoặc yêu cầu kỹ thuật...'
          }
          aria-invalid={Boolean(messageError)}
          aria-describedby={messageError ? 'contact-message-error' : undefined}
          {...register('message')}
        />
        {messageError && (
          <p
            id="contact-message-error"
            role="alert"
            className="text-xs text-status-danger"
          >
            {messageError}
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
