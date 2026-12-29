'use client';

import * as React from 'react';
import { toast } from 'sonner';
import type { PublicBootstrapDTO } from '@/lib/api/schemas';
import { useFirebaseAuth } from '@/components/firebase/firebase-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import {
  buildStockConflictMessage,
  computeCartAddQuantity,
  normalizeMaxOrderQuantity,
  type StockConflictItem,
} from '@/lib/commerce/inventory';

export interface CartItem {
  id: string;
  productId: string;
  slug: string;
  sku: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  thumbnailUrl: string;
  categoryName: string;
  maxStock?: number;
}

export interface WishlistItem {
  productId: string;
  slug: string;
  name: string;
  price: number;
  thumbnailUrl: string;
  categoryName: string;
}

export interface OrderSummaryItem {
  productId: string;
  name: string;
  sku: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
}

export interface CustomerOrder {
  id: string;
  orderCode: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  note: string;
  paymentMethod: 'cod' | 'bank_transfer';
  status: 'pending' | 'confirmed' | 'shipping' | 'delivered' | 'cancelled';
  promoCode: string;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  total: number;
  itemCount: number;
  itemsSummary: OrderSummaryItem[];
  createdAtIso: string;
}

const GUEST_CART_KEY = 'tm-site-cart-v1';
const GUEST_WISHLIST_KEY = 'tm-site-wishlist-v1';
const GUEST_ORDERS_KEY = 'tm-site-guest-orders-v1';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || 'item_default';
}

function sanitizeSlug(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 160);
  return cleaned || 'product';
}

function sanitizeText(raw: string, max: number): string {
  return raw.trim().slice(0, max);
}

function makeCartItemId(productId: string, sku: string): string {
  return sanitizeId(`${productId}_${sku || 'std'}`);
}

export interface ServerOrderPreviewItem {
  productId: string;
  sku: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  availableStock?: number;
  stockStatus?: 'in_stock' | 'low_stock' | 'insufficient' | 'out_of_stock';
}

export interface ServerOrderPreview {
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  total: number;
  currency: string;
  appliedPromo: string;
  promoSource: 'promotions' | 'none';
  itemCount: number;
  hasStockIssue?: boolean;
  items?: ServerOrderPreviewItem[];
}

export class OrderApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly item?: StockConflictItem;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    item?: StockConflictItem;
  }) {
    super(params.message);
    this.name = 'OrderApiError';
    this.status = params.status;
    this.code = params.code;
    this.item = params.item;
  }
}

interface CartContextValue {
  items: CartItem[];
  wishlist: WishlistItem[];
  orders: CustomerOrder[];
  ordersLoading: boolean;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  wishlistOpen: boolean;
  setWishlistOpen: (open: boolean) => void;
  promoCode: string;
  subtotal: number;
  shippingFee: number;
  freeShippingThreshold: number | null;
  standardShippingFee: number;
  discountAmount: number;
  total: number;
  totalCount: number;
  previewLoading: boolean;
  addItem: (
    item: Omit<CartItem, 'id' | 'quantity'>,
    qty?: number,
    options?: { openDrawer?: boolean }
  ) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  syncItemStock: (productId: string, sku: string, available: number) => void;
  clearCart: () => Promise<void>;
  applyPromo: (code: string) => Promise<boolean>;
  removePromo: () => void;
  syncServerPreview: () => Promise<ServerOrderPreview | null>;
  serverPreview: ServerOrderPreview | null;
  toggleWishlist: (item: WishlistItem) => Promise<void>;
  clearWishlist: () => Promise<void>;
  isWishlisted: (productId: string) => boolean;
  placeOrder: (input: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: string;
    shippingCity: string;
    note?: string;
    paymentMethod: 'cod' | 'bank_transfer';
    idempotencyKey?: string;
  }) => Promise<CustomerOrder>;
  cancelOrder: (orderId: string) => Promise<void>;
  refreshOrders: () => Promise<void>;
}

const CartContext = React.createContext<CartContextValue | null>(null);

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function CartProvider({
  children,
  initialCommerceConfig,
}: {
  children: React.ReactNode;
  initialCommerceConfig?: PublicBootstrapDTO['commerce'];
}) {
  const { locale, dict } = useLocale();
  const { user } = useFirebaseAuth();
  const [items, setItems] = React.useState<CartItem[]>([]);
  const [wishlist, setWishlist] = React.useState<WishlistItem[]>([]);
  const wishlistRef = React.useRef<WishlistItem[]>(wishlist);
  React.useEffect(() => {
    wishlistRef.current = wishlist;
  }, [wishlist]);
  const [orders, setOrders] = React.useState<CustomerOrder[]>([]);
  const [ordersLoading] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [wishlistOpen, setWishlistOpen] = React.useState(false);
  const [promoCode, setPromoCode] = React.useState('');
  const [serverPreview, setServerPreview] =
    React.useState<ServerOrderPreview | null>(null);
  const [previewLoading, setPreviewLoading] = React.useState(false);

  const uid = user?.uid ?? null;

  const freeShippingThreshold =
    typeof initialCommerceConfig?.freeShippingThreshold === 'number' &&
    initialCommerceConfig.freeShippingThreshold > 0
      ? initialCommerceConfig.freeShippingThreshold
      : null;
  const standardShippingFee = Math.max(
    0,
    initialCommerceConfig?.standardShippingFee ?? 0
  );

  const refreshOrders = React.useCallback(async () => {
    setOrders(readLocalJson<CustomerOrder[]>(GUEST_ORDERS_KEY, []));
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setItems(readLocalJson<CartItem[]>(GUEST_CART_KEY, []));
      setWishlist(readLocalJson<WishlistItem[]>(GUEST_WISHLIST_KEY, []));
      setOrders(readLocalJson<CustomerOrder[]>(GUEST_ORDERS_KEY, []));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const localSubtotal = React.useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [items]
  );

  const totalCount = React.useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal =
    serverPreview && serverPreview.itemCount === totalCount
      ? serverPreview.subtotal
      : localSubtotal;

  const discountAmount = React.useMemo(() => {
    if (serverPreview && serverPreview.itemCount === totalCount) {
      return serverPreview.discountAmount;
    }
    return 0;
  }, [serverPreview, totalCount]);

  const shippingFee = React.useMemo(() => {
    if (subtotal === 0) return 0;
    if (serverPreview && serverPreview.itemCount === totalCount) {
      return serverPreview.shippingFee;
    }
    if (
      freeShippingThreshold !== null &&
      subtotal - discountAmount >= freeShippingThreshold
    ) {
      return 0;
    }
    return standardShippingFee;
  }, [
    serverPreview,
    totalCount,
    subtotal,
    discountAmount,
    freeShippingThreshold,
    standardShippingFee,
  ]);

  const total =
    serverPreview && serverPreview.itemCount === totalCount
      ? serverPreview.total
      : Math.max(0, subtotal - discountAmount + shippingFee);

  const fetchServerPreview = React.useCallback(
    async (
      targetItems: CartItem[],
      targetPromo: string
    ): Promise<ServerOrderPreview | null> => {
      if (targetItems.length === 0) {
        setServerPreview(null);
        return null;
      }
      setPreviewLoading(true);
      try {
        const res = await fetch('/api/v1/public/orders/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({
            promoCode: sanitizeText(targetPromo, 32),
            items: targetItems.slice(0, 25).map((i) => ({
              productId: i.productId,
              sku: i.sku,
              variantLabel: i.variantLabel,
              quantity: i.quantity,
            })),
          }),
        });
        const payload = (await res.json().catch(() => null)) as {
          ok?: boolean;
          preview?: ServerOrderPreview;
        } | null;
        if (!res.ok || !payload?.ok || !payload.preview) {
          return null;
        }
        setServerPreview(payload.preview);
        // Keep local item maxStock aligned with authoritative server stock
        if (Array.isArray(payload.preview.items) && payload.preview.items.length > 0) {
          const stockMap = new Map<string, number>();
          for (const pit of payload.preview.items) {
            if (typeof pit.availableStock === 'number' && Number.isFinite(pit.availableStock)) {
              stockMap.set(makeCartItemId(pit.productId, pit.sku), Math.max(0, Math.floor(pit.availableStock)));
            }
          }
          if (stockMap.size > 0) {
            setItems((prev) => {
              let changed = false;
              const next = prev.map((it) => {
                const liveStock = stockMap.get(it.id);
                if (liveStock === undefined || it.maxStock === liveStock) return it;
                changed = true;
                return { ...it, maxStock: liveStock };
              });
              if (changed) writeLocalJson(GUEST_CART_KEY, next);
              return changed ? next : prev;
            });
          }
        }
        return payload.preview;
      } catch {
        return null;
      } finally {
        setPreviewLoading(false);
      }
    },
    []
  );

  const syncServerPreview = React.useCallback(
    () => fetchServerPreview(items, promoCode),
    [fetchServerPreview, items, promoCode]
  );

  const itemsRef = React.useRef<CartItem[]>(items);
  React.useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const addItem = React.useCallback(
    async (
      rawItem: Omit<CartItem, 'id' | 'quantity'>,
      qty = 1,
      options?: { openDrawer?: boolean }
    ) => {
      const safeQty = Math.max(1, Math.min(99, Math.floor(qty)));
      const itemId = makeCartItemId(rawItem.productId, rawItem.sku);
      const incomingMax =
        typeof rawItem.maxStock === 'number' && Number.isFinite(rawItem.maxStock)
          ? Math.max(0, Math.floor(rawItem.maxStock))
          : undefined;

      const prev = itemsRef.current;
      const existing = prev.find((i) => i.id === itemId);
      const resolvedMax = incomingMax ?? existing?.maxStock;
      const calc = computeCartAddQuantity({
        currentQty: existing?.quantity ?? 0,
        addQty: safeQty,
        maxStock: resolvedMax,
      });

      if (calc.maxAllowed <= 0) {
        toast.error(
          locale === 'en'
            ? `${rawItem.name} is currently out of stock.`
            : `${rawItem.name} hiện đã hết hàng.`
        );
        return;
      }

      if (calc.blocked) {
        toast.warning(
          locale === 'en'
            ? `Maximum available quantity (${calc.maxAllowed}) is already in your cart.`
            : `Bạn đã thêm tối đa số lượng hiện có (${calc.maxAllowed}) vào giỏ hàng.`
        );
        if (options?.openDrawer) setDrawerOpen(true);
        return;
      }

      const nextItem: CartItem = {
        id: itemId,
        productId: sanitizeId(rawItem.productId).slice(0, 80),
        slug: sanitizeSlug(rawItem.slug),
        sku: sanitizeText(rawItem.sku, 64),
        name: sanitizeText(rawItem.name, 200),
        variantLabel: sanitizeText(rawItem.variantLabel, 120),
        unitPrice: Math.max(0, Math.min(500_000_000, rawItem.unitPrice)),
        quantity: calc.nextQty,
        thumbnailUrl: sanitizeText(rawItem.thumbnailUrl, 300),
        categoryName: sanitizeText(rawItem.categoryName, 100),
        ...(typeof resolvedMax === 'number' ? { maxStock: resolvedMax } : {}),
      };
      const updated = existing
        ? prev.map((i) => (i.id === itemId ? nextItem : i))
        : [nextItem, ...prev];
      itemsRef.current = updated;
      writeLocalJson(GUEST_CART_KEY, updated);
      setItems(updated);

      if (calc.clamped) {
        toast.warning(
          locale === 'en'
            ? `Adjusted to ${calc.maxAllowed} — only ${calc.maxAllowed} left in stock.`
            : `Đã điều chỉnh còn ${calc.maxAllowed} — kho chỉ còn ${calc.maxAllowed} sản phẩm.`
        );
      } else {
        toast.success(dict.product.addedToCart, {
          description: rawItem.name,
        });
      }

      if (options?.openDrawer) {
        setDrawerOpen(true);
      }
    },
    [dict.product.addedToCart, locale]
  );

  const updateQuantity = React.useCallback(
    async (itemId: string, quantity: number) => {
      const prev = itemsRef.current;
      if (quantity <= 0) {
        const updated = prev.filter((i) => i.id !== itemId);
        itemsRef.current = updated;
        writeLocalJson(GUEST_CART_KEY, updated);
        setItems(updated);
        return;
      }

      let clampedToStock: number | null = null;
      const updated = prev.map((i) => {
        if (i.id !== itemId) return i;
        const maxAllowed = normalizeMaxOrderQuantity(i.maxStock, 99);
        const safeTarget = Math.max(1, Math.floor(quantity));
        const nextQty = maxAllowed > 0 ? Math.min(maxAllowed, safeTarget) : i.quantity;
        if (safeTarget > maxAllowed && typeof i.maxStock === 'number') {
          clampedToStock = maxAllowed;
        }
        return { ...i, quantity: nextQty };
      });
      itemsRef.current = updated;
      writeLocalJson(GUEST_CART_KEY, updated);
      setItems(updated);

      if (clampedToStock !== null) {
        toast.warning(
          locale === 'en'
            ? `Only ${clampedToStock} left in stock.`
            : `Kho chỉ còn ${clampedToStock} sản phẩm.`
        );
      }
    },
    [locale]
  );

  const syncItemStock = React.useCallback(
    (productId: string, sku: string, available: number) => {
      const targetId = makeCartItemId(productId, sku);
      const safeAvailable = Math.max(0, Math.floor(available));
      setItems((prev) => {
        const updated =
          safeAvailable <= 0
            ? prev.filter((i) => i.id !== targetId)
            : prev.map((i) =>
                i.id === targetId
                  ? {
                      ...i,
                      maxStock: safeAvailable,
                      quantity: Math.min(i.quantity, safeAvailable),
                    }
                  : i
              );
        writeLocalJson(GUEST_CART_KEY, updated);
        return updated;
      });
    },
    []
  );

  const removeItem = React.useCallback(
    async (itemId: string) => {
      await updateQuantity(itemId, 0);
    },
    [updateQuantity]
  );

  const clearCart = React.useCallback(async () => {
    setItems([]);
    setPromoCode('');
    setServerPreview(null);
    writeLocalJson(GUEST_CART_KEY, []);
  }, []);

  const applyPromo = React.useCallback(
    async (rawCode: string): Promise<boolean> => {
      const normalized = rawCode.trim().toUpperCase();
      if (!normalized) {
        toast.error(dict.cart.promoInvalid);
        return false;
      }

      if (items.length === 0) {
        toast.error(
          locale === 'en'
            ? 'Add at least one item to your cart before applying a promo code.'
            : 'Vui lòng thêm sản phẩm vào giỏ trước khi áp dụng mã ưu đãi.'
        );
        return false;
      }

      const preview = await fetchServerPreview(items, normalized);
      if (preview?.appliedPromo) {
        setPromoCode(preview.appliedPromo);
        toast.success(dict.cart.promoApplied);
        return true;
      }

      toast.error(dict.cart.promoInvalid);
      return false;
    },
    [items, fetchServerPreview, locale, dict.cart.promoApplied, dict.cart.promoInvalid]
  );

  const removePromo = React.useCallback(() => {
    setPromoCode('');
    setServerPreview(null);
  }, []);

  const toggleWishlist = React.useCallback(
    async (item: WishlistItem) => {
      const safePid = sanitizeId(item.productId).slice(0, 80);
      const exists = wishlistRef.current.some((w) => w.productId === safePid);

      if (exists) {
        setWishlist((prev) => {
          const updated = prev.filter((w) => w.productId !== safePid);
          wishlistRef.current = updated;
          writeLocalJson(GUEST_WISHLIST_KEY, updated);
          return updated;
        });
        toast.message(
          locale === 'en' ? 'Removed from saved products' : 'Đã bỏ khỏi yêu thích',
          { description: sanitizeText(item.name, 200) }
        );
        return;
      }

      const cleanItem: WishlistItem = {
        productId: safePid,
        slug: sanitizeSlug(item.slug),
        name: sanitizeText(item.name, 200),
        price: Math.max(0, Math.min(500_000_000, item.price)),
        thumbnailUrl: sanitizeText(item.thumbnailUrl, 300),
        categoryName: sanitizeText(item.categoryName, 100),
      };

      setWishlist((prev) => {
        const updated = [cleanItem, ...prev.filter((w) => w.productId !== safePid)];
        wishlistRef.current = updated;
        writeLocalJson(GUEST_WISHLIST_KEY, updated);
        return updated;
      });

      toast.success(dict.product.savedWishlist, { description: cleanItem.name });
    },
    [locale, dict.product.savedWishlist]
  );

  const clearWishlist = React.useCallback(async () => {
    wishlistRef.current = [];
    setWishlist([]);
    writeLocalJson(GUEST_WISHLIST_KEY, []);
    toast.message(
      locale === 'en' ? 'Cleared saved products' : 'Đã xóa danh sách yêu thích'
    );
  }, [locale]);

  const isWishlisted = React.useCallback(
    (productId: string) => {
      const safePid = sanitizeId(productId).slice(0, 80);
      return wishlist.some((w) => w.productId === safePid);
    },
    [wishlist]
  );

  const placeOrder = React.useCallback(
    async (input: {
      customerName: string;
      customerEmail: string;
      customerPhone: string;
      shippingAddress: string;
      shippingCity: string;
      note?: string;
      paymentMethod: 'cod' | 'bank_transfer';
      idempotencyKey?: string;
    }): Promise<CustomerOrder> => {
      const cleanIdempotencyKey = input.idempotencyKey?.trim().slice(0, 128);
      const requestPayload = {
        customerName: sanitizeText(input.customerName, 120),
        customerEmail: sanitizeText(input.customerEmail, 160),
        customerPhone: sanitizeText(input.customerPhone, 30),
        shippingAddress: sanitizeText(input.shippingAddress, 240),
        shippingCity: sanitizeText(input.shippingCity, 80),
        note: sanitizeText(input.note ?? '', 500),
        paymentMethod: input.paymentMethod,
        promoCode: sanitizeText(promoCode, 32),
        userId: uid ?? 'guest',
        ...(cleanIdempotencyKey ? { idempotencyKey: cleanIdempotencyKey } : {}),
        items: items.slice(0, 25).map((i) => ({
          productId: i.productId,
          sku: i.sku,
          variantLabel: i.variantLabel,
          quantity: i.quantity,
        })),
      };

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (cleanIdempotencyKey) {
        headers['Idempotency-Key'] = cleanIdempotencyKey;
      }

      const res = await fetch('/api/v1/public/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify(requestPayload),
        cache: 'no-store',
      });

      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        message?: string;
        item?: StockConflictItem;
        order?: {
          id: string;
          orderCode: string;
          status: CustomerOrder['status'];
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
          itemCount: number;
          createdAtIso: string;
          items: OrderSummaryItem[];
        };
      } | null;

      if (!res.ok || !payload?.ok || !payload.order) {
        const conflictMsg =
          res.status === 409 && payload?.item
            ? buildStockConflictMessage(payload.item, locale)
            : payload?.message || 'ORDER_CREATE_FAILED';
        throw new OrderApiError({
          status: res.status,
          code: payload?.error || 'ORDER_CREATE_FAILED',
          message: conflictMsg,
          item: payload?.item,
        });
      }

      const serverOrder = payload.order;
      const createdOrder: CustomerOrder = {
        id: serverOrder.id,
        orderCode: serverOrder.orderCode,
        userId: uid ?? 'guest',
        customerName: serverOrder.customerName,
        customerEmail: serverOrder.customerEmail,
        customerPhone: serverOrder.customerPhone,
        shippingAddress: serverOrder.shippingAddress,
        shippingCity: serverOrder.shippingCity,
        note: serverOrder.note,
        paymentMethod: serverOrder.paymentMethod,
        status: serverOrder.status,
        promoCode: serverOrder.promoCode,
        subtotal: serverOrder.subtotal,
        shippingFee: serverOrder.shippingFee,
        discountAmount: serverOrder.discountAmount,
        total: serverOrder.total,
        itemCount: serverOrder.itemCount,
        itemsSummary: serverOrder.items,
        createdAtIso: serverOrder.createdAtIso,
      };

      setOrders((prev) => {
        const next = [createdOrder, ...prev];
        writeLocalJson(GUEST_ORDERS_KEY, next);
        return next;
      });

      await clearCart();
      return createdOrder;
    },
    [items, uid, promoCode, clearCart, locale]
  );

  const cancelOrder = React.useCallback(async (orderId: string) => {
    setOrders((prev) => {
      const next = prev.map((o) =>
        o.id === orderId && o.status === 'pending'
          ? { ...o, status: 'cancelled' as const }
          : o
      );
      writeLocalJson(GUEST_ORDERS_KEY, next);
      return next;
    });
  }, []);

  const value = React.useMemo(
    () => ({
      items,
      wishlist,
      orders,
      ordersLoading,
      drawerOpen,
      setDrawerOpen,
      wishlistOpen,
      setWishlistOpen,
      promoCode,
      subtotal,
      shippingFee,
      freeShippingThreshold,
      standardShippingFee,
      discountAmount,
      total,
      totalCount,
      previewLoading,
      addItem,
      updateQuantity,
      removeItem,
      syncItemStock,
      clearCart,
      applyPromo,
      removePromo,
      syncServerPreview,
      serverPreview,
      toggleWishlist,
      clearWishlist,
      isWishlisted,
      placeOrder,
      cancelOrder,
      refreshOrders,
    }),
    [
      items,
      wishlist,
      orders,
      ordersLoading,
      drawerOpen,
      wishlistOpen,
      promoCode,
      subtotal,
      shippingFee,
      freeShippingThreshold,
      standardShippingFee,
      discountAmount,
      total,
      totalCount,
      previewLoading,
      addItem,
      updateQuantity,
      removeItem,
      syncItemStock,
      clearCart,
      applyPromo,
      removePromo,
      syncServerPreview,
      serverPreview,
      toggleWishlist,
      clearWishlist,
      isWishlisted,
      placeOrder,
      cancelOrder,
      refreshOrders,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = React.useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
