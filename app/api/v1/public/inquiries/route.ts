import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { PublicCreateInquiryRequestSchema } from '@tuanmjnh/tm-admin-contracts/public/v1';
import { TmApiError, toSafeErrorPayload } from '@/lib/api/errors';
import { checkRateLimit, extractClientKey } from '@/lib/security/rate-limit';
import { isAllowedSameOrigin } from '@/lib/security/origin';
import {
  StrictInquirySchema,
  extractInquiryFieldErrors,
  getInquiryErrorMessage,
} from '@/lib/validation/inquiry';
import { submitPublicInquiry } from '@/server/loaders/storefront';

export async function POST(req: NextRequest) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const locale = req.cookies.get('NEXT_LOCALE')?.value === 'en' ? 'en' : 'vi';

  if (!isAllowedSameOrigin(req)) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message:
            locale === 'en'
              ? 'Invalid request origin.'
              : 'Nguồn gửi yêu cầu không hợp lệ.',
          requestId,
        },
      },
      { status: 403 }
    );
  }

  const clientKey = extractClientKey(req.headers);
  const rl = checkRateLimit({
    key: `inquiries:${clientKey}`,
    limit: 8,
    windowMs: 10 * 60_000,
  });

  if (!rl.allowed) {
    const mapped = toSafeErrorPayload(
      new TmApiError(
        'RATE_LIMITED',
        locale === 'en'
          ? 'Too many requests in a short time. Please try again in a few minutes.'
          : 'Bạn đã gửi quá nhiều yêu cầu trong thời gian ngắn. Vui lòng thử lại sau vài phút.',
        429,
        requestId
      ),
      requestId
    );
    return NextResponse.json(mapped.body, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message:
            locale === 'en'
              ? 'Invalid JSON request payload.'
              : 'Dữ liệu gửi lên không hợp lệ.',
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const strictParsed = StrictInquirySchema.safeParse(body);
  if (!strictParsed.success) {
    const fieldErrors = extractInquiryFieldErrors(
      strictParsed.error.issues,
      locale
    );
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: getInquiryErrorMessage(
            strictParsed.error.issues[0]?.message,
            locale
          ),
          fieldErrors,
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const parsed = PublicCreateInquiryRequestSchema.safeParse(strictParsed.data);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message:
            parsed.error.issues[0]?.message ??
            (locale === 'en'
              ? 'Inquiry information is incomplete.'
              : 'Thông tin yêu cầu chưa hợp lệ.'),
          requestId,
        },
      },
      { status: 400 }
    );
  }

  try {
    const result = await submitPublicInquiry(parsed.data, requestId);
    return NextResponse.json(result.data, {
      status: 201,
      headers: {
        'X-Request-Id': requestId,
        'X-TM-Data-Source': result.source,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    const mapped = toSafeErrorPayload(err, requestId);
    return NextResponse.json(mapped.body, {
      status: mapped.status,
      headers: { 'X-Request-Id': requestId },
    });
  }
}
