# TM-Site — TM-Admin API Integration & BFF Guide

> **Updated:** 2026-12-08 (Synced against `tm-platform` published packages: `@tuanmjnh/tm-core@0.6.1`, `@tuanmjnh/tm-mongo@0.1.2`, `@tuanmjnh/tm-admin-contracts@0.2.1`, `@tuanmjnh/tm-data-contracts@0.1.1`)

## 1. Canonical Packages

TM-Site consumes shared TM-Admin MongoDB collections and/or TM-Admin HTTP APIs through versioned `@tuanmjnh/*` packages:

- **`@tuanmjnh/tm-data-contracts@0.1.1`** (`registry`, `navigation`, `catalog`, `config`, `content`, `commerce`):
  - `COLLECTION_REGISTRY`, `getCollectionContract`, `DATA_CONTRACT_SCHEMA_VERSION`
  - Document schemas (`ProductDocSchema`, `CategoryDocSchema`, `MenuGroupDocSchema`, `MenuItemDocSchema`, `SiteMenuDocSchema`, `OrderAdminDocSchema`, `OrderSiteCompatDocSchema`, `PromotionDocSchema`, `PostDocSchema`, `StaticPageDocSchema`, `ContentRedirectDocSchema`, `InquiryDocSchema`)
  - Private field exclusion constants (`PRODUCT_PRIVATE_FIELDS`, `ORDER_PRIVATE_FIELDS`, `INQUIRY_PRIVATE_FIELDS`, `STATIC_PAGE_PRIVATE_FIELDS`)
- **`@tuanmjnh/tm-mongo@0.1.2`**:
  - `createMongoConnectionManager`, `redactMongoUriCredentials` for pooled server-only direct MongoDB access (`server/db/mongo.ts`)
- **`@tuanmjnh/tm-admin-contracts@0.2.1`** (`@tuanmjnh/tm-admin-contracts/public/v1` & `service/v1`):
  - `createPublicAdminClient` — typed HTTP client for `/api/v1/public/*`
  - `createServiceAdminClient` — server-only HTTP client for `/api/v1/service/*` (`X-Service-Key`)
  - Zod v4 schemas (`PublicBootstrapResponseSchema`, `PublicBrandingResponseSchema`, `PublicPushConfigResponseSchema`, `PublicProductsResponseSchema`, `PublicPagesResponseSchema`, `PublicPostsResponseSchema`, `PublicRedirectListResponseSchema`, `PublicRedirectLookupResponseSchema`, `PublicCreateInquiryRequestSchema`, `PublicCreateInquiryResponseSchema`, `ServiceSummaryResponseSchema`, `ServiceCatalogResponseSchema`, `ServiceOrdersResponseSchema`)
  - Tree & path helpers (`buildPublicMenuTree`, `buildPublicCategoryTree`, `buildLocalizedPath`)
  - Privacy guard (`FORBIDDEN_PUBLIC_FIELDS`, `assertNoPrivatePublicFields`)
- **`@tuanmjnh/tm-core@0.6.1`**:
  - `formatCurrencyAmount`, `formatDate`, `formatSeoTitle`, `resolveLocalized`
  - `sanitizePublicHref`, `sanitizeSvg`, `normalizeRedirectFromPath`, `clampPagination`, `removeVietnameseAccents`, `redactSecrets`

---

## 2. Verified Live TM-Admin Endpoints (`tm-admin`)

Inspect `GET /api/v1/openapi` on your `TM-Admin` instance for the live OpenAPI 3.1 machine-readable schema.

### 2.1 Public Read & Inquiry API (`/api/v1/public/*`)

| Endpoint | Method | Purpose | Rate Limit / Auth |
|---|---|---|---|
| `/api/v1/public/bootstrap?locale=vi` | `GET` | Company info, active locales, resolved menus, active categories, public config | 120 req/min (`publishToWebsite` gated) |
| `/api/v1/public/branding` | `GET` | Active tenant branding metadata and asset URLs | Public (`no-store`/CORS allowlist) |
| `/api/v1/public/push-config` | `GET` | Web Push VAPID public key capability (`infra:vapid`, never exposes `privateKey`) | Public (`no-store`) |
| `/api/v1/public/products?page=&limit=&locale=&categoryId=` | `GET` | Published/out-of-stock products (variants, gallery, public prices, specs, SEO; strips `costPrice`) | 120 req/min, max limit 50 |
| `/api/v1/public/posts?page=&limit=&locale=&slug=` | `GET` | Published CMS articles (`slug` filter supported, sanitized HTML) | 120 req/min, max limit 50 |
| `/api/v1/public/pages?locale=&slug=` | `GET` | Published CMS static pages (`slug` filter supported) | 120 req/min |
| `/api/v1/public/redirects?path=` | `GET` | Active 301/302 URL redirects (`path` exact lookup or list) | Public |
| `/api/v1/public/orders/lookup?code=&phone=` | `GET` | Masked guest order status/items lookup requiring exact `code` + matching phone digits | 20 req/min (`no-store`) |
| `/api/v1/public/inquiries` | `POST` | Submit contact, warranty, or wholesale inquiry; creates Admin notification + SSE `inquiry.created`, returns `ticketCode` | 8 req / 5 min (`PublicCreateInquiryRequestSchema`) |
| `/api/v1/public/supplier/orders?code=&phone=` | `GET` | Supplier portal PO lookup (out of scope for public storefront) | 20 req/min |

### 2.2 Authenticated Customer Portal API (`/api/v1/portal/*`)

Requires a valid `TM-Admin` session (`Authorization: Bearer <token>` or session cookie) with `role: 'customer' | 'admin' | 'root'`. Ownership resolves strictly from verified `Account.id` -> `Customer.hubUserId` or `Account.linkedEntityCode` -> `Customer.customerCode` (`S-14`, never by untrusted email lookup).

| Endpoint | Method | Purpose | Status in TM-Admin |
|---|---|---|---|
| `/api/v1/portal/my-orders` | `GET` | Customer's own order history & line items (max 50) | **Live in TM-Admin** |
| `/api/v1/portal/my-quotations` | `GET` | Customer's own quotations (with internal profit/cost/notes stripped) | **Live in TM-Admin** |
| `/api/v1/portal/my-quotations` | `POST` | Customer accepts or rejects a `sent` quotation (`accept` / `reject`) | **Live in TM-Admin** |

### 2.3 Server-to-Server Service API (`/api/v1/service/*`)

Server-only (`X-Service-Key: <TM_ADMIN_SERVICE_KEY>` or `admin` Bearer). **Never expose `TM_ADMIN_SERVICE_KEY` to client bundles.**

| Endpoint | Method | Purpose | Status in TM-Admin |
|---|---|---|---|
| `/api/v1/service/summary` | `GET` | Domain health & operational summary counts | **Live in TM-Admin** |
| `/api/v1/service/catalog?page=&limit=&status=&sort=` | `GET` | Full paginated catalog feed for SSR / catalog sync | **Live in TM-Admin** |
| `/api/v1/service/orders?page=&limit=&status=&channel=` | `GET` | Paginated orders feed (`pos`, `website`, `wholesale`) for reconciliation | **Live in TM-Admin** |

### 2.4 Planned Additions for Google Auth & Authoritative Checkout (Not Yet Implemented on TM-Admin)

Specified in detail in [GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md](./GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md):
- `GET /api/v1/public/auth-config` (returns `infra:google` `googleEnabled` + `googleClientId`)
- `POST /api/v1/service/customers/oauth-exchange` (exchanges verified Google identity into governed `TM-Admin` customer account + active check)
- `GET / PATCH /api/v1/portal/profile` (customer-editable shipping profile + read-only `segment` / `loyaltyPoints`)
- `POST /api/v1/service/checkout/preview` & `POST /api/v1/service/checkout/orders` (authoritative pricing, shipping, inventory deduction & order creation)

---

## 3. TM-Site BFF Endpoints (Current)

- `GET /api/v1/public/bootstrap` (includes full nested menus from `site_menus` and `menugroups`+`menuitems`)
- `GET /api/v1/public/products`
- `GET /api/v1/public/products/[slug]`
- `GET /api/v1/public/categories`
- `GET /api/v1/public/search` (rate-limited, `no-store`)
- `GET /api/v1/public/content/[slug]`
- `GET /api/v1/public/redirects` (lookup by `?path=` or full list)
- `POST /api/v1/public/orders/preview` (authoritative server-side pricing & MongoDB `promotions` evaluation, `no-store`)
- `POST /api/v1/public/orders` (authoritative order creation with `Idempotency-Key` / `idempotencyKey` deduplication & converged `OrderAdminDocSchema` + `OrderSiteCompatDocSchema` persistence, `no-store`)
- `GET /api/v1/public/orders/lookup` (masked guest order lookup requiring exact order code + phone match, `no-store`)
- `POST /api/v1/public/inquiries` (Zod-validated, same-origin verified, rate-limited, returns `ticketCode`)
- `POST /api/v1/public/contact` (compatibility alias forwarding to inquiry flow)
- `POST /api/v1/revalidate` (authenticated webhook cache invalidation using `TM_ADMIN_REVALIDATE_SECRET`)
- `GET /api/v1/health`

---

## 4. Environment Configuration (Server-Only)

Set in `.env.local` or deployment secrets (never prefix secrets with `NEXT_PUBLIC_`):

- `MONGODB_URI` (and optional `MONGODB_DB` / `MONGODB_DB_NAME`): Direct shared TM-Admin MongoDB connection string (activates `mongo` dataSourceMode).
- `APP_URL`: Canonical public URL of TM-Site (also add to `TM-Admin`'s `TM_SITE_ALLOWED_ORIGINS` for CORS/origin allowlisting).
- `TM_ADMIN_API_URL`: Optional HTTP origin of TM-Admin (used when `MONGODB_URI` is not set).
- `TM_ADMIN_SERVICE_KEY` (and optional `TM_ADMIN_API_TOKEN`): Server-only credentials for `/api/v1/service/*` and authenticated BFF calls.
- `TM_ADMIN_MEDIA_HOSTS`: Comma-separated approved image hostnames for `next/image`.
- `TM_SITE_DEFAULT_LOCALE`: `vi` or `en`.
- `TM_ADMIN_REVALIDATE_SECRET`: Shared webhook secret for tag invalidation on publish/update.
- In `NODE_ENV=production`, TM-Site never silently falls back to fixture data; missing configuration resolves to `unconfigured`.
