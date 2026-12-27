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

/**
 * Compatibility alias forwarding contact payloads to TM-Admin's canonical
 * `POST /api/v1/public/inquiries` contract.
 */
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

  const rl = checkRateLimit({
    key: `inquiries:${extractClientKey(req.headers)}`,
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

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message:
            locale === 'en'
              ? 'Invalid JSON request payload.'
              : 'Dữ liệu JSON không hợp lệ.',
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const normalizedInput = {
    type: body.type ?? 'contact',
    customerName: body.customerName ?? body.name,
    phone: body.phone ?? '',
    email: body.email ?? '',
    company: body.company ?? '',
    subject: body.subject,
    message: body.message,
  };

  const strictParsed = StrictInquirySchema.safeParse(normalizedInput);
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
            parsed.error.issues[0]?.message ?? 'Thông tin liên hệ chưa hợp lệ.',
          requestId,
        },
      },
      { status: 400 }
    );
  }

  try {
    const result = await submitPublicInquiry(parsed.data, requestId);
    return NextResponse.json(
      {
        ...result.data,
        referenceId: result.data.ticketCode,
        message:
          result.source === 'fixture'
            ? 'Yêu cầu đã được kiểm định theo @tuanmjnh/tm-admin-contracts v1 ở chế độ xem trước.'
            : 'Đã tiếp nhận yêu cầu và tạo phiếu trên TM-Admin.',
      },
      {
        status: 201,
        headers: {
          'X-Request-Id': requestId,
          'X-TM-Data-Source': result.source,
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (err) {
    const mapped = toSafeErrorPayload(err, requestId);
    return NextResponse.json(mapped.body, {
      status: mapped.status,
      headers: { 'X-Request-Id': requestId },
    });
  }
}
