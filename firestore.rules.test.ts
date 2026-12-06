/**
 * Phase 0 Security TDD Test Suite for TM Studio Firestore Rules
 * Verifies all "Dirty Dozen" adversarial payloads return PERMISSION_DENIED.
 *
 * Run against Firebase Firestore Emulator with @firebase/rules-unit-testing:
 *   npx firebase emulators:exec "npx tsx firestore.rules.test.ts"
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unverified email spoof on user profile create',
    collectionPath: '/users/attacker_01',
    operation: 'create',
    auth: { uid: 'attacker_01', email_verified: false },
    payload: {
      uid: 'attacker_01',
      displayName: 'Attacker',
      email: 'attacker@example.com',
      photoUrl: '',
      phone: '',
      address: '',
      city: '',
      accent: 'cobalt',
      surface: 'glass',
      radius: 'balanced',
      density: 'comfortable',
      locale: 'vi',
    },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isSignedIn() requires request.auth.token.email_verified == true',
  },
  {
    id: 2,
    name: 'Shadow field injection (isAdmin) on user profile create',
    collectionPath: '/users/user_a',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      uid: 'user_a',
      displayName: 'User A',
      email: 'usera@example.com',
      photoUrl: '',
      phone: '',
      address: '',
      city: '',
      accent: 'cobalt',
      surface: 'glass',
      radius: 'balanced',
      density: 'comfortable',
      locale: 'vi',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidUserProfile() strict keys().hasOnly() schema gate',
  },
  {
    id: 3,
    name: 'PII cross-user get on /users/{otherUid}',
    collectionPath: '/users/user_b',
    operation: 'get',
    auth: { uid: 'user_a', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isOwner(userId) strictly isolates PII documents',
  },
  {
    id: 4,
    name: 'Blanket list query on /users collection',
    collectionPath: '/users',
    operation: 'list',
    auth: { uid: 'user_a', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'allow list: if false on /users/{userId}',
  },
  {
    id: 5,
    name: 'Immutable email/createdAt mutation during profile update',
    collectionPath: '/users/user_a',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      email: 'spoofed@example.com',
    },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'Action-based affectedKeys().hasOnly() + immutable email/createdAt checks',
  },
  {
    id: 6,
    name: 'Orphaned cart item create without parent /users/{uid}',
    collectionPath: '/users/ghost_user/cartItems/item_1',
    operation: 'create',
    auth: { uid: 'ghost_user', email_verified: true },
    payload: {
      userId: 'ghost_user',
      productId: 'prod-01',
      slug: 'lumen-bar',
      sku: 'TM-LM-01',
      name: 'Lumen Bar',
      variantLabel: 'Matte Black',
      unitPrice: 4850000,
      quantity: 1,
      thumbnailUrl: '/images/product-lumen-bar.jpg',
      categoryName: 'Lighting',
    },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'Master Gate exists(/databases/$(database)/documents/users/$(userId))',
  },
  {
    id: 7,
    name: 'Cart unitPrice tampering during quantity update',
    collectionPath: '/users/user_a/cartItems/item_1',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      quantity: 2,
      unitPrice: 1,
    },
    expected: 'PERMISSION_DENIED',
    enforcedBy: "affectedKeys().hasOnly(['quantity', 'updatedAt']) on cartItems update",
  },
  {
    id: 8,
    name: 'Cart quantity value poisoning (out-of-range integer)',
    collectionPath: '/users/user_a/cartItems/item_1',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      quantity: 9999,
    },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidCartItem(incoming()) enforces quantity >= 1 && quantity <= 99',
  },
  {
    id: 9,
    name: 'Wishlist mismatched productId / spoofed userId',
    collectionPath: '/users/user_a/wishlist/prod_01',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      userId: 'user_b',
      productId: 'prod_99',
      slug: 'lumen-bar',
      name: 'Lumen Bar',
      price: 4850000,
      thumbnailUrl: '/images/product-lumen-bar.jpg',
      categoryName: 'Lighting',
    },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().userId == request.auth.uid && incoming().productId == productId',
  },
  {
    id: 10,
    name: 'Order state shortcutting (creating order directly as delivered)',
    collectionPath: '/orders/order_spoof_1',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      orderCode: 'TM-2612-ABCDE',
      userId: 'user_a',
      status: 'delivered',
      itemCount: 1,
    },
    expected: 'PERMISSION_DENIED',
    enforcedBy: "allow create mandates incoming().status == 'pending'",
  },
  {
    id: 11,
    name: 'Order array overflow (>25 itemsSummary) or forged client timestamp',
    collectionPath: '/orders/order_overflow_1',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      orderCode: 'TM-2612-OVERF',
      userId: 'user_a',
      status: 'pending',
      itemsSummary: Array.from({ length: 26 }, (_, i) => ({
        productId: `p_${i}`,
        name: 'Item',
        sku: 'SKU',
        variantLabel: 'Std',
        quantity: 1,
        unitPrice: 1000,
      })),
    },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidOrder() bounds itemsSummary.size() <= 25 and createdAt == request.time',
  },
  {
    id: 12,
    name: 'Terminal state violation (re-opening cancelled order) or cross-user list',
    collectionPath: '/orders/order_cancelled_1',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      status: 'pending',
    },
    expected: 'PERMISSION_DENIED',
    enforcedBy: "Terminal lock !(existing().status in ['delivered', 'cancelled']) + allow list resource.data.userId == request.auth.uid",
  },
];
