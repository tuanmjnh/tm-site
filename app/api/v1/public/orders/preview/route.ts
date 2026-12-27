import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { TmApiError } from '@/lib/api/errors';
import { isAllowedSameOrigin } from '@/lib/security/origin';
import { checkRateLimit, extractClientKey } from '@/lib/security/rate-limit';
import { previewPublicOrder } from '@/server/loaders/storefront';

export const dynamic = 'force-dynamic';

const PreviewOrderItemSchema = z.object({
  productId: z.string().trim().min(1).max(120),
  sku: z.string().trim().max(120).optional().default(''),
  variantLabel: z.string().trim().max(120).optional().default(''),
  quantity: z.number().int().min(1).max(99),
});

const PreviewOrderRequestSchema = z.object({
  promoCode: z.string().trim().max(32).optional().default(''),
  items: z.array(PreviewOrderItemSchema).min(1).max(25),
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
    key: `orders-preview:${extractClientKey(request.headers)}`,
    limit: 60,
    windowMs: 5 * 60_000,
  });

  if (!rl.allowed) {
    return noStoreJson(
      {
        ok: false,
        error: 'RATE_LIMITED',
        message: 'Quá nhiều yêu cầu tính giá đơn hàng. Vui lòng thử lại sau.',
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

  const parsed = PreviewOrderRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        ok: false,
        error: 'VALIDATION_ERROR',
        message: 'Order preview fields failed validation.',
      },
      400
    );
  }

  try {
    const result = await previewPublicOrder(
      parsed.data.items,
      parsed.data.promoCode,
      requestId
    );
    return noStoreJson(
      {
        ok: true,
        source: result.source,
        preview: result.data,
      },
      200
    );
  } catch (error) {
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
        error: 'ORDER_PREVIEW_FAILED',
        message: 'Unable to calculate order preview at this time.',
      },
      500
    );
  }
}
