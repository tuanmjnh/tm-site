export const MAX_CART_ITEM_QTY = 99;
export const LOW_STOCK_THRESHOLD = 5;

export type StockFieldName = 'stock' | 'quantity';

export interface TrackedStockInfo {
  field: StockFieldName;
  value: number;
}

export interface StockConflictItem {
  productId: string;
  sku: string;
  productName: string;
  variantLabel: string;
  requested: number;
  available: number;
}

export type StockConflictCode = 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK';

export class StockConflictError extends Error {
  readonly code: StockConflictCode;
  readonly httpStatus = 409;
  readonly item: StockConflictItem;

  constructor(item: StockConflictItem, code?: StockConflictCode, message?: string) {
    const resolvedCode: StockConflictCode =
      code ?? (item.available <= 0 ? 'OUT_OF_STOCK' : 'INSUFFICIENT_STOCK');
    super(message ?? buildStockConflictMessage(item, 'vi'));
    this.name = 'StockConflictError';
    this.code = resolvedCode;
    this.item = item;
  }
}

/**
 * Extracts a finite numeric stock value and its persisted field name (`stock` or `quantity`).
 * Returns `null` when the document does not track numeric stock (unlimited/untracked).
 */
export function extractStockField(
  doc: Record<string, unknown> | null | undefined
): TrackedStockInfo | null {
  if (!doc || typeof doc !== 'object') return null;

  for (const field of ['stock', 'quantity'] as const) {
    const raw = doc[field];
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return { field, value: Math.max(0, Math.floor(raw)) };
    }
  }
  return null;
}

export function normalizeMaxOrderQuantity(
  stock?: number | null,
  hardCap = MAX_CART_ITEM_QTY
): number {
  const safeCap = Math.max(1, Math.floor(hardCap));
  if (typeof stock !== 'number' || !Number.isFinite(stock)) {
    return safeCap;
  }
  return Math.max(0, Math.min(safeCap, Math.floor(stock)));
}

export function computeCartAddQuantity(params: {
  currentQty: number;
  addQty: number;
  maxStock?: number | null;
  hardCap?: number;
}): {
  nextQty: number;
  maxAllowed: number;
  clamped: boolean;
  blocked: boolean;
} {
  const safeCurrent = Math.max(0, Math.floor(params.currentQty));
  const safeAdd = Math.max(1, Math.floor(params.addQty));
  const maxAllowed = normalizeMaxOrderQuantity(
    params.maxStock,
    params.hardCap ?? MAX_CART_ITEM_QTY
  );

  if (maxAllowed <= 0) {
    return {
      nextQty: 0,
      maxAllowed: 0,
      clamped: false,
      blocked: true,
    };
  }

  const desired = safeCurrent + safeAdd;
  if (desired > maxAllowed) {
    return {
      nextQty: maxAllowed,
      maxAllowed,
      clamped: true,
      blocked: safeCurrent >= maxAllowed,
    };
  }

  return {
    nextQty: desired,
    maxAllowed,
    clamped: false,
    blocked: false,
  };
}

export interface AggregatedOrderLine {
  productId: string;
  sku: string;
  variantLabel: string;
  quantity: number;
}

/**
 * Merges duplicate lines targeting the exact same `(productId, sku)` so crafted
 * payloads with split lines cannot bypass per-item stock checks.
 */
export function aggregateReservationLines(
  lines: readonly AggregatedOrderLine[]
): AggregatedOrderLine[] {
  const map = new Map<string, AggregatedOrderLine>();
  for (const line of lines) {
    const productId = line.productId.trim();
    const sku = (line.sku ?? '').trim();
    const key = `${productId}::${sku}`;
    const qty = Math.max(1, Math.min(MAX_CART_ITEM_QTY, Math.floor(line.quantity)));
    const existing = map.get(key);
    if (existing) {
      existing.quantity = Math.min(MAX_CART_ITEM_QTY, existing.quantity + qty);
      if (!existing.variantLabel && line.variantLabel) {
        existing.variantLabel = line.variantLabel;
      }
    } else {
      map.set(key, {
        productId,
        sku,
        variantLabel: (line.variantLabel ?? '').trim(),
        quantity: qty,
      });
    }
  }
  return Array.from(map.values());
}

export function buildStockConflictMessage(
  item: Pick<StockConflictItem, 'productName' | 'variantLabel' | 'requested' | 'available'>,
  locale: 'vi' | 'en' = 'vi'
): string {
  const label = item.variantLabel
    ? `${item.productName} (${item.variantLabel})`
    : item.productName;

  if (item.available <= 0) {
    return locale === 'en'
      ? `${label} just sold out. Please remove it from your cart to continue.`
      : `${label} vừa hết hàng. Vui lòng xóa khỏi giỏ hàng để tiếp tục đặt đơn.`;
  }

  return locale === 'en'
    ? `Only ${item.available} left in stock for ${label} (requested ${item.requested}).`
    : `${label} chỉ còn ${item.available} sản phẩm trong kho (bạn đang đặt ${item.requested}).`;
}
