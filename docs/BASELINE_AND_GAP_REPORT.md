# TM-Site — Repository Discovery, Baseline & Gap Report

> **Updated:** 2026-12-07
> **Spec sources:** `docs/TM-SITE-BUILD-SPEC.md`, `docs/STOREFRONT_FEATURES_AND_QA.md`, `docs/API_INTEGRATION.md`, `docs/GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md`, `docs/SHARED_PACKAGES_GUIDE.md`
> **Shared packages (`tm-platform/packages`):** `@tuanmjnh/tm-admin-contracts@0.2.0` + `@tuanmjnh/tm-core@0.6.0` installed; `@tuanmjnh/tm-auth@0.1.0` recommended for Phase 4.

---

## 1. Repository & Contract Package Baseline

| Check | Status | Notes |
|---|---|---|
| Framework & Runtime | **Verified** | Next.js `15.4.9` (App Router), React `19.2.1`, TypeScript `5.9.3` (strict mode) |
| Styling System | **Verified** | Tailwind CSS v4.1.11 (`@tailwindcss/postcss`), `tw-animate-css`, `@tailwindcss/typography`, `shadcn/ui` primitives in `components/ui/*` |
| Shared Contract SDK | **Verified** | `@tuanmjnh/tm-admin-contracts@0.2.0` (`public/v1` + `service/v1`, Zod v4 `^4.6.7`) wired into `lib/api/client.ts` |
| Shared Core Runtime | **Verified** | `@tuanmjnh/tm-core@0.6.0` wired (`formatCurrencyAmount`, `formatDate`, `formatSeoTitle`, `resolveLocalized`, `sanitizePublicHref`, `clampPagination`, `removeVietnameseAccents`, `redactSecrets`, `normalizeRedirectFromPath`) |
| Shared Auth & Platform Packages | **Audited** | Audited all 14 packages in `tm-platform/packages` (see [SHARED_PACKAGES_GUIDE.md](./SHARED_PACKAGES_GUIDE.md)); `@tuanmjnh/tm-auth@0.1.0` ready to install for Phase 4; Vue/Nuxt/Mongo/Hub packages explicitly excluded |
| Server Boundary Guard | **Verified** | `server-only` prevents Client Components from importing `lib/api/client.ts`, `lib/config/env.ts`, or `server/loaders/*` |
| Privacy Guard | **Verified** | `assertNoPrivatePublicFields` rejects forbidden internal keys (`costPrice`, `lastImportPrice`, `unitCost`, `lowStockThreshold`, `passwordHash`, `privateKey`, `internalNote`, `assignee`, `slugIndex`, `editorPreference`, `isDeleted`, `__v`) |
| Duplicate Route Group Anomaly | **Needs Cleanup** | Repository currently contains URL-encoded duplicate directories `app/%28account%29`, `app/%28commerce%29`, `app/%28public%29` alongside real route groups `app/(account)`, `app/(commerce)`, `app/(public)`. Remove `%28*%29` duplicates before shipping |
| Firebase Client Draft State | **Misaligned / Orphaned** | `components/firebase/*`, `components/account/account-dashboard-client.tsx`, `components/commerce/checkout-page-client.tsx`, and `firestore.rules` exist on disk, **but** `firebase` is not in `package.json`, and Firestore writes bypass `TM-Admin` MongoDB governance |
| Mobile Bottom Menu Source | **Needs Wiring** | `adaptNavigationFromBootstrap` parses `raw.menus.quick` from `TM-Admin`, **but** `MobileBottomNav` (`components/layout/mobile-bottom-nav.tsx`) hardcodes links instead of reading `quick` items from `TM-Admin` (see [`STOREFRONT_FEATURES_AND_QA.md`](./STOREFRONT_FEATURES_AND_QA.md)) |

---

## 2. Verified Live TM-Admin Endpoints (`tm-admin`)

| Endpoint | Contract / Access | Status in TM-Admin | TM-Site Consumer / Plan |
|---|---|---|---|
| `GET /api/v1/public/bootstrap?locale=` | `client.getBootstrap` (Public) | **Live** | `server/loaders/storefront.ts`, `/api/v1/public/bootstrap` |
| `GET /api/v1/public/branding` | `client.getBranding` (Public) | **Live** | `server/loaders/storefront.ts` (brand kit enrichment) |
| `GET /api/v1/public/push-config` | `client.getPushConfig` (Public) | **Live** | Optional Web Push opt-in (`infra:vapid` public key) |
| `GET /api/v1/public/products?page=&limit=&locale=&categoryId=` | `client.getProducts` (Public) | **Live** | `/products`, `/categories/[slug]`, `/products/[slug]`, `/search`, `/api/v1/public/products` |
| `GET /api/v1/public/pages?locale=&slug=` | `client.getPages` (Public) | **Live** | `/content/[slug]`, `/sitemap.xml` |
| `GET /api/v1/public/posts?page=&limit=&locale=&slug=` | `client.getPosts` (Public) | **Live** | `/`, `/content/[slug]`, `/sitemap.xml` |
| `GET /api/v1/public/redirects?path=` | `client.lookupRedirect` / `listRedirects` | **Live** | `/api/v1/public/redirects` |
| `GET /api/v1/public/orders/lookup?code=&phone=` | Public masked lookup (20 req/min) | **Live** | Recommended guest order-tracking BFF proxy `/api/v1/public/orders/lookup` |
| `POST /api/v1/public/inquiries` | `client.submitInquiry` (Public) | **Live** | `/contact`, `/api/v1/public/inquiries` (returns `ticketCode` + Admin realtime notification) |
| `GET /api/v1/portal/my-orders` | Customer Bearer/Session (`S-14`) | **Live** | Phase 4 Customer Portal (`/account/orders`) |
| `GET / POST /api/v1/portal/my-quotations` | Customer Bearer/Session (`S-14`) | **Live** | Phase 4 Customer Portal (`/account/quotations` accept/reject) |
| `GET /api/v1/service/{summary,catalog,orders}` | `X-Service-Key` (`service/v1`) | **Live** | Server-only SSR / catalog & order reconciliation |
| `GET /api/v1/openapi` | OpenAPI 3.1 JSON | **Live** | Contract verification & automated schema audits |

---

## 3. Open Gates & Required Next Additions

| Item | Status | Consequence & Action for AI Coding Agents |
|---|---|---|
| `D3` — Google Sign-In + Admin Governance | **Spec Ready (`GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md`)** | `TM-Admin` already configures `infra:google` (`GOOGLE_CLIENT_ID`/`SECRET`) and MongoDB `Account`/`Customer` (`active`, `segment`, `loyaltyPoints`, `hubUserId`), **but** still needs `GET /api/v1/public/auth-config`, `POST /api/v1/service/customers/oauth-exchange`, and `GET/PATCH /api/v1/portal/profile`. Keep `/account` gated (or strictly wired after implementing those Admin endpoints); **never** store authoritative customer profiles in Firestore only |
| `D5` — Authoritative Storefront Checkout | **Open (`TM-Admin` addition required)** | Keep `/cart` & `/checkout` gated against local browser-only order creation (`cart-provider` / Firestore `/orders` must NOT bypass `TM-Admin`); implement `POST /api/v1/service/checkout/{preview,orders}` in `TM-Admin` + `tm-admin-contracts` before enabling live checkout |
| Single-product detail endpoint (`/products/:slug`) | **Verified gap in v1** | `TM-Admin` exposes paginated `GET /api/v1/public/products` only; `TM-Site` resolves detail by `slug` from `getProducts` until a dedicated `:slug` filter is added |
| Live upstream integration test | **Not tested** | Configure `TM_ADMIN_API_URL` + `TM_ADMIN_SERVICE_KEY` + `APP_URL` to verify live SSR, order lookup, and contract parity end-to-end |
