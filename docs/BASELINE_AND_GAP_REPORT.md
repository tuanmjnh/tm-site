# TM-Site — Phase 0 Repository Discovery & Contract Alignment Report

> **Date:** 2026-12-06
> **Spec source:** `docs/TM-SITE-BUILD-SPEC.md`
> **Shared contract packages:** `@tuanmjnh/tm-admin-contracts@0.2.0` + `@tuanmjnh/tm-core@0.6.0`

---

## 1. Repository & Contract Package Baseline

| Check | Status | Notes |
|---|---|---|
| Framework & Runtime | **Verified** | Next.js 15.4.9 (App Router), React 19.2.1, TypeScript 5.9.3 (strict mode) |
| Styling System | **Verified** | Tailwind CSS v4.1.11 (`@tailwindcss/postcss`), `tw-animate-css`, `@tailwindcss/typography` |
| Shared Contract SDK | **Verified** | `@tuanmjnh/tm-admin-contracts@0.2.0` (`public/v1` + `service/v1`, Zod v4 `^4.6.7`) installed and wired into `lib/api/client.ts` |
| Shared Core Runtime | **Verified** | `@tuanmjnh/tm-core@0.6.0` installed and wired (`formatCurrencyAmount`, `formatDate`, `formatSeoTitle`, `sanitizePublicHref`, `clampPagination`, `removeVietnameseAccents`, `redactSecrets`, `normalizeRedirectFromPath`) |
| Server Boundary Guard | **Verified** | `server-only` prevents Client Components from importing `lib/api/client.ts` or `server/loaders/*` |
| Privacy Guard | **Verified** | `assertNoPrivatePublicFields` rejects forbidden internal keys (`costPrice`, `lastImportPrice`, `unitCost`, `lowStockThreshold`, `passwordHash`, `privateKey`, `internalNote`, `assignee`, `slugIndex`, `editorPreference`, `isDeleted`, `__v`) |

---

## 2. Verified TM-Admin Public v1 Endpoints (`@tuanmjnh/tm-admin-contracts@0.2.0`)

| Endpoint | Contract Method | Evidence Label | TM-Site Consumer |
|---|---|---|---|
| `GET /api/v1/public/bootstrap?locale=` | `client.getBootstrap` | **Verified** | `server/loaders/storefront.ts`, `/api/v1/public/bootstrap` |
| `GET /api/v1/public/branding` | `client.getBranding` | **Verified** | `server/loaders/storefront.ts` (optional brand kit enrichment) |
| `GET /api/v1/public/products?page=&limit=&locale=&categoryId=` | `client.getProducts` | **Verified** | `/products`, `/categories/[slug]`, `/products/[slug]`, `/search`, `/api/v1/public/products` |
| `GET /api/v1/public/pages?locale=&slug=` | `client.getPages` | **Verified** | `/content/[slug]`, `/sitemap.xml` |
| `GET /api/v1/public/posts?page=&limit=&locale=&slug=` | `client.getPosts` | **Verified** | `/`, `/content/[slug]`, `/sitemap.xml` |
| `GET /api/v1/public/redirects?path=` | `client.lookupRedirect` / `listRedirects` | **Verified** | `/api/v1/public/redirects` |
| `POST /api/v1/public/inquiries` | `client.submitInquiry` | **Verified** | `/contact`, `/api/v1/public/inquiries` (returns `ticketCode`) |
| `GET /api/v1/public/push-config` | `client.getPushConfig` | **Verified (available in SDK)** | Not enabled in v1 storefront scope |

---

## 3. Open Gates & Known Gaps

| Item | Evidence Label | Status | Site Consequence |
|---|---|---|---|
| `D3` — Customer authentication | **Verified (open)** | Not present in `tm-admin-contracts@0.2.0` | `/account` remains explicitly gated; zero local password store |
| `D5` — Commerce authority | **Verified (open)** | Confirmed by `service/v1.d.ts` ("Checkout/order mutations remain blocked by D5") | `/cart` remains explicitly gated; PDP routes inquiries to `POST /api/v1/public/inquiries` |
| Single-product detail endpoint (`/products/:slug`) | **Verified gap in v1** | `tm-admin-contracts@0.2.0` exposes paginated `GET /api/v1/public/products` only | TM-Site resolves product detail by `slug` from `getProducts` until a dedicated `:slug` endpoint is published |
| Live upstream integration test | **Not tested** | `TM_ADMIN_API_URL` not yet provided in environment | Fixtures conform 1:1 to `Public*ResponseSchema` via `parsePublicContract`; live mode activates automatically when `TM_ADMIN_API_URL` is configured |
