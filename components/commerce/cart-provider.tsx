'use client';

import * as React from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { toast } from 'sonner';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '@/lib/firebase/client';
import { useFirebaseAuth } from '@/components/firebase/firebase-provider';
import { useLocale } from '@/components/i18n/locale-provider';

export interface CartItem {
  id: string; // deterministic doc id: productId__skuOrDefault
  productId: string;
  slug: string;
  sku: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  thumbnailUrl: string;
  categoryName: string;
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

export const FREE_SHIPPING_THRESHOLD = 3_000_000;
export const STANDARD_SHIPPING_FEE = 45_000;
export const VALID_PROMO_CODE = 'TMSTUDIO10';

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

interface CartContextValue {
  items: CartItem[];
  wishlist: WishlistItem[];
  orders: CustomerOrder[];
  ordersLoading: boolean;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  promoCode: string;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  total: number;
  totalCount: number;
  addItem: (
    item: Omit<CartItem, 'id' | 'quantity'>,
    qty?: number,
    options?: { openDrawer?: boolean }
  ) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  applyPromo: (code: string) => boolean;
  removePromo: () => void;
  toggleWishlist: (item: WishlistItem) => Promise<void>;
  isWishlisted: (productId: string) => boolean;
  placeOrder: (input: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: string;
    shippingCity: string;
    note?: string;
    paymentMethod: 'cod' | 'bank_transfer';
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

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useFirebaseAuth();
  const { dict } = useLocale();
  const [items, setItems] = React.useState<CartItem[]>([]);
  const [wishlist, setWishlist] = React.useState<WishlistItem[]>([]);
  const [orders, setOrders] = React.useState<CustomerOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [promoCode, setPromoCode] = React.useState('');

  const uid = user?.uid ?? null;

  const refreshOrders = React.useCallback(async () => {
    if (!uid) {
      setOrders(readLocalJson<CustomerOrder[]>(GUEST_ORDERS_KEY, []));
      return;
    }
    setOrdersLoading(true);
    const path = 'orders';
    try {
      const q = query(
        collection(db, path),
        where('userId', '==', uid),
        limit(30)
      );
      const snap = await getDocs(q);
      const loaded: CustomerOrder[] = snap.docs
        .map((d) => {
          const data = d.data();
          const ts = data.createdAt as Timestamp | undefined;
          return {
            id: d.id,
            orderCode: String(data.orderCode ?? ''),
            userId: String(data.userId ?? uid),
            customerName: String(data.customerName ?? ''),
            customerEmail: String(data.customerEmail ?? ''),
            customerPhone: String(data.customerPhone ?? ''),
            shippingAddress: String(data.shippingAddress ?? ''),
            shippingCity: String(data.shippingCity ?? ''),
            note: String(data.note ?? ''),
            paymentMethod: (data.paymentMethod === 'bank_transfer'
              ? 'bank_transfer'
              : 'cod') as 'cod' | 'bank_transfer',
            status: (data.status as CustomerOrder['status']) ?? 'pending',
            promoCode: String(data.promoCode ?? ''),
            subtotal: Number(data.subtotal ?? 0),
            shippingFee: Number(data.shippingFee ?? 0),
            discountAmount: Number(data.discountAmount ?? 0),
            total: Number(data.total ?? 0),
            itemCount: Number(data.itemCount ?? 0),
            itemsSummary: Array.isArray(data.itemsSummary)
              ? (data.itemsSummary as OrderSummaryItem[])
              : [],
            createdAtIso: ts?.toDate
              ? ts.toDate().toISOString()
              : new Date().toISOString(),
          };
        })
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      setOrders(loaded);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // Keep existing local orders if index or rules are still initializing
      }
    } finally {
      setOrdersLoading(false);
    }
  }, [uid]);

  // Sync cart, wishlist, and orders with Firestore when Google user signs in
  React.useEffect(() => {
    let cancelled = false;

    async function hydrateGuest() {
      await Promise.resolve();
      if (cancelled) return;
      setItems(readLocalJson<CartItem[]>(GUEST_CART_KEY, []));
      setWishlist(readLocalJson<WishlistItem[]>(GUEST_WISHLIST_KEY, []));
      setOrders(readLocalJson<CustomerOrder[]>(GUEST_ORDERS_KEY, []));
    }

    if (!authReady) {
      void hydrateGuest();
      return () => {
        cancelled = true;
      };
    }

    if (!uid) {
      void hydrateGuest();
      return () => {
        cancelled = true;
      };
    }

    async function syncUserCommerce(activeUid: string) {
      const cartPath = `users/${activeUid}/cartItems`;
      const wishlistPath = `users/${activeUid}/wishlist`;
      try {
        const [cartSnap, wishSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, cartPath),
              where('userId', '==', activeUid),
              limit(50)
            )
          ),
          getDocs(
            query(
              collection(db, wishlistPath),
              where('userId', '==', activeUid),
              limit(50)
            )
          ),
        ]);
        if (cancelled) return;

        const remoteCart: CartItem[] = cartSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            productId: String(data.productId ?? ''),
            slug: String(data.slug ?? ''),
            sku: String(data.sku ?? ''),
            name: String(data.name ?? ''),
            variantLabel: String(data.variantLabel ?? ''),
            unitPrice: Number(data.unitPrice ?? 0),
            quantity: Number(data.quantity ?? 1),
            thumbnailUrl: String(data.thumbnailUrl ?? ''),
            categoryName: String(data.categoryName ?? ''),
          };
        });

        // Merge any guest items cleanly into Firestore
        const guestCart = readLocalJson<CartItem[]>(GUEST_CART_KEY, []);
        const mergedMap = new Map<string, CartItem>();
        for (const item of remoteCart) mergedMap.set(item.id, item);

        if (guestCart.length > 0) {
          const batch = writeBatch(db);
          for (const gItem of guestCart) {
            const existing = mergedMap.get(gItem.id);
            const nextQty = Math.min(99, (existing?.quantity ?? 0) + gItem.quantity);
            const mergedItem: CartItem = { ...gItem, quantity: nextQty };
            mergedMap.set(gItem.id, mergedItem);
            const itemRef = doc(db, cartPath, gItem.id);
            if (existing) {
              batch.update(itemRef, {
                quantity: nextQty,
                updatedAt: serverTimestamp(),
              });
            } else {
              batch.set(itemRef, {
                userId: activeUid,
                productId: sanitizeId(mergedItem.productId).slice(0, 80),
                slug: sanitizeSlug(mergedItem.slug),
                sku: sanitizeText(mergedItem.sku, 64),
                name: sanitizeText(mergedItem.name, 200),
                variantLabel: sanitizeText(mergedItem.variantLabel, 120),
                unitPrice: Math.max(0, Math.min(500_000_000, mergedItem.unitPrice)),
                quantity: nextQty,
                thumbnailUrl: sanitizeText(mergedItem.thumbnailUrl, 300),
                categoryName: sanitizeText(mergedItem.categoryName, 100),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          }
          await batch.commit();
          writeLocalJson(GUEST_CART_KEY, []);
        }

        const remoteWish: WishlistItem[] = wishSnap.docs.map((d) => {
          const data = d.data();
          return {
            productId: String(data.productId ?? d.id),
            slug: String(data.slug ?? ''),
            name: String(data.name ?? ''),
            price: Number(data.price ?? 0),
            thumbnailUrl: String(data.thumbnailUrl ?? ''),
            categoryName: String(data.categoryName ?? ''),
          };
        });

        if (!cancelled) {
          setItems(Array.from(mergedMap.values()));
          setWishlist(remoteWish);
        }
      } catch {
        // Non-blocking sync error
      }
    }

    void (async () => {
      await syncUserCommerce(uid);
      if (!cancelled) {
        await refreshOrders();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, refreshOrders]);

  const subtotal = React.useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [items]
  );

  const totalCount = React.useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const discountAmount = React.useMemo(() => {
    if (promoCode === VALID_PROMO_CODE && subtotal > 0) {
      return Math.round(subtotal * 0.1);
    }
    return 0;
  }, [promoCode, subtotal]);

  const shippingFee = React.useMemo(() => {
    if (subtotal === 0) return 0;
    return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  }, [subtotal]);

  const total = Math.max(0, subtotal - discountAmount + shippingFee);

  const addItem = React.useCallback(
    async (
      rawItem: Omit<CartItem, 'id' | 'quantity'>,
      qty = 1,
      options?: { openDrawer?: boolean }
    ) => {
      const safeQty = Math.max(1, Math.min(99, Math.floor(qty)));
      const itemId = makeCartItemId(rawItem.productId, rawItem.sku);

      let nextItem: CartItem | null = null;
      let existedInState = false;
      setItems((prev) => {
        const existing = prev.find((i) => i.id === itemId);
        existedInState = Boolean(existing);
        const mergedQty = Math.min(99, (existing?.quantity ?? 0) + safeQty);
        nextItem = {
          id: itemId,
          productId: sanitizeId(rawItem.productId).slice(0, 80),
          slug: sanitizeSlug(rawItem.slug),
          sku: sanitizeText(rawItem.sku, 64),
          name: sanitizeText(rawItem.name, 200),
          variantLabel: sanitizeText(rawItem.variantLabel, 120),
          unitPrice: Math.max(0, Math.min(500_000_000, rawItem.unitPrice)),
          quantity: mergedQty,
          thumbnailUrl: sanitizeText(rawItem.thumbnailUrl, 300),
          categoryName: sanitizeText(rawItem.categoryName, 100),
        };
        const updated = existing
          ? prev.map((i) => (i.id === itemId ? nextItem! : i))
          : [nextItem, ...prev];
        if (!uid) {
          writeLocalJson(GUEST_CART_KEY, updated);
        }
        return updated;
      });

      toast.success(dict.product.addedToCart, {
        description: rawItem.name,
      });

      if (options?.openDrawer) {
        setDrawerOpen(true);
      }

      if (uid && nextItem) {
        const itemToSave: CartItem = nextItem;
        const itemRef = doc(db, 'users', uid, 'cartItems', itemId);
        const path = `users/${uid}/cartItems/${itemId}`;
        try {
          if (existedInState) {
            await updateDoc(itemRef, {
              quantity: itemToSave.quantity,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(itemRef, {
              userId: uid,
              productId: itemToSave.productId,
              slug: itemToSave.slug,
              sku: itemToSave.sku,
              name: itemToSave.name,
              variantLabel: itemToSave.variantLabel,
              unitPrice: itemToSave.unitPrice,
              quantity: itemToSave.quantity,
              thumbnailUrl: itemToSave.thumbnailUrl,
              categoryName: itemToSave.categoryName,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              existedInState ? OperationType.UPDATE : OperationType.CREATE,
              path
            );
          } catch {
            // Local UI remains responsive
          }
        }
      }
    },
    [uid, dict.product.addedToCart]
  );

  const updateQuantity = React.useCallback(
    async (itemId: string, quantity: number) => {
      if (quantity <= 0) {
        setItems((prev) => {
          const updated = prev.filter((i) => i.id !== itemId);
          if (!uid) writeLocalJson(GUEST_CART_KEY, updated);
          return updated;
        });
        if (uid) {
          try {
            await deleteDoc(doc(db, 'users', uid, 'cartItems', itemId));
          } catch (err) {
            try {
              handleFirestoreError(
                err,
                OperationType.DELETE,
                `users/${uid}/cartItems/${itemId}`
              );
            } catch {
              // ignore
            }
          }
        }
        return;
      }

      const clamped = Math.max(1, Math.min(99, Math.floor(quantity)));
      setItems((prev) => {
        const updated = prev.map((i) =>
          i.id === itemId ? { ...i, quantity: clamped } : i
        );
        if (!uid) writeLocalJson(GUEST_CART_KEY, updated);
        return updated;
      });

      if (uid) {
        try {
          await updateDoc(doc(db, 'users', uid, 'cartItems', itemId), {
            quantity: clamped,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.UPDATE,
              `users/${uid}/cartItems/${itemId}`
            );
          } catch {
            // ignore
          }
        }
      }
    },
    [uid]
  );

  const removeItem = React.useCallback(
    async (itemId: string) => {
      await updateQuantity(itemId, 0);
    },
    [updateQuantity]
  );

  const clearCart = React.useCallback(async () => {
    const prevIds = items.map((i) => i.id);
    setItems([]);
    setPromoCode('');
    if (!uid) {
      writeLocalJson(GUEST_CART_KEY, []);
      return;
    }
    if (prevIds.length > 0) {
      try {
        const batch = writeBatch(db);
        for (const id of prevIds) {
          batch.delete(doc(db, 'users', uid, 'cartItems', id));
        }
        await batch.commit();
      } catch (err) {
        try {
          handleFirestoreError(
            err,
            OperationType.DELETE,
            `users/${uid}/cartItems`
          );
        } catch {
          // ignore
        }
      }
    }
  }, [items, uid]);

  const applyPromo = React.useCallback(
    (rawCode: string) => {
      const normalized = rawCode.trim().toUpperCase();
      if (normalized === VALID_PROMO_CODE) {
        setPromoCode(normalized);
        toast.success(dict.cart.promoApplied);
        return true;
      }
      toast.error(dict.cart.promoInvalid);
      return false;
    },
    [dict.cart.promoApplied, dict.cart.promoInvalid]
  );

  const removePromo = React.useCallback(() => {
    setPromoCode('');
  }, []);

  const toggleWishlist = React.useCallback(
    async (item: WishlistItem) => {
      const safePid = sanitizeId(item.productId).slice(0, 80);
      const exists = wishlist.some((w) => w.productId === safePid);

      if (exists) {
        setWishlist((prev) => {
          const updated = prev.filter((w) => w.productId !== safePid);
          if (!uid) writeLocalJson(GUEST_WISHLIST_KEY, updated);
          return updated;
        });
        if (uid) {
          try {
            await deleteDoc(doc(db, 'users', uid, 'wishlist', safePid));
          } catch {
            // ignore
          }
        }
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
        const updated = [cleanItem, ...prev];
        if (!uid) writeLocalJson(GUEST_WISHLIST_KEY, updated);
        return updated;
      });

      toast.success(dict.product.savedWishlist, { description: cleanItem.name });

      if (uid) {
        try {
          await setDoc(doc(db, 'users', uid, 'wishlist', safePid), {
            userId: uid,
            ...cleanItem,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.WRITE,
              `users/${uid}/wishlist/${safePid}`
            );
          } catch {
            // ignore
          }
        }
      }
    },
    [wishlist, uid, dict.product.savedWishlist]
  );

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
    }): Promise<CustomerOrder> => {
      const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
      const orderCode = `TM-${new Date().getFullYear().toString().slice(-2)}${String(
        new Date().getMonth() + 1
      ).padStart(2, '0')}-${rand}`;

      const itemsSummary: OrderSummaryItem[] = items.slice(0, 25).map((i) => ({
        productId: i.productId,
        name: i.name,
        sku: i.sku,
        variantLabel: i.variantLabel,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      }));

      const payload = {
        orderCode,
        userId: uid ?? 'guest',
        customerName: sanitizeText(input.customerName, 120),
        customerEmail: sanitizeText(input.customerEmail, 160),
        customerPhone: sanitizeText(input.customerPhone, 30),
        shippingAddress: sanitizeText(input.shippingAddress, 240),
        shippingCity: sanitizeText(input.shippingCity, 80),
        note: sanitizeText(input.note ?? '', 500),
        paymentMethod: input.paymentMethod,
        status: 'pending' as const,
        promoCode: sanitizeText(promoCode, 32),
        subtotal,
        shippingFee,
        discountAmount,
        total,
        itemCount: Math.max(1, Math.min(200, totalCount)),
        itemsSummary,
      };

      let createdId = `local_${orderCode}`;
      if (uid) {
        const path = 'orders';
        try {
          const docRef = await addDoc(collection(db, path), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          createdId = docRef.id;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }

      const createdOrder: CustomerOrder = {
        id: createdId,
        ...payload,
        createdAtIso: new Date().toISOString(),
      };

      setOrders((prev) => {
        const next = [createdOrder, ...prev];
        if (!uid) writeLocalJson(GUEST_ORDERS_KEY, next);
        return next;
      });

      await clearCart();
      return createdOrder;
    },
    [items, uid, promoCode, subtotal, shippingFee, discountAmount, total, totalCount, clearCart]
  );

  const cancelOrder = React.useCallback(
    async (orderId: string) => {
      setOrders((prev) => {
        const next = prev.map((o) =>
          o.id === orderId && o.status === 'pending'
            ? { ...o, status: 'cancelled' as const }
            : o
        );
        if (!uid) writeLocalJson(GUEST_ORDERS_KEY, next);
        return next;
      });

      if (uid && !orderId.startsWith('local_')) {
        const path = `orders/${orderId}`;
        try {
          await updateDoc(doc(db, 'orders', orderId), {
            status: 'cancelled',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    },
    [uid]
  );

  const value = React.useMemo(
    () => ({
      items,
      wishlist,
      orders,
      ordersLoading,
      drawerOpen,
      setDrawerOpen,
      promoCode,
      subtotal,
      shippingFee,
      discountAmount,
      total,
      totalCount,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      applyPromo,
      removePromo,
      toggleWishlist,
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
      promoCode,
      subtotal,
      shippingFee,
      discountAmount,
      total,
      totalCount,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      applyPromo,
      removePromo,
      toggleWishlist,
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
