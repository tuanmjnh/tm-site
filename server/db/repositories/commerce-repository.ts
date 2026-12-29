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
  isPromoDocCurrentlyValid,
  resolveCollection,
  resolveStorefrontCommerceConfig,
} from '@/server/db/repositories/shared';
import { CACHE_TAGS } from '@/lib/cache/policy';
import { invalidateServerTtlCacheByTags } from '@/lib/cache/server-memory-cache';
import {
  LOW_STOCK_THRESHOLD,
  StockConflictError,
  aggregateReservationLines,
  extractStockField,
  type StockFieldName,
} from '@/lib/commerce/inventory';

export { StockConflictError };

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
  hasStockIssue: boolean;
  items: {
    productId: string;
    name: string;
    productName: string;
    sku: string;
    variantLabel: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    availableStock?: number;
    stockStatus: 'in_stock' | 'low_stock' | 'insufficient' | 'out_of_stock';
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
        ...ACTIVE_NOT_DELETED_FILTER,
        code,
        status: 'active',
        channel: { $in: ['website', 'all'] },
      },
      { projection: PRIVATE_FIELD_EXCLUSION }
    )) as RawDoc | null;

    if (promoDoc) {
      const minOrderValue = Math.max(0, asNumber(promoDoc.minOrderValue, 0));

      if (isPromoDocCurrentlyValid(promoDoc) && subtotal >= minOrderValue) {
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

  const requestedTotalsByKey = new Map<string, number>();
  for (const agg of aggregateReservationLines(
    items.map((l) => ({
      productId: l.productId,
      sku: l.sku ?? '',
      variantLabel: l.variantLabel ?? '',
      quantity: l.quantity,
    }))
  )) {
    requestedTotalsByKey.set(`${agg.productId}::${agg.sku}`, agg.quantity);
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
    let matchedVariant: RawDoc | undefined;

    if (Array.isArray(doc.variants) && doc.variants.length > 0 && line.sku) {
      const targetSku = line.sku.trim();
      matchedVariant = (doc.variants as RawDoc[]).find(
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

    const variantStock = extractStockField(matchedVariant);
    const productStock = extractStockField(doc);
    const effectiveStock = variantStock ?? productStock;
    const rawStatus = String(doc.status ?? '').toLowerCase();
    const aggregateRequested =
      requestedTotalsByKey.get(`${line.productId.trim()}::${(line.sku ?? '').trim()}`) ??
      quantity;

    let stockStatus: OrderPreviewResult['items'][number]['stockStatus'] = 'in_stock';
    let availableStock: number | undefined;

    if (rawStatus === 'out_of_stock' || (matchedVariant && matchedVariant.inStock === false && (!variantStock || variantStock.value <= 0))) {
      stockStatus = 'out_of_stock';
      availableStock = 0;
    } else if (effectiveStock !== null) {
      availableStock = effectiveStock.value;
      if (effectiveStock.value <= 0) {
        stockStatus = 'out_of_stock';
      } else if (aggregateRequested > effectiveStock.value) {
        stockStatus = 'insufficient';
      } else if (effectiveStock.value <= LOW_STOCK_THRESHOLD) {
        stockStatus = 'low_stock';
      }
    } else if (doc.inStock === false) {
      stockStatus = 'out_of_stock';
      availableStock = 0;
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
      ...(typeof availableStock === 'number' ? { availableStock } : {}),
      stockStatus,
    });
  }

  if (resolvedItems.length === 0) {
    throw new Error('EMPTY_ORDER_ITEMS');
  }

  const hasStockIssue = resolvedItems.some(
    (it) => it.stockStatus === 'out_of_stock' || it.stockStatus === 'insufficient'
  );
  const subtotal = resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const [promoResult, commerce] = await Promise.all([
    resolvePromotionDiscountFromMongo(db, promoCode, subtotal),
    resolveStorefrontCommerceConfig(db),
  ]);
  const netSubtotal = Math.max(0, subtotal - promoResult.discountAmount);
  const qualifiesFreeShipping =
    promoResult.freeShipping ||
    (typeof commerce.freeShippingThreshold === 'number' &&
      commerce.freeShippingThreshold > 0 &&
      netSubtotal >= commerce.freeShippingThreshold);
  const shippingFee = qualifiesFreeShipping ? 0 : commerce.standardShippingFee;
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
    hasStockIssue,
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

  // Authoritative server-side price, promotion & initial stock check
  const preview = await previewPublicOrderInMongo(
    input.items,
    input.promoCode,
    requestId
  );

  // Fast-fail if any item is already known to be out of stock or short before touching inventory
  const earlyConflict = preview.items.find(
    (it) => it.stockStatus === 'out_of_stock' || it.stockStatus === 'insufficient'
  );
  if (earlyConflict) {
    throw new StockConflictError({
      productId: earlyConflict.productId,
      sku: earlyConflict.sku,
      productName: earlyConflict.productName,
      variantLabel: earlyConflict.variantLabel,
      requested: earlyConflict.quantity,
      available: earlyConflict.availableStock ?? 0,
    });
  }

  const productsCollName = await resolveCollection(
    db,
    getCollectionCandidates('products')
  );
  if (!productsCollName) {
    throw new Error('PRODUCTS_COLLECTION_UNAVAILABLE');
  }
  const productsColl = db.collection(productsCollName);

  // Aggregate duplicate (productId, sku) lines so split rows cannot bypass stock >= qty
  const aggregatedLines = aggregateReservationLines(
    preview.items.map((it) => ({
      productId: it.productId,
      sku: it.sku,
      variantLabel: it.variantLabel,
      quantity: it.quantity,
    }))
  );

  interface StockReservationRecord {
    docFilter: Record<string, unknown>;
    kind: 'product' | 'variant';
    sku: string;
    field: StockFieldName;
    quantity: number;
    flippedOutOfStock: boolean;
    slugs: string[];
  }

  const reservations: StockReservationRecord[] = [];
  const affectedSlugs = new Set<string>();

  async function rollbackReservations() {
    for (let i = reservations.length - 1; i >= 0; i -= 1) {
      const r = reservations[i];
      try {
        if (r.kind === 'variant') {
          await productsColl.updateOne(
            { ...r.docFilter, 'variants.sku': r.sku },
            {
              $inc: { [`variants.$.${r.field}`]: r.quantity },
              ...(r.flippedOutOfStock ? { $set: { 'variants.$.inStock': true } } : {}),
            }
          );
        } else {
          await productsColl.updateOne(r.docFilter, {
            $inc: { [r.field]: r.quantity },
          });
          if (r.flippedOutOfStock) {
            await productsColl.updateOne(
              { ...r.docFilter, [r.field]: { $gt: 0 }, status: 'out_of_stock' },
              { $set: { status: 'active', inStock: true } }
            );
          }
        }
      } catch {
        // Best-effort rollback for prior reservations; never mask the original conflict
      }
    }
  }

  const now = new Date();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const orderCode = `TM-${now.getUTCFullYear().toString().slice(-2)}${String(
    now.getUTCMonth() + 1
  ).padStart(2, '0')}-${suffix}`;

  try {
    // Atomic conditional stock reservation per aggregated line
    for (const line of aggregatedLines) {
      const idFilter: Record<string, unknown> = mongoose.Types.ObjectId.isValid(
        line.productId
      )
        ? { _id: new mongoose.Types.ObjectId(line.productId) }
        : { id: line.productId };

      const doc = (await productsColl.findOne(
        { $and: [ACTIVE_NOT_DELETED_FILTER, idFilter] },
        { projection: PRIVATE_FIELD_EXCLUSION }
      )) as RawDoc | null;

      const previewLine = preview.items.find(
        (it) => it.productId === line.productId && it.sku === line.sku
      );
      const productName =
        previewLine?.productName ?? asText(doc?.name ?? doc?.title, 'vi', 'Product');

      if (!doc) {
        throw new StockConflictError({
          productId: line.productId,
          sku: line.sku,
          productName,
          variantLabel: line.variantLabel,
          requested: line.quantity,
          available: 0,
        });
      }

      const rawSlug = doc.slug;
      const lineSlugs: string[] = [];
      if (typeof rawSlug === 'string' && rawSlug.trim()) {
        lineSlugs.push(rawSlug.trim());
      } else if (rawSlug && typeof rawSlug === 'object') {
        const sObj = rawSlug as RawDoc;
        if (typeof sObj.vi === 'string' && sObj.vi.trim()) lineSlugs.push(sObj.vi.trim());
        if (typeof sObj.en === 'string' && sObj.en.trim()) lineSlugs.push(sObj.en.trim());
      }

      const matchedVariant =
        Array.isArray(doc.variants) && line.sku
          ? (doc.variants as RawDoc[]).find(
              (v) => asText(v.sku, 'vi', '') === line.sku
            )
          : undefined;

      const variantStock = extractStockField(matchedVariant);
      const productStock = extractStockField(doc);

      if (matchedVariant && variantStock !== null) {
        const updated = (await productsColl.findOneAndUpdate(
          {
            $and: [
              ACTIVE_NOT_DELETED_FILTER,
              idFilter,
              {
                status: { $ne: 'out_of_stock' },
                variants: {
                  $elemMatch: {
                    sku: line.sku,
                    [variantStock.field]: { $gte: line.quantity },
                  },
                },
              },
            ],
          },
          { $inc: { [`variants.$.${variantStock.field}`]: -line.quantity } },
          { returnDocument: 'after' }
        )) as RawDoc | null;

        if (!updated) {
          const fresh = (await productsColl.findOne(idFilter)) as RawDoc | null;
          const freshVariant =
            fresh && Array.isArray(fresh.variants)
              ? (fresh.variants as RawDoc[]).find(
                  (v) => asText(v.sku, 'vi', '') === line.sku
                )
              : undefined;
          const freshStock = extractStockField(freshVariant)?.value ?? 0;
          throw new StockConflictError({
            productId: line.productId,
            sku: line.sku,
            productName,
            variantLabel: line.variantLabel,
            requested: line.quantity,
            available: freshStock,
          });
        }

        const updatedVariant = Array.isArray(updated.variants)
          ? (updated.variants as RawDoc[]).find(
              (v) => asText(v.sku, 'vi', '') === line.sku
            )
          : undefined;
        const remainingVariantStock = extractStockField(updatedVariant)?.value ?? 0;
        let flippedOutOfStock = false;
        if (remainingVariantStock <= 0) {
          flippedOutOfStock = true;
          await productsColl.updateOne(
            {
              ...idFilter,
              variants: {
                $elemMatch: {
                  sku: line.sku,
                  [variantStock.field]: { $lte: 0 },
                },
              },
            },
            { $set: { 'variants.$.inStock': false } }
          );
        }

        for (const s of lineSlugs) affectedSlugs.add(s);
        reservations.push({
          docFilter: idFilter,
          kind: 'variant',
          sku: line.sku,
          field: variantStock.field,
          quantity: line.quantity,
          flippedOutOfStock,
          slugs: lineSlugs,
        });
      } else if (productStock !== null) {
        const updated = (await productsColl.findOneAndUpdate(
          {
            $and: [
              ACTIVE_NOT_DELETED_FILTER,
              idFilter,
              {
                status: { $ne: 'out_of_stock' },
                [productStock.field]: { $gte: line.quantity },
              },
            ],
          },
          { $inc: { [productStock.field]: -line.quantity } },
          { returnDocument: 'after' }
        )) as RawDoc | null;

        if (!updated) {
          const fresh = (await productsColl.findOne(idFilter)) as RawDoc | null;
          const freshStatus = String(fresh?.status ?? '').toLowerCase();
          const freshStock =
            freshStatus === 'out_of_stock'
              ? 0
              : extractStockField(fresh)?.value ?? 0;
          throw new StockConflictError({
            productId: line.productId,
            sku: line.sku,
            productName,
            variantLabel: line.variantLabel,
            requested: line.quantity,
            available: freshStock,
          });
        }

        const remainingStock = extractStockField(updated)?.value ?? 0;
        let flippedOutOfStock = false;
        if (remainingStock <= 0) {
          flippedOutOfStock = true;
          await productsColl.updateOne(
            { ...idFilter, [productStock.field]: { $lte: 0 } },
            { $set: { status: 'out_of_stock', inStock: false } }
          );
        }

        for (const s of lineSlugs) affectedSlugs.add(s);
        reservations.push({
          docFilter: idFilter,
          kind: 'product',
          sku: line.sku,
          field: productStock.field,
          quantity: line.quantity,
          flippedOutOfStock,
          slugs: lineSlugs,
        });
      }
    }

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
      items: preview.items.map((it) => ({
        productId: it.productId,
        name: it.name,
        productName: it.productName,
        sku: it.sku,
        variantLabel: it.variantLabel,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        lineTotal: it.lineTotal,
      })),
      userId: (input.userId ?? 'guest').trim().slice(0, 128),
      source: 'tm-site',
      ...(cleanIdempotencyKey ? { idempotencyKey: cleanIdempotencyKey } : {}),
      requestId,
      createdAt: now,
      updatedAt: now,
    });

    if (reservations.length > 0) {
      invalidateServerTtlCacheByTags([
        CACHE_TAGS.products,
        ...Array.from(affectedSlugs).map((s) => CACHE_TAGS.product(s)),
      ]);
    }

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
  } catch (err) {
    if (reservations.length > 0) {
      await rollbackReservations();
    }
    throw err;
  }
}
