import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { TmApiError } from '@/lib/api/errors';
import { StockConflictError } from '@/lib/commerce/inventory';
import { isAllowedSameOrigin } from '@/lib/security/origin';
import { checkRateLimit, extractClientKey } from '@/lib/security/rate-limit';
import { createPublicOrder } from '@/server/loaders/storefront';

export const dynamic = 'force-dynamic';

const CreateOrderItemSchema = z.object({
  productId: z.string().trim().min(1).max(120),
  sku: z.string().trim().max(120).optional().default(''),
  variantLabel: z.string().trim().max(120).optional().default(''),
  quantity: z.number().int().min(1).max(99),
});

const CreateOrderRequestSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerEmail: z
    .string()
    .trim()
    .max(160)
    .optional()
    .default('')
    .refine(
      (v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      'Invalid email address'
    ),
  customerPhone: z
    .string()
    .trim()
    .min(7)
    .max(30)
    .regex(/^[0-9+\-\s().]+$/, 'Invalid phone number'),
  shippingAddress: z.string().trim().min(5).max(240),
  shippingCity: z.string().trim().min(2).max(80),
  note: z.string().trim().max(500).optional().default(''),
  paymentMethod: z.enum(['cod', 'bank_transfer']),
  promoCode: z.string().trim().max(32).optional().default(''),
  userId: z.string().trim().max(128).optional().default('guest'),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
  items: z.array(CreateOrderItemSchema).min(1).max(25),
});

function noStoreJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}

function verifySameOrigin(req: NextRequest): boolean {
  return isAllowedSameOrigin(req);
}

export async function POST(request: NextRequest) {
  const requestId =
    request.headers.get('x-request-id')?.trim() || crypto.randomUUID();

  if (!verifySameOrigin(request)) {
    return noStoreJson(
      {
        ok: false,
        error: 'INVALID_ORIGIN',
        message: 'Nguồn gửi yêu cầu không hợp lệ.',
      },
      403
    );
  }

  const rl = checkRateLimit({
    key: `orders-create:${extractClientKey(request.headers)}`,
    limit: 10,
    windowMs: 10 * 60_000,
  });

  if (!rl.allowed) {
    return noStoreJson(
      {
        ok: false,
        error: 'RATE_LIMITED',
        message:
          'Bạn đã tạo quá nhiều đơn hàng trong thời gian ngắn. Vui lòng thử lại sau vài phút.',
      },
      429
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return noStoreJson(
      { ok: false, error: 'INVALID_JSON', message: 'Invalid JSON payload.' },
      400
    );
  }

  const parsed = CreateOrderRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        ok: false,
        error: 'VALIDATION_ERROR',
        message: 'Order fields failed validation.',
      },
      400
    );
  }

  const headerIdempotencyKey =
    request.headers.get('idempotency-key')?.trim().slice(0, 128) || undefined;
  const resolvedIdempotencyKey =
    parsed.data.idempotencyKey ||
    (headerIdempotencyKey && headerIdempotencyKey.length >= 8
      ? headerIdempotencyKey
      : undefined);

  try {
    const result = await createPublicOrder(
      {
        ...parsed.data,
        ...(resolvedIdempotencyKey
          ? { idempotencyKey: resolvedIdempotencyKey }
          : {}),
      },
      requestId
    );
    return noStoreJson(
      {
        ok: true,
        source: result.source,
        order: result.data,
      },
      201
    );
  } catch (error) {
    if (error instanceof StockConflictError) {
      return noStoreJson(
        {
          ok: false,
          error: error.code,
          message: error.message,
          item: error.item,
        },
        409
      );
    }

    if (error instanceof TmApiError) {
      return noStoreJson(
        { ok: false, error: error.code, message: error.message },
        error.status
      );
    }

    const message = error instanceof Error ? error.message : '';
    if (
      message.startsWith('PRODUCT_NOT_FOUND:') ||
      message.startsWith('PRODUCT_QUOTE_ONLY:') ||
      message === 'EMPTY_ORDER_ITEMS'
    ) {
      return noStoreJson(
        {
          ok: false,
          error: 'UNORDERABLE_ITEM',
          message:
            'One or more items in your cart are unavailable or require a quote.',
        },
        422
      );
    }

    return noStoreJson(
      {
        ok: false,
        error: 'ORDER_CREATE_FAILED',
        message: 'Unable to create order at this time.',
      },
      500
    );
  }
}
