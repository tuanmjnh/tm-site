# TM-Site — Repository Discovery, Baseline & Gap Report

> **Updated:** 2026-12-08
> **Spec sources:** `docs/update-2026.12.08/TM-SITE-UPGRADE-BRIEF.md`, `docs/TM-SITE-BUILD-SPEC.md`, `docs/STOREFRONT_FEATURES_AND_QA.md`, `docs/API_INTEGRATION.md`, `docs/GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md`, `docs/SHARED_PACKAGES_GUIDE.md`
> **Shared packages (`tm-platform` npm):** `@tuanmjnh/tm-core@0.6.1`, `@tuanmjnh/tm-mongo@0.1.2`, `@tuanmjnh/tm-admin-contracts@0.2.1`, `@tuanmjnh/tm-data-contracts@0.1.1`.

---

## 1. Repository & Contract Package Baseline

| Check | Status | Notes |
|---|---|---|
| Framework & Runtime | **Verified** | Next.js `15.4.9` (App Router), React `19.2.1`, TypeScript `5.9.3` (strict mode), Node `v22` |
| Styling System | **Verified** | Tailwind CSS v4.1.11 (`@tailwindcss/postcss`), `tw-animate-css`, `@tailwindcss/typography`, `shadcn/ui` primitives in `components/ui/*` |
| Shared Data & Mongo Packages | **Verified** | `@tuanmjnh/tm-data-contracts@0.1.1` (collection registry, private field exclusions, navigation/commerce schemas) + `@tuanmjnh/tm-mongo@0.1.2` (`createMongoConnectionManager`, `redactMongoUriCredentials`) wired in `server/db/*` |
| Shared Contract & Core SDK | **Verified** | `@tuanmjnh/tm-admin-contracts@0.2.1` (`public/v1` + `service/v1`, Zod v4) + `@tuanmjnh/tm-core@0.6.1` wired |
| Server Boundary & Production Guard | **Verified** | `server-only` isolates `server/db/*`, `lib/config/env.ts`, `lib/api/client.ts`; `NODE_ENV=production` never silently falls back to fixtures or synthetic checkout success |
| Nested Navigation & Mobile Quick Nav | **Verified** | Reads `site_menus` and `menugroups`+`menuitems`, preserves nested `children` & `openInNewTab`, renders desktop dropdowns, collapsible mobile drawer submenus, footer columns, and `MobileBottomNav` wired to `navigation.bottomQuick` |
| Streamlined QR UX | **Verified** | Redundant desktop/hero/search-page/drawer QR buttons removed; mobile QR lives in `MobileBottomNav` (`/scan`), desktop QR image upload form is embedded directly inside `SearchOverlay` modal |
| Authoritative Checkout & Sitemap | **Verified** | `POST /api/v1/public/orders/preview` evaluates MongoDB `promotions` + live prices; `POST /api/v1/public/orders` enforces `idempotencyKey` and converged `OrderAdminDocSchema`/`OrderSiteCompatDocSchema`; sitemap uses `loadAllSitemapRecordsFromMongo` without 50-record cap |
| Verification Scripts | **Verified** | `npm run typecheck`, `npm test` (`tests/contracts-and-navigation.test.mjs`), `npm run lint`, and `npm run build` |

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
