import test from 'node:test';
import assert from 'node:assert/strict';

import {
  StockConflictError,
  aggregateReservationLines,
  buildStockConflictMessage,
  computeCartAddQuantity,
  extractStockField,
  normalizeMaxOrderQuantity,
} from '../lib/commerce/inventory.ts';

test('extractStockField reads numeric stock/quantity and treats missing fields as untracked', () => {
  assert.deepEqual(extractStockField({ stock: 5 }), { field: 'stock', value: 5 });
  assert.deepEqual(extractStockField({ quantity: 1 }), { field: 'quantity', value: 1 });
  assert.deepEqual(extractStockField({ stock: 0 }), { field: 'stock', value: 0 });
  assert.deepEqual(extractStockField({ stock: -3 }), { field: 'stock', value: 0 });
  assert.equal(extractStockField({ stock: null }), null);
  assert.equal(extractStockField({}), null);
});

test('normalizeMaxOrderQuantity and computeCartAddQuantity cap individual carts without blocking separate shoppers', () => {
  assert.equal(normalizeMaxOrderQuantity(1), 1);
  assert.equal(normalizeMaxOrderQuantity(0), 0);
  assert.equal(normalizeMaxOrderQuantity(undefined), 99);
  assert.equal(normalizeMaxOrderQuantity(250), 99);

  // Two separate shoppers can each add the last 1 item to their own cart
  const shopperA = computeCartAddQuantity({ currentQty: 0, addQty: 1, maxStock: 1 });
  const shopperB = computeCartAddQuantity({ currentQty: 0, addQty: 1, maxStock: 1 });
  assert.deepEqual(shopperA, { nextQty: 1, maxAllowed: 1, clamped: false, blocked: false });
  assert.deepEqual(shopperB, { nextQty: 1, maxAllowed: 1, clamped: false, blocked: false });

  // Shopper A trying to add a 2nd unit when only 1 exists is blocked at max 1
  const shopperAAgain = computeCartAddQuantity({ currentQty: 1, addQty: 1, maxStock: 1 });
  assert.deepEqual(shopperAAgain, { nextQty: 1, maxAllowed: 1, clamped: true, blocked: true });

  // Requesting qty=5 when stock=2 clamps cleanly to 2
  const clamped = computeCartAddQuantity({ currentQty: 0, addQty: 5, maxStock: 2 });
  assert.deepEqual(clamped, { nextQty: 2, maxAllowed: 2, clamped: true, blocked: false });

  // Out of stock blocks adding completely
  const oos = computeCartAddQuantity({ currentQty: 0, addQty: 1, maxStock: 0 });
  assert.deepEqual(oos, { nextQty: 0, maxAllowed: 0, clamped: false, blocked: true });
});

test('aggregateReservationLines merges split duplicate (productId, sku) lines to prevent bypassing stock checks', () => {
  const aggregated = aggregateReservationLines([
    { productId: 'p1', sku: 'SKU-A', variantLabel: 'Đen', quantity: 1 },
    { productId: 'p1', sku: 'SKU-A', variantLabel: '', quantity: 1 },
    { productId: 'p1', sku: 'SKU-B', variantLabel: 'Trắng', quantity: 2 },
  ]);

  assert.equal(aggregated.length, 2);
  assert.deepEqual(aggregated[0], {
    productId: 'p1',
    sku: 'SKU-A',
    variantLabel: 'Đen',
    quantity: 2,
  });
  assert.deepEqual(aggregated[1], {
    productId: 'p1',
    sku: 'SKU-B',
    variantLabel: 'Trắng',
    quantity: 2,
  });
});

test('StockConflictError reports HTTP 409 with accurate Vietnamese and English messages', () => {
  const oosErr = new StockConflictError({
    productId: 'p1',
    sku: 'LAMP-1',
    productName: 'Đèn bàn CNC',
    variantLabel: 'Đen',
    requested: 1,
    available: 0,
  });
  assert.equal(oosErr.httpStatus, 409);
  assert.equal(oosErr.code, 'OUT_OF_STOCK');
  assert.ok(oosErr.message.includes('vừa hết hàng'));

  const shortErr = new StockConflictError({
    productId: 'p1',
    sku: 'LAMP-1',
    productName: 'Đèn bàn CNC',
    variantLabel: 'Đen',
    requested: 2,
    available: 1,
  });
  assert.equal(shortErr.httpStatus, 409);
  assert.equal(shortErr.code, 'INSUFFICIENT_STOCK');
  assert.ok(shortErr.message.includes('chỉ còn 1'));

  assert.ok(
    buildStockConflictMessage(
      { productName: 'Desk Lamp', variantLabel: '', requested: 1, available: 0 },
      'en'
    ).includes('just sold out')
  );
});

test('concurrent atomic stock=1 reservation allows strictly 1 winner and rolls back multi-item failures without going negative', async () => {
  // Simulates MongoDB document-level atomic conditional $gte + $inc semantics
  const store = new Map([
    ['last-item', { stock: 1, status: 'active' }],
    ['plenty-item', { stock: 5, status: 'active' }],
  ]);

  function atomicDecrement(id, qty) {
    const doc = store.get(id);
    if (!doc || doc.status === 'out_of_stock' || doc.stock < qty) {
      return null;
    }
    doc.stock -= qty;
    if (doc.stock === 0) doc.status = 'out_of_stock';
    return { ...doc };
  }

  function atomicRollback(id, qty) {
    const doc = store.get(id);
    if (!doc) return;
    doc.stock += qty;
    if (doc.stock > 0 && doc.status === 'out_of_stock') doc.status = 'active';
  }

  async function placeSimulatedOrder(lines) {
    const reserved = [];
    try {
      for (const l of aggregateReservationLines(lines)) {
        const res = atomicDecrement(l.productId, l.quantity);
        if (!res) {
          throw new StockConflictError({
            productId: l.productId,
            sku: l.sku,
            productName: l.productId,
            variantLabel: '',
            requested: l.quantity,
            available: store.get(l.productId)?.stock ?? 0,
          });
        }
        reserved.push(l);
      }
      return { ok: true };
    } catch (err) {
      for (const r of reserved.reverse()) {
        atomicRollback(r.productId, r.quantity);
      }
      throw err;
    }
  }

  // Order 1 tries plenty-item + 2 units of last-item -> must fail AND roll back plenty-item to 5
  await assert.rejects(
    () =>
      placeSimulatedOrder([
        { productId: 'plenty-item', sku: 'P', variantLabel: '', quantity: 1 },
        { productId: 'last-item', sku: 'L', variantLabel: '', quantity: 1 },
        { productId: 'last-item', sku: 'L', variantLabel: '', quantity: 1 },
      ]),
    (err) => err instanceof StockConflictError && err.httpStatus === 409
  );
  assert.equal(store.get('plenty-item').stock, 5);
  assert.equal(store.get('last-item').stock, 1);

  // Two simultaneous shoppers order the last 1 unit -> exactly 1 succeeds, 1 gets 409, stock never drops below 0
  const results = await Promise.allSettled([
    placeSimulatedOrder([{ productId: 'last-item', sku: 'L', variantLabel: '', quantity: 1 }]),
    placeSimulatedOrder([{ productId: 'last-item', sku: 'L', variantLabel: '', quantity: 1 }]),
  ]);

  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].reason.httpStatus, 409);
  assert.equal(store.get('last-item').stock, 0);
  assert.equal(store.get('last-item').status, 'out_of_stock');
});
