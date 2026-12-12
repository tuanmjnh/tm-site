import 'server-only';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  PublicCreateInquiryRequestSchema,
  PublicCreateInquiryResponseSchema,
  assertNoPrivatePublicFields,
  parsePublicContract,
  type PublicCreateInquiryInput,
  type PublicCreateInquiryResponse,
} from '@tuanmjnh/tm-admin-contracts/public/v1';
import { getSiteMongoDb } from '@/server/db/mongo';
import {
  ACTIVE_NOT_DELETED_FILTER,
  PRIVATE_FIELD_EXCLUSION,
  type NativeDb,
  type RawDoc,
  asId,
  asIsoDate,
  asNumber,
  asText,
  getCollectionCandidates,
  resolveCollection,
} from '@/server/db/repositories/shared';

export async function submitInquiryToMongo(
  input: PublicCreateInquiryInput,
  requestId: string
): Promise<PublicCreateInquiryResponse> {
  const validated = PublicCreateInquiryRequestSchema.parse(input);
  const db = await getSiteMongoDb(requestId);
  const collName =
    (await resolveCollection(db, ['inquiries', 'contacts', 'leads'])) ??
    'inquiries';

  const now = new Date();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const ticketCode = `TM-${now.getUTCFullYear().toString().slice(-2)}${String(
    now.getUTCMonth() + 1
  ).padStart(2, '0')}-${suffix}`;

  await db.collection(collName).insertOne({
    ticketCode,
    type: validated.type,
    customerName: validated.customerName,
    phone: validated.phone,
    email: validated.email,
    company: validated.company,
    subject: validated.subject,
    message: validated.message,
    status: 'new',
    source: 'tm-site',
    requestId,
    createdAt: now,
    updatedAt: now,
  });

  const parsed = parsePublicContract(PublicCreateInquiryResponseSchema, {
    ok: true as const,
    ticketCode,
    status: 'new' as const,
    createdAt: now.toISOString(),
  });
  assertNoPrivatePublicFields(parsed);
  return parsed;
}

export interface MongoPublicOrderResult {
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

function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('84') && digits.length >= 10) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

function mapOrderStatus(raw: unknown): MongoPublicOrderResult['status'] {
  const s = String(raw ?? '').toLowerCase();
  if (s === 'confirmed' || s === 'processing') return 'confirmed';
  if (s === 'shipping' || s === 'shipped' || s === 'in_transit') return 'shipping';
  if (s === 'delivered' || s === 'completed') return 'delivered';
  if (s === 'cancelled' || s === 'canceled') return 'cancelled';
  return 'pending';
}

function mapOrderPaymentStatus(
  raw: unknown
): MongoPublicOrderResult['paymentStatus'] {
  const s = String(raw ?? '').toLowerCase();
  if (s === 'paid' || s === 'settled') return 'paid';
  if (s === 'refunded') return 'refunded';
  return 'unpaid';
}

export async function findPublicOrderInMongo(
  orderCode: string,
  phone: string
): Promise<MongoPublicOrderResult | null> {
  const db = await getSiteMongoDb();
  const collName = await resolveCollection(db, ['orders']);
  if (!collName) return null;

  const cleanCode = orderCode.trim().toUpperCase();
  const targetPhone = normalizePhoneDigits(phone);
  if (!cleanCode || targetPhone.length < 7) return null;

  const doc = (await db.collection(collName).findOne(
    {
      $or: [{ orderCode: cleanCode }, { code: cleanCode }],
    },
    { projection: PRIVATE_FIELD_EXCLUSION }
  )) as RawDoc | null;

  if (!doc) return null;

  const shippingAddr = (doc.shippingAddress ?? {}) as RawDoc;
  const customerObj = (doc.customer ?? {}) as RawDoc;
  const candidatePhones = [
    doc.customerPhone,
    doc.phone,
    shippingAddr.phone,
    customerObj.phone,
  ]
    .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    .map(normalizePhoneDigits);

  // Strict match required before returning any order data
  if (!candidatePhones.some((p) => p === targetPhone)) {
    return null;
  }

  const rawItems = Array.isArray(doc.items) ? (doc.items as RawDoc[]) : [];
  const total = Math.max(0, asNumber(doc.total ?? doc.grandTotal, 0));

  return {
    orderCode: asText(doc.orderCode ?? doc.code, 'vi', cleanCode),
    status: mapOrderStatus(doc.status),
    paymentStatus: mapOrderPaymentStatus(doc.paymentStatus),
    paymentMethod:
      doc.paymentMethod === 'bank_transfer' ? 'bank_transfer' : 'cod',
    customerName: asText(
      doc.customerName ?? shippingAddr.fullName ?? customerObj.name,
      'vi',
      ''
    ),
    shippingCity: asText(
      doc.shippingCity ?? shippingAddr.city ?? shippingAddr.province,
      'vi',
      ''
    ),
    subtotal: Math.max(0, asNumber(doc.subtotal, total)),
    shippingFee: Math.max(0, asNumber(doc.shippingFee, 0)),
    discountAmount: Math.max(0, asNumber(doc.discountAmount, 0)),
    total,
    currency: asText(doc.currency, 'vi', 'VND'),
    createdAtIso: asIsoDate(doc.createdAt),
    items: rawItems.slice(0, 30).map((it) => ({
      name: asText(it.name ?? it.productName, 'vi', ''),
      sku: asText(it.sku, 'vi', ''),
      variantLabel: asText(it.variantLabel ?? it.variantName, 'vi', ''),
      quantity: Math.max(1, asNumber(it.quantity ?? it.qty, 1)),
      unitPrice: Math.max(0, asNumber(it.unitPrice ?? it.price, 0)),
    })),
  };
}

export interface CreatePublicOrderInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  note?: string;
  paymentMethod: 'cod' | 'bank_transfer';
  promoCode?: string;
  userId?: string;
  idempotencyKey?: string;
  items: {
    productId: string;
    sku?: string;
    variantLabel?: string;
    quantity: number;
  }[];
}

export interface OrderPreviewResult {
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  total: number;
  currency: string;
  appliedPromo: string;
  promoSource: 'promotions' | 'none';
  itemCount: number;
  items: {
    productId: string;
    name: string;
    productName: string;
    sku: string;
    variantLabel: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
}

export interface CreatedPublicOrder {
  id: string;
  orderCode: string;
  status: 'pending';
  paymentStatus: 'unpaid';
  paymentMethod: 'cod' | 'bank_transfer';
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  note: string;
  promoCode: string;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  total: number;
  currency: string;
  itemCount: number;
  createdAtIso: string;
  items: {
    productId: string;
    name: string;
    sku: string;
    variantLabel: string;
    quantity: number;
    unitPrice: number;
  }[];
}

const PUBLIC_FREE_SHIPPING_THRESHOLD = 3_000_000;
const PUBLIC_STANDARD_SHIPPING_FEE = 45_000;

async function resolvePromotionDiscountFromMongo(
  db: NativeDb,
  rawCode: string | undefined,
  subtotal: number
): Promise<{
  appliedPromo: string;
  discountAmount: number;
  freeShipping: boolean;
  promoSource: 'promotions' | 'none';
}> {
  const code = (rawCode ?? '').trim().toUpperCase();
  if (!code || subtotal <= 0) {
    return {
      appliedPromo: '',
      discountAmount: 0,
      freeShipping: false,
      promoSource: 'none',
    };
  }

  const promoCollName = await resolveCollection(
    db,
    getCollectionCandidates('promotions')
  );
  if (promoCollName) {
    const promoDoc = (await db.collection(promoCollName).findOne(
      {
        code,
        status: 'active',
        channel: { $in: ['website', 'all'] },
      },
      { projection: PRIVATE_FIELD_EXCLUSION }
    )) as RawDoc | null;

    if (promoDoc) {
      const now = Date.now();
      const startDate = promoDoc.startDate ? new Date(String(promoDoc.startDate)).getTime() : null;
      const endDate = promoDoc.endDate ? new Date(String(promoDoc.endDate)).getTime() : null;
      const withinWindow =
        (!startDate || Number.isNaN(startDate) || now >= startDate) &&
        (!endDate || Number.isNaN(endDate) || now <= endDate);

      const minOrderValue = Math.max(0, asNumber(promoDoc.minOrderValue, 0));
      const maxUses = Math.max(0, asNumber(promoDoc.maxUses, 0));
      const usedCount = Math.max(0, asNumber(promoDoc.usedCount, 0));
      const hasRemainingUses = maxUses === 0 || usedCount < maxUses;

      if (withinWindow && subtotal >= minOrderValue && hasRemainingUses) {
        const discountType = String(promoDoc.discountType ?? 'percent');
        const discountValue = Math.max(0, asNumber(promoDoc.discountValue, 0));
        const maxDiscount = Math.max(0, asNumber(promoDoc.maxDiscount, 0));

        if (discountType === 'free_shipping') {
          return {
            appliedPromo: code,
            discountAmount: 0,
            freeShipping: true,
            promoSource: 'promotions',
          };
        }

        let computed =
          discountType === 'fixed'
            ? discountValue
            : Math.round((subtotal * Math.min(100, discountValue)) / 100);
        if (maxDiscount > 0) {
          computed = Math.min(computed, maxDiscount);
        }
        computed = Math.min(subtotal, Math.max(0, computed));

        return {
          appliedPromo: code,
          discountAmount: computed,
          freeShipping: false,
          promoSource: 'promotions',
        };
      }
    }
  }

  return {
    appliedPromo: '',
    discountAmount: 0,
    freeShipping: false,
    promoSource: 'none',
  };
}

export async function previewPublicOrderInMongo(
  items: CreatePublicOrderInput['items'],
  promoCode?: string,
  requestId = 'order-preview'
): Promise<OrderPreviewResult> {
  const db = await getSiteMongoDb(requestId);
  const productsCollName = await resolveCollection(
    db,
    getCollectionCandidates('products')
  );
  if (!productsCollName) {
    throw new Error('PRODUCTS_COLLECTION_UNAVAILABLE');
  }

  const productIds = Array.from(
    new Set(items.map((it) => it.productId.trim()).filter(Boolean))
  );
  const objectIdCandidates: mongoose.Types.ObjectId[] = [];
  for (const id of productIds) {
    if (mongoose.Types.ObjectId.isValid(id)) {
      objectIdCandidates.push(new mongoose.Types.ObjectId(id));
    }
  }

  const idOrClauses: Record<string, unknown>[] = [{ id: { $in: productIds } }];
  if (objectIdCandidates.length > 0) {
    idOrClauses.push({ _id: { $in: objectIdCandidates } });
  }

  const productDocs = (await db
    .collection(productsCollName)
    .find(
      {
        $and: [ACTIVE_NOT_DELETED_FILTER, { $or: idOrClauses }],
      },
      { projection: PRIVATE_FIELD_EXCLUSION }
    )
    .toArray()) as RawDoc[];

  const productById = new Map<string, RawDoc>();
  for (const doc of productDocs) {
    const idStr = asId(doc._id ?? doc.id);
    if (idStr) productById.set(idStr, doc);
  }

  const resolvedItems: OrderPreviewResult['items'] = [];
  for (const line of items) {
    const doc = productById.get(line.productId.trim());
    if (!doc) {
      throw new Error(`PRODUCT_NOT_FOUND:${line.productId}`);
    }

    const quantity = Math.max(1, Math.min(99, Math.floor(line.quantity)));
    const basePrice = Math.max(
      0,
      asNumber(doc.salePrice ?? doc.price ?? doc.sellingPrice, 0)
    );
    const productName = asText(doc.name ?? doc.title, 'vi', 'Product');
    const baseSku = asText(doc.sku, 'vi', '');

    let unitPrice = basePrice;
    let resolvedSku = baseSku;
    let resolvedVariant = (line.variantLabel ?? '').trim().slice(0, 120);

    if (Array.isArray(doc.variants) && doc.variants.length > 0 && line.sku) {
      const targetSku = line.sku.trim();
      const matchedVariant = (doc.variants as RawDoc[]).find(
        (v) => asText(v.sku, 'vi', '') === targetSku
      );
      if (matchedVariant) {
        const vPrice = Math.max(
          0,
          asNumber(matchedVariant.price ?? matchedVariant.salePrice, basePrice)
        );
        unitPrice = vPrice;
        resolvedSku = asText(matchedVariant.sku, 'vi', targetSku);
        resolvedVariant =
          asText(
            matchedVariant.label ?? matchedVariant.name,
            'vi',
            resolvedVariant
          ) || resolvedVariant;
      }
    }

    if (unitPrice <= 0) {
      throw new Error(`PRODUCT_QUOTE_ONLY:${line.productId}`);
    }

    const lineTotal = unitPrice * quantity;
    resolvedItems.push({
      productId: asId(doc._id ?? doc.id),
      name: productName,
      productName,
      sku: resolvedSku,
      variantLabel: resolvedVariant,
      quantity,
      unitPrice,
      lineTotal,
    });
  }

  if (resolvedItems.length === 0) {
    throw new Error('EMPTY_ORDER_ITEMS');
  }

  const subtotal = resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const promoResult = await resolvePromotionDiscountFromMongo(
    db,
    promoCode,
    subtotal
  );
  const shippingFee =
    promoResult.freeShipping ||
    subtotal - promoResult.discountAmount >= PUBLIC_FREE_SHIPPING_THRESHOLD
      ? 0
      : PUBLIC_STANDARD_SHIPPING_FEE;
  const total = Math.max(0, subtotal - promoResult.discountAmount + shippingFee);
  const itemCount = resolvedItems.reduce((sum, item) => sum + item.quantity, 0);

  return {
    subtotal,
    discountAmount: promoResult.discountAmount,
    shippingFee,
    total,
    currency: 'VND',
    appliedPromo: promoResult.appliedPromo,
    promoSource: promoResult.promoSource,
    itemCount,
    items: resolvedItems,
  };
}

export async function createPublicOrderInMongo(
  input: CreatePublicOrderInput,
  requestId: string
): Promise<CreatedPublicOrder> {
  const db = await getSiteMongoDb(requestId);
  const ordersCollName =
    (await resolveCollection(db, getCollectionCandidates('orders'))) ?? 'orders';

  const cleanIdempotencyKey = input.idempotencyKey?.trim().slice(0, 128) || '';

  // Idempotency guard: avoid duplicate orders on retries or double-clicks
  if (cleanIdempotencyKey) {
    const existing = (await db
      .collection(ordersCollName)
      .findOne({ idempotencyKey: cleanIdempotencyKey })) as RawDoc | null;
    if (existing) {
      const existingItems = Array.isArray(existing.items)
        ? (existing.items as RawDoc[])
        : [];
      const shippingObj = (existing.shippingAddress ?? {}) as RawDoc;
      return {
        id: asId(existing._id ?? existing.id) || asText(existing.orderCode, 'vi'),
        orderCode: asText(existing.orderCode ?? existing.code, 'vi'),
        status: 'pending',
        paymentStatus: 'unpaid',
        paymentMethod:
          existing.paymentMethod === 'bank_transfer' ? 'bank_transfer' : 'cod',
        customerName: asText(existing.customerName, 'vi'),
        customerEmail: asText(existing.customerEmail, 'vi'),
        customerPhone: asText(existing.customerPhone, 'vi'),
        shippingAddress: asText(shippingObj.address ?? existing.shippingAddress, 'vi'),
        shippingCity: asText(existing.shippingCity ?? shippingObj.city, 'vi'),
        note: asText(existing.note, 'vi'),
        promoCode: asText(existing.promoCode, 'vi'),
        subtotal: Math.max(0, asNumber(existing.subtotal, 0)),
        shippingFee: Math.max(0, asNumber(existing.shippingFee, 0)),
        discountAmount: Math.max(
          0,
          asNumber(existing.discountAmount ?? existing.discount, 0)
        ),
        total: Math.max(0, asNumber(existing.total ?? existing.grandTotal, 0)),
        currency: asText(existing.currency, 'vi', 'VND'),
        itemCount: Math.max(1, asNumber(existing.itemCount, existingItems.length)),
        createdAtIso: asIsoDate(existing.createdAt),
        items: existingItems.map((it) => ({
          productId: asId(it.productId),
          name: asText(it.productName ?? it.name, 'vi'),
          sku: asText(it.sku, 'vi'),
          variantLabel: asText(it.variantLabel, 'vi'),
          quantity: Math.max(1, asNumber(it.quantity, 1)),
          unitPrice: Math.max(0, asNumber(it.unitPrice, 0)),
        })),
      };
    }
  }

  // Authoritative server-side price & promotion calculation
  const preview = await previewPublicOrderInMongo(
    input.items,
    input.promoCode,
    requestId
  );

  const now = new Date();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const orderCode = `TM-${now.getUTCFullYear().toString().slice(-2)}${String(
    now.getUTCMonth() + 1
  ).padStart(2, '0')}-${suffix}`;

  // Converged document shape matching both OrderAdminDocSchema and OrderSiteCompatDocSchema
  const insertResult = await db.collection(ordersCollName).insertOne({
    orderCode,
    code: orderCode,
    channel: 'website',
    status: 'pending',
    paymentStatus: 'unpaid',
    paidAmount: 0,
    paymentMethod: input.paymentMethod,
    customerName: input.customerName.trim().slice(0, 120),
    customerEmail: input.customerEmail.trim().slice(0, 160),
    customerPhone: input.customerPhone.trim().slice(0, 30),
    phone: normalizePhoneDigits(input.customerPhone),
    shippingAddress: {
      fullName: input.customerName.trim().slice(0, 120),
      phone: input.customerPhone.trim().slice(0, 30),
      address: input.shippingAddress.trim().slice(0, 240),
      city: input.shippingCity.trim().slice(0, 80),
    },
    shippingCity: input.shippingCity.trim().slice(0, 80),
    note: (input.note ?? '').trim().slice(0, 500),
    promoCode: preview.appliedPromo,
    subtotal: preview.subtotal,
    discount: preview.discountAmount,
    discountAmount: preview.discountAmount,
    shippingFee: preview.shippingFee,
    total: preview.total,
    grandTotal: preview.total,
    currency: preview.currency,
    itemCount: preview.itemCount,
    items: preview.items,
    userId: (input.userId ?? 'guest').trim().slice(0, 128),
    source: 'tm-site',
    ...(cleanIdempotencyKey ? { idempotencyKey: cleanIdempotencyKey } : {}),
    requestId,
    createdAt: now,
    updatedAt: now,
  });

  const created: CreatedPublicOrder = {
    id: asId(insertResult.insertedId) || orderCode,
    orderCode,
    status: 'pending',
    paymentStatus: 'unpaid',
    paymentMethod: input.paymentMethod,
    customerName: input.customerName.trim().slice(0, 120),
    customerEmail: input.customerEmail.trim().slice(0, 160),
    customerPhone: input.customerPhone.trim().slice(0, 30),
    shippingAddress: input.shippingAddress.trim().slice(0, 240),
    shippingCity: input.shippingCity.trim().slice(0, 80),
    note: (input.note ?? '').trim().slice(0, 500),
    promoCode: preview.appliedPromo,
    subtotal: preview.subtotal,
    shippingFee: preview.shippingFee,
    discountAmount: preview.discountAmount,
    total: preview.total,
    currency: preview.currency,
    itemCount: preview.itemCount,
    createdAtIso: now.toISOString(),
    items: preview.items.map((it) => ({
      productId: it.productId,
      name: it.name,
      sku: it.sku,
      variantLabel: it.variantLabel,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
    })),
  };

  assertNoPrivatePublicFields(created);
  return created;
}
