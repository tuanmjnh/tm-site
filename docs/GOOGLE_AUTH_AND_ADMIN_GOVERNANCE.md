# TM-Site — Google Sign-In & Central TM-Admin Governance Architecture

> **Date:** 2026-12-07
> **Scope:** Customer Authentication with Google (`D3` Target Contract) + Authoritative CRM/Orders Governance in `TM-Admin` (`D5` Target Contract)
> **Rule:** `TM-Site` renders the customer storefront and runs the customer-facing BFF; `TM-Admin` MongoDB remains the single system of record for accounts, customers, segments, loyalty points, quotations, and orders.

---

## 1. Problem With Current Firebase-Only Draft in `tm-site`

An earlier Phase 0 prototype in `tm-site` placed Google Sign-In + customer profile/cart/orders exclusively inside **Firebase Auth + Cloud Firestore** (`components/firebase/firebase-provider.tsx`, `lib/firebase/client.ts`, `firestore.rules`, `docs/security_spec.md`). Currently:
- `firebase` is not installed in `tm-site/package.json`, and `(account)/account/page.tsx` + `(commerce)/cart/page.tsx` remain intentionally gated.
- `TM-Admin` has **zero access** to Cloud Firestore `/users/{uid}` or `/orders/{orderId}`.
- As a result, a customer signing in via Firebase-only cannot be blocked (`active = false`), assigned `vip`/`wholesale` pricing segments, credited `loyaltyPoints`, viewed in `TM-Admin` `CustomersView` / `OrdersView`, or served by `/api/v1/portal/my-orders`.

**Architectural rule going forward:** Customers **can** sign in using their Google account on `TM-Site`, and **every customer identity, profile, status flag, loyalty balance, inquiry, quotation, and order MUST be governed by `TM-Admin` MongoDB**.

---

## 2. What Already Exists in `TM-Admin` Today (Verified in Source)

Before adding code, AI agents must inspect and reuse what `TM-Admin` already provides:

1. **Google OAuth Credentials Management in `TM-Admin` UI (`Settings -> Infra Providers`):**
   - `lib/providerCatalog.ts` already defines `infra:google` (`Google OAuth & Workspace`) with:
     - `clientId` (`envVar: 'GOOGLE_CLIENT_ID'`)
     - `analyticsId` (GA4 Measurement ID)
     - `clientSecret` (`envVar: 'GOOGLE_CLIENT_SECRET'`, stored encrypted `v2:` with AES-256-GCM in MongoDB `provider_configs`)
     - `mapsApiKey` (`envVar: 'GOOGLE_MAPS_API_KEY'`, encrypted)
2. **MongoDB Customer & Account Models:**
   - `Account` (`server/models/Account.ts`): supports `role: 'customer'`, `linkedEntityCode`, `active: boolean`, `lastLoginAt`.
   - `Customer` (`server/models/Customer.ts`): tracks `customerCode` (`KH-...`), `name`, `phone`, `email`, `segment` (`'retail' | 'vip' | 'wholesale'`), `segmentCode`, `hubUserId` (Account ObjectId link), `loyaltyPoints`, `address`, `totalOrders`, `totalSpent`, `active: boolean`, `isDeleted: boolean`.
3. **Admin Governance UI (`CustomersView`, `AccountsPanel`, `OrdersView`, `QuotationsView`, `InquiriesView`):**
   - Admin staff/root can create/edit customers, suspend accounts (`active = false`), adjust loyalty/segments, confirm/ship/complete/cancel orders, convert quotations, and run `reconcileAllCounters` (R-04).
4. **Live Portal & Public Endpoints in `TM-Admin`:**
   - `GET /api/v1/portal/my-orders` — returns customer orders strictly scoped via `Account.id -> Customer.hubUserId` or `Account.linkedEntityCode -> Customer.customerCode` (`S-14` ownership guarantee).
   - `GET /api/v1/portal/my-quotations` & `POST /api/v1/portal/my-quotations` (`accept` / `reject`).
   - `GET /api/v1/public/orders/lookup?code=&phone=` — unauthenticated masked lookup requiring exact `orderCode` + matching phone digits.
   - `POST /api/v1/public/inquiries` — public inquiry creation (`ticketCode`), immediately triggers `TM-Admin` notifications + realtime SSE (`inquiry.created`).

---

## 3. Recommended Google Sign-In Architecture (OIDC + BFF + TM-Admin Authority)

### 3.1 Sequence Flow

```mermaid
sequenceDiagram
  autonumber
  participant Browser as Customer Browser (TM-Site)
  participant BFF as TM-Site BFF (/api/v1/auth/google/*)
  participant Google as Google OAuth 2.0 / OIDC
  participant Admin as TM-Admin Service API (X-Service-Key)
  participant DB as TM-Admin MongoDB

  Browser->>BFF: GET /api/v1/auth/google/start?redirect=/account
  BFF->>Admin: GET /api/v1/public/auth-config (cached)
  Admin-->>BFF: { googleEnabled: true, googleClientId }
  BFF-->>Browser: Redirect to accounts.google.com (PKCE state + nonce HttpOnly cookie)

  Google-->>Browser: Redirect to /api/v1/auth/google/callback?code=...&state=...
  Browser->>BFF: GET /api/v1/auth/google/callback
  BFF->>Google: Exchange code + code_verifier -> verify ID token (iss, aud, exp, email_verified=true)
  BFF->>Admin: POST /api/v1/service/customers/oauth-exchange (X-Service-Key + verified sub/email/name)

  Admin->>DB: Lookup Account(providerSubject=sub or verified email) & Customer
  alt Account.active === false OR Customer.active === false OR Customer.isDeleted === true
    Admin-->>BFF: 403 account_suspended
    BFF-->>Browser: Redirect /account?error=account_suspended (never issue cookie)
  else Active or First-Time Customer
    Admin->>DB: Create/Link Account(role='customer', authProvider='google') + Customer(KH-..., hubUserId)
    Admin-->>BFF: 200 { accountId, customerCode, role:'customer', segment, loyaltyPoints, token/session }
    BFF-->>Browser: Set HttpOnly Secure SameSite=Lax `tm_site_session` cookie -> Redirect /account
  end
```

### 3.2 Option A (Primary Recommendation): Standard Google OAuth 2.0 PKCE via `TM-Site` BFF
- Uses standard Google OAuth 2.0 (`accounts.google.com`) configured centrally in `TM-Admin` `Settings -> Infra Providers` (`infra:google` -> `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`), avoiding Firebase lock-in and avoiding syncing two user databases.
- **PKCE + State CSRF Defense:** `/api/v1/auth/google/start` stores `{ state, codeVerifier, nonce, returnTo }` in a signed HttpOnly short-lived cookie (`5m`), validates all three on `/api/v1/auth/google/callback`, verifies `id_token` signature via Google's OIDC JWKS (`iss` in `https://accounts.google.com` / `accounts.google.com`, `aud === googleClientId`, `email_verified === true`), and clears the temporary cookie.
- **Session Cookie:** `tm-site` sets an HttpOnly, `SameSite=Lax`, `Secure` (in production) cookie on the `tm-site` origin (managed cleanly via `@tuanmjnh/tm-auth`).

### 3.3 Option B (If Retaining Firebase Auth UI): Verified Firebase ID Token Exchange
- If you keep `signInWithPopup(auth, googleProvider)` on `tm-site` for UI convenience:
  1. **Immediately after Google sign-in succeeds in browser**, `tm-site` posts the Firebase ID Token (`user.getIdToken()`) to `POST /api/v1/auth/session` on `tm-site` BFF.
  2. `tm-site` BFF verifies the Firebase ID token server-side (audience = Firebase projectId, `email_verified === true`) and calls `TM-Admin` `POST /api/v1/service/customers/oauth-exchange`.
  3. **Do NOT use Firestore `/orders/{orderId}` as the order database.** Orders, customer profiles, active status checks, and segments MUST live in `TM-Admin` MongoDB. Firestore may only hold non-authoritative UI cache (e.g., wishlist/appearance), never authoritative prices, balances, or orders.

---

## 4. Exact Admin-Side Governance Guarantees

When a customer authenticates via Google on `tm-site`:

| Governance Control in `TM-Admin` | Required Runtime Behavior on `TM-Site` |
|---|---|
| Admin suspends Account (`active: false`) or Customer (`active: false` / soft-delete) | Login exchange (`POST /api/v1/service/customers/oauth-exchange`) **must return 403**, AND `GET /api/v1/auth/me` / portal calls revoke/reject active `tm-site` session immediately (`refresh` re-checks `active`). |
| Admin edits Customer `segment` (`retail`, `vip`, `wholesale`) or `loyaltyPoints` | Profile fetch (`GET /api/v1/portal/profile`) and checkout preview (`POST /api/v1/service/checkout/preview`) read live MongoDB `Customer` data — never cached browser profile. |
| Admin merges duplicate email or creates Customer in advance (`CustomersView`) | If an existing `Account` with matching verified `email` & `role === 'customer'` exists and `active === true`, `oauth-exchange` safely links `providerSubject = googleSub` (never auto-links to `root` / `admin` / `staff` accounts without explicit Admin approval to prevent privilege escalation!). |
| Admin toggles `infra:google` off in `ProvidersView` | `GET /api/v1/public/auth-config` returns `{ googleEnabled: false }`; `tm-site` hides the Google Sign-In CTA cleanly and rejects `/api/v1/auth/google/*` with `503` / feature-disabled notice. |
| Admin views & fulfills website orders (`OrdersView`) | Checkout from `tm-site` creates a real MongoDB `Order` (`channel: 'website'`, `customerId`, `customerPhone`, `customerEmail`) with atomic stock deduction and realtime SSE notification. |

> **Critical Security Guardrail:** `oauth-exchange` **must ONLY provision or auto-link `role: 'customer'`** accounts. It must **never** issue `'root'`, `'admin'`, or `'staff'` sessions from a Google login on the public storefront.

---

## 5. Gap Checklist — Endpoints Needed Before Implementing Phase 4 & 5

`TM-Site` agents **must not invent** these routes on `tm-site` until they are implemented in `TM-Admin` + `@tuanmjnh/tm-admin-contracts`:

### Phase 4 — Google Auth & Governed Customer Profile (Needs Small `TM-Admin` Addition)
1. **`GET /api/v1/public/auth-config`** (in `tm-admin`): returns `{ googleEnabled: boolean, googleClientId: string }` from `resolveProviderRuntime('infra:google')` without exposing secrets.
2. **`POST /api/v1/service/customers/oauth-exchange`** (in `tm-admin`, guarded by `X-Service-Key`): validates verified Google identity (`sub`, `email`, `emailVerified`, `displayName`), checks `Account.active` & `Customer.active`, upserts/links `customer` `Account` + `Customer` (`KH-...`, `hubUserId`), and returns customer session DTO + short-lived scoped customer Bearer token for `/api/v1/portal/*`.
   - **Account schema update in `tm-admin`:** add optional `authProvider?: 'local' | 'google'` and `providerSubject?: string` (indexed sparse unique `(authProvider, providerSubject)`) to `server/models/Account.ts`, and omit password login if `passwordHash === '!oauth-google-only!'` unless Admin sets a local password.
3. **`GET / PATCH /api/v1/portal/profile`** (in `tm-admin`, guarded by customer Bearer): returns `{ customerCode, name, phone, email, address, city, segment, loyaltyPoints }` and allows updating safe contact/delivery fields (`name`, `phone`, `address`, `city`) while locking `segment`, `loyaltyPoints`, `customerCode`, and `active` as Admin-only.
4. **Already Live in `TM-Admin` (Ready for Phase 4 BFF proxy):**
   - `GET /api/v1/portal/my-orders`
   - `GET /api/v1/portal/my-quotations` & `POST /api/v1/portal/my-quotations`

### Phase 5 — Authoritative Storefront Cart & Checkout (`D5` Contract)
1. **`POST /api/v1/service/checkout/preview`** (in `tm-admin`): validates cart lines `{ productId/sku, quantity }`, `customerCode` (for VIP/wholesale or promo voucher), shipping address/method; returns authoritative `subtotal`, `discount`, `shippingFee`, `tax`, `total`, and stock availability flags.
2. **`POST /api/v1/service/checkout/orders`** (in `tm-admin`, requires `X-Service-Key` + `X-Idempotency-Key`): executes `orderService.createOrder(...)` atomically (`channel: 'website'`), links `customerId`/`customerCode`, pushes Admin notification + SSE `order.created`, and returns `{ orderCode, status, paymentStatus, total }`.
3. **Already Live in `TM-Admin` (Ready Now for Guest Tracking):**
   - `GET /api/v1/public/orders/lookup?code=&phone=` (allows guests and signed-in customers to track any order by exact code + phone digits without Firestore).
