import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { PublicCreateInquiryRequestSchema } from '@tuanmjnh/tm-admin-contracts/public/v1';
import { TmApiError, toSafeErrorPayload } from '@/lib/api/errors';
import { checkRateLimit, extractClientKey } from '@/lib/security/rate-limit';
import { submitPublicInquiry } from '@/server/loaders/storefront';

function verifySameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();

  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Nguồn gửi yêu cầu không hợp lệ.',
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
        'Bạn đã gửi quá nhiều yêu cầu trong thời gian ngắn. Vui lòng thử lại sau vài phút.',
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
          message: 'Dữ liệu JSON không hợp lệ.',
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const parsed = PublicCreateInquiryRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message:
            parsed.error.issues[0]?.message ?? 'Thông tin yêu cầu chưa hợp lệ.',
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
