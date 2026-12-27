import { z } from 'zod';

const PHONE_REGEX = /^[+0-9()\s.-]{6,30}$/;

export const StrictInquirySchema = z.object({
  type: z
    .enum(['contact', 'wholesale', 'warranty', 'support'])
    .default('contact'),
  customerName: z
    .string()
    .trim()
    .min(2, 'NAME_TOO_SHORT')
    .max(120, 'NAME_TOO_LONG'),
  email: z
    .string()
    .trim()
    .min(1, 'EMAIL_REQUIRED')
    .email('EMAIL_INVALID')
    .max(160, 'EMAIL_TOO_LONG'),
  phone: z
    .string()
    .trim()
    .max(30, 'PHONE_TOO_LONG')
    .refine((val) => val === '' || PHONE_REGEX.test(val), 'PHONE_INVALID')
    .optional()
    .default(''),
  company: z.string().trim().max(120, 'COMPANY_TOO_LONG').optional().default(''),
  subject: z
    .string()
    .trim()
    .min(3, 'SUBJECT_TOO_SHORT')
    .max(160, 'SUBJECT_TOO_LONG'),
  message: z
    .string()
    .trim()
    .min(10, 'MESSAGE_TOO_SHORT')
    .max(2000, 'MESSAGE_TOO_LONG'),
});

export type StrictInquiryFormValues = z.input<typeof StrictInquirySchema>;
export type StrictInquiryInput = z.infer<typeof StrictInquirySchema>;
export type InquiryFieldName = keyof StrictInquiryInput;

export function getInquiryErrorMessage(
  code: string | undefined,
  locale: 'vi' | 'en'
): string {
  const en = locale === 'en';
  switch (code) {
    case 'NAME_TOO_SHORT':
      return en
        ? 'Please enter your full name (at least 2 characters).'
        : 'Vui lòng nhập họ và tên tối thiểu 2 ký tự.';
    case 'NAME_TOO_LONG':
      return en
        ? 'Full name must be 120 characters or fewer.'
        : 'Họ và tên không được vượt quá 120 ký tự.';
    case 'EMAIL_REQUIRED':
      return en ? 'Please enter your email address.' : 'Vui lòng nhập địa chỉ email.';
    case 'EMAIL_INVALID':
      return en
        ? 'Please enter a valid email address.'
        : 'Địa chỉ email chưa đúng định dạng.';
    case 'EMAIL_TOO_LONG':
      return en
        ? 'Email must be 160 characters or fewer.'
        : 'Email không được vượt quá 160 ký tự.';
    case 'PHONE_INVALID':
      return en
        ? 'Please enter a valid phone number.'
        : 'Số điện thoại chưa đúng định dạng.';
    case 'PHONE_TOO_LONG':
      return en
        ? 'Phone number must be 30 characters or fewer.'
        : 'Số điện thoại không được vượt quá 30 ký tự.';
    case 'COMPANY_TOO_LONG':
      return en
        ? 'Company name must be 120 characters or fewer.'
        : 'Tên đơn vị không được vượt quá 120 ký tự.';
    case 'SUBJECT_TOO_SHORT':
      return en
        ? 'Please enter a subject (at least 3 characters).'
        : 'Vui lòng nhập chủ đề tối thiểu 3 ký tự.';
    case 'SUBJECT_TOO_LONG':
      return en
        ? 'Subject must be 160 characters or fewer.'
        : 'Chủ đề không được vượt quá 160 ký tự.';
    case 'MESSAGE_TOO_SHORT':
      return en
        ? 'Please enter message details (at least 10 characters).'
        : 'Nội dung chi tiết cần tối thiểu 10 ký tự.';
    case 'MESSAGE_TOO_LONG':
      return en
        ? 'Message must be 2000 characters or fewer.'
        : 'Nội dung không được vượt quá 2000 ký tự.';
    default:
      return en
        ? 'Please check the highlighted fields.'
        : 'Vui lòng kiểm tra lại các thông tin chưa hợp lệ.';
  }
}

export function extractInquiryFieldErrors(
  issues: z.ZodIssue[],
  locale: 'vi' | 'en'
): Partial<Record<InquiryFieldName, string>> {
  const fieldErrors: Partial<Record<InquiryFieldName, string>> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && !(key in fieldErrors)) {
      fieldErrors[key as InquiryFieldName] = getInquiryErrorMessage(
        issue.message,
        locale
      );
    }
  }
  return fieldErrors;
}
