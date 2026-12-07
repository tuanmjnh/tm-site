# TM Studio — Firestore Security Specification (Phase 0 TDD)

> **Architecture Superseded Notice (2026-12-07):** For `TM-Admin`-governed Google Sign-In, Customer CRM, and Order Management, `TM-Admin` MongoDB is the **single authoritative backend** (see [`GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md`](./GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md)). Do **not** treat Firestore `/users/{uid}` or `/orders/{orderId}` as an authoritative customer/order database disconnected from `TM-Admin`; keep these Firestore rules only if retaining optional client-side wishlist/UI preference caching.

## 1. Relationship Mapping & Master Source of Truth

| Collection Path | Owner / Master Source of Truth | Access Model |
| :--- | :--- | :--- |
| `/users/{userId}` | Authenticated Google user (`request.auth.uid == userId`, `email_verified == true`) | Strict Owner-Only (PII isolated; `list` & `delete` denied) |
| `/users/{userId}/cartItems/{itemId}` | Parent `/users/{userId}` document (`exists()` Master Gate) + `userId == request.auth.uid` | Strict Owner-Only; `update` restricted to `['quantity', 'updatedAt']` |
| `/users/{userId}/wishlist/{productId}` | Parent `/users/{userId}` document (`exists()` Master Gate) + `userId == request.auth.uid` | Strict Owner-Only; immutable (`update` denied) |
| `/orders/{orderId}` | `resource.data.userId == request.auth.uid` + existing `/users/{uid}` Master Gate on create | Strict Owner-Only; `list` enforces `resource.data.userId == request.auth.uid`; `create` forces `status == 'pending'`; `update` allows only `pending -> cancelled` |

## 2. Core Data Invariants

1. **Global Default-Deny**: Every unspecified path under `/databases/{database}/documents` is rejected by `match /{document=**} { allow read, write: if false; }`.
2. **Verified Identity**: Every authenticated read/write requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Path Variable Hardening**: Every wildcard (`userId`, `itemId`, `productId`, `orderId`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
4. **Master Gate Consistency**: Cart items, wishlist entries, and orders cannot be created without an existing parent `/users/{uid}` document.
5. **Immortal Fields & Strict Server Timestamps**: `uid`, `userId`, `orderCode`, `productId`, and `createdAt` are immutable after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
6. **Bounded Fields & Arrays**: Every `string` enforces explicit `.size()` bounds matching `firebase-blueprint.json`; `orders.itemsSummary` is strictly bounded to `1..25` items.
7. **Terminal State Locking**: Once an order reaches `delivered` or `cancelled`, zero client updates are permitted.
8. **Zero Blanket Reads**: `users` denies `list`; `orders` enforces `resource.data.userId == request.auth.uid` directly inside `allow list`.

## 3. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)

1. **Unverified Email Spoof (`users/{uid}`)**: Authenticated token with `email_verified: false` attempts to create `/users/attacker`.
2. **Shadow Field Injection (`users/{uid}` create)**: Owner attempts to inject a ghost privilege field `isAdmin: true` alongside valid profile fields.
3. **PII Cross-User Read (`users/{otherUid}` get)**: Authenticated user A attempts to `get` `/users/userB` containing phone/email/address.
4. **Users Collection Scraping (`users` list)**: Authenticated user attempts `list` on `/users`.
5. **Profile Shadow Update (`users/{uid}` update)**: Owner attempts to modify `email` or `createdAt` during a shipping profile update.
6. **Orphaned Cart Item (`users/{uid}/cartItems/{id}` create)**: Owner attempts to create a cart item when `/users/{uid}` does not exist.
7. **Cart Price Tampering (`users/{uid}/cartItems/{id}` update)**: Owner attempts to update `unitPrice: 1` along with `quantity: 2` (violates `affectedKeys().hasOnly(['quantity', 'updatedAt'])`).
8. **Cart Value Poisoning (`users/{uid}/cartItems/{id}` update)**: Owner updates whitelisted key `quantity` with invalid type `"unlimited"` or `9999` (blocked by `isValidCartItem(incoming())`).
9. **Wishlist Identity Spoof (`users/{uid}/wishlist/{pid}` create)**: User A creates a wishlist document with `productId: "other-id"` not matching `{pid}` or with `userId: "userB"`.
10. **Order State Shortcutting (`orders/{id}` create)**: Owner creates a new order with `status: "delivered"` instead of `"pending"`.
11. **Order Array DoS / Backdated Timestamp (`orders/{id}` create)**: Owner submits `itemsSummary` with 26 items or a forged client timestamp `createdAt != request.time`.
12. **Terminal Order Re-Open & Query Scraping (`orders/{id}` update / `orders` list)**: Owner attempts to update an already `'cancelled'` order back to `'pending'`, or runs an unfiltered `list` query across another user's orders.
