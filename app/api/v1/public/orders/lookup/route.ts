import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerEnv } from '@/lib/config/env';
import { findPublicOrderInMongo } from '@/server/db/tm-admin-repository';

export const dynamic = 'force-dynamic';

const LookupQuerySchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{4,32}$/, 'Invalid order code format'),
  phone: z
    .string()
    .trim()
    .min(7)
    .max(20)
    .regex(/^[0-9+\-\s().]+$/, 'Invalid phone number format'),
});

export interface PublicOrderLookupResult {
  orderCode: string;
  status: 'pending' | 'confirmed' | 'shipping' | 'delivered' | 'cancelled';
  paymentStatus: 'unpaid' | 'paid' | 'refunded';
  paymentMethod: 'cod' | 'bank_transfer';
  customerName: string;
  shippingCity: string;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  total: number;
  currency: string;
  createdAtIso: string;
  items: {
    name: string;
    sku: string;
    variantLabel: string;
    quantity: number;
    unitPrice: number;
  }[];
}

function digitsOnly(phone: string): string {
  return phone.replace(/\D/g, '');
}

function normalizeStatus(raw: unknown): PublicOrderLookupResult['status'] {
  const s = String(raw ?? '').toLowerCase();
  if (s === 'confirmed' || s === 'processing') return 'confirmed';
  if (s === 'shipping' || s === 'shipped' || s === 'in_transit') return 'shipping';
  if (s === 'delivered' || s === 'completed') return 'delivered';
  if (s === 'cancelled' || s === 'canceled') return 'cancelled';
  return 'pending';
}

function normalizePaymentStatus(
  raw: unknown
): PublicOrderLookupResult['paymentStatus'] {
  const s = String(raw ?? '').toLowerCase();
  if (s === 'paid' || s === 'settled') return 'paid';
  if (s === 'refunded') return 'refunded';
  return 'unpaid';
}

const DEMO_FIXTURE_ORDER: PublicOrderLookupResult = {
  orderCode: 'TM-2612-DEMO1',
  status: 'shipping',
  paymentStatus: 'paid',
  paymentMethod: 'bank_transfer',
  customerName: 'Nguyễn Minh Quân',
  shippingCity: 'TP. Hồ Chí Minh',
  subtotal: 7_340_000,
  shippingFee: 0,
  discountAmount: 734_000,
  total: 6_606_000,
  currency: 'VND',
  createdAtIso: '2026-12-06T09:15:00.000Z',
  items: [
    {
      name: 'Đèn bàn kiến trúc Lumen Bar S1',
      sku: 'TM-LM-01-BLK',
      variantLabel: 'Anodized Matte Black',
      quantity: 1,
      unitPrice: 4_890_000,
    },
    {
      name: 'Kệ màn hình nhôm Monolith Deck',
      sku: 'TM-WS-02-ALU',
      variantLabel: 'Natural Bead-Blasted Aluminum',
      quantity: 1,
      unitPrice: 2_450_000,
    },
  ],
};

function noStoreJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}

export async function GET(request: NextRequest) {
  const rawCode = request.nextUrl.searchParams.get('code') ?? '';
  const rawPhone = request.nextUrl.searchParams.get('phone') ?? '';

  const parsed = LookupQuerySchema.safeParse({
    code: rawCode,
    phone: rawPhone,
  });

  if (!parsed.success) {
    return noStoreJson({ found: false, error: 'INVALID_QUERY' }, 400);
  }

  const { code, phone } = parsed.data;
  const env = getServerEnv();

  if (env.dataSourceMode === 'mongo') {
    try {
      const order = await findPublicOrderInMongo(code, phone);
      if (!order) {
        return noStoreJson({ found: false }, 404);
      }
      return noStoreJson({ found: true, order }, 200);
    } catch {
      return noStoreJson({ found: false, error: 'UPSTREAM_UNAVAILABLE' }, 503);
    }
  }

  if (env.dataSourceMode === 'live' && env.adminApiUrl) {
    try {
      const upstreamUrl = new URL('/api/v1/public/orders/lookup', env.adminApiUrl);
      upstreamUrl.searchParams.set('code', code);
      upstreamUrl.searchParams.set('phone', phone);

      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (env.adminApiToken) {
        headers.Authorization = `Bearer ${env.adminApiToken}`;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(upstreamUrl.toString(), {
        method: 'GET',
        headers,
        cache: 'no-store',
        signal: controller.signal,
      }).finally(() => clearTimeout(timeout));

      if (res.status === 404) {
        return noStoreJson({ found: false }, 404);
      }

      if (!res.ok) {
        return noStoreJson({ found: false, error: 'UPSTREAM_UNAVAILABLE' }, 502);
      }

      const payload = (await res.json()) as Record<string, unknown>;
      const rawOrder = (payload.order ?? payload.data ?? payload) as Record<
        string,
        unknown
      >;
      if (!rawOrder || typeof rawOrder !== 'object') {
        return noStoreJson({ found: false }, 404);
      }

      const rawItems = Array.isArray(rawOrder.items) ? rawOrder.items : [];
      const normalized: PublicOrderLookupResult = {
        orderCode: String(rawOrder.code ?? rawOrder.orderCode ?? code),
        status: normalizeStatus(rawOrder.status),
        paymentStatus: normalizePaymentStatus(rawOrder.paymentStatus),
        paymentMethod:
          rawOrder.paymentMethod === 'bank_transfer' ? 'bank_transfer' : 'cod',
        customerName: String(rawOrder.customerName ?? ''),
        shippingCity: String(rawOrder.shippingCity ?? ''),
        subtotal: Number(rawOrder.subtotal ?? rawOrder.total ?? 0),
        shippingFee: Number(rawOrder.shippingFee ?? 0),
        discountAmount: Number(rawOrder.discountAmount ?? 0),
        total: Number(rawOrder.total ?? 0),
        currency: String(rawOrder.currency ?? 'VND'),
        createdAtIso: String(rawOrder.createdAt ?? new Date().toISOString()),
        items: rawItems.slice(0, 30).map((it) => {
          const item = (it ?? {}) as Record<string, unknown>;
          return {
            name: String(item.name ?? ''),
            sku: String(item.sku ?? ''),
            variantLabel: String(item.variantLabel ?? ''),
            quantity: Math.max(1, Number(item.quantity ?? 1)),
            unitPrice: Math.max(0, Number(item.unitPrice ?? item.price ?? 0)),
          };
        }),
      };

      return noStoreJson({ found: true, order: normalized }, 200);
    } catch {
      return noStoreJson({ found: false, error: 'UPSTREAM_ERROR' }, 502);
    }
  }

  if (env.dataSourceMode === 'fixture') {
    const cleanedPhone = digitsOnly(phone);
    if (
      code === DEMO_FIXTURE_ORDER.orderCode &&
      (cleanedPhone === '0901234567' || cleanedPhone === '84901234567')
    ) {
      return noStoreJson({ found: true, order: DEMO_FIXTURE_ORDER }, 200);
    }
    return noStoreJson({ found: false }, 404);
  }

  return noStoreJson({ found: false, error: 'UNCONFIGURED' }, 503);
}
