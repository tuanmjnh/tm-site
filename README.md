# TM-Site

**TM-Site** is an e-commerce storefront, multi-format editorial journal, and Backend-for-Frontend (BFF) application built on **Next.js 15 App Router**, connected to real **TM-Admin** data via **MongoDB (`@tuanmjnh/tm-mongo`)** or the **TM-Admin Public API v1 (`@tuanmjnh/tm-admin-contracts`)**.

---

## Key Features

- **Real TM-Admin Data Integration (3 automatic modes):**
  - `mongo`: Connects directly to TM-Admin's MongoDB using **`@tuanmjnh/tm-mongo`** + `mongoose` (fail-fast connection pooling, automatic stripping of sensitive fields, and Zod v4 contract normalization).
  - `live`: Connects over HTTP to the TM-Admin Public API v1 via `@tuanmjnh/tm-admin-contracts/public/v1`.
  - `fixture`: Contract-compliant sample data for local development when `MONGODB_URI` or `TM_ADMIN_API_URL` is not configured.
- **Full E-Commerce Storefront:** Product catalog, faceted filtering, SKU variant details, slide-over cart drawer and dedicated cart page, checkout flow, and **guest order lookup** (`/orders/lookup`).
- **Multi-Format Journal / Articles:** Supports all 7 TM-Admin formats (`standard`, `gallery`, `video`, `audio`, `dynamic`/`guide`, `quote`, `link`).
- **Universal Search & QR Code Scanner:** Instant search (with Vietnamese accent-insensitive matching from `@tuanmjnh/tm-core`) and product QR scanning via camera or uploaded image (`/scan`).
- **Bilingual i18n (VI / EN) & Appearance Customizer:** SSR/Client synchronized Vietnamese and English locales, plus a slide-over panel to customize color palettes, corner radius, UI density, and Light/Dark themes.
- **SEO, Media Optimization & PWA:** Dynamic metadata, OpenGraph, `sitemap.xml`, `robots.txt`, AVIF/WebP image optimization with `next/image`, Web App Manifest (`app/manifest.ts`), and a Service Worker (`public/sw.js`) for installable PWA support and safe offline browsing.
- **Multi-Device Responsive & Smooth Motion:** Tuned simultaneously for Mobile (with bottom quick navigation synced from TM-Admin's `quick` menu), Tablet, and Desktop, powered by `motion/react` animations.

---

## Tech Stack & Shared Packages

| Component | Technology / Package |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| Styling & Motion | Tailwind CSS v4, Radix UI, `lucide-react`, `motion/react` |
| Shared Platform Packages | `@tuanmjnh/tm-mongo@0.1.1`, `@tuanmjnh/tm-admin-contracts@0.2.0`, `@tuanmjnh/tm-core@0.6.0` |
| Database Driver | `mongoose` (injected into `@tuanmjnh/tm-mongo`'s `createMongoConnectionManager`) |
| Validation & Sanitization | `zod` v4, `assertNoPrivatePublicFields`, `sanitizePublicHref`, `redactSecrets` |
| QR Code | `qrcode`, `jsqr` |

---

## Environment Configuration (`.env.local`)

Copy `.env.example` to `.env.local` and fill in your real TM-Admin connection settings (all sensitive variables are **server-only** — never prefix them with `NEXT_PUBLIC_`):

```bash
cp .env.example .env.local
```

### 1. Direct TM-Admin MongoDB Connection (`@tuanmjnh/tm-mongo`) — Recommended

```env
APP_URL="http://localhost:3000"

# Leave empty to auto-resolve mongo -> live -> fixture, or set "mongo" explicitly
TM_SITE_DATA_SOURCE="mongo"

# TM-Admin MongoDB connection string (Server-only)
MONGODB_URI="mongodb+srv://<user>:<password>@<cluster>.mongodb.net/tm-admin?retryWrites=true&w=majority"
MONGODB_DB_NAME="tm-admin"
MONGODB_AUTH_SOURCE="admin"
MONGODB_MAX_POOL_SIZE="3"
MONGODB_SERVER_SELECTION_TIMEOUT_MS="5000"
TM_ADMIN_TENANT_CODE="tm-site"

# Comma-separated allowlist of public TM-Admin image hostnames
TM_ADMIN_MEDIA_HOSTS=""
TM_SITE_DEFAULT_LOCALE="vi"
```

### 2. Or Connect via TM-Admin Public API v1 (HTTP)

```env
TM_SITE_DATA_SOURCE="live"
TM_ADMIN_API_URL="https://admin.example.com"
TM_ADMIN_API_TOKEN=""
TM_ADMIN_REVALIDATE_SECRET=""
```

### 3. Verify Connection Status

After starting the server, open the health check endpoint:

```text
GET /api/v1/health
```

The response reports the active `dataSourceMode` (`"mongo"`, `"live"`, or `"fixture"`) and the database ping status (never exposing connection strings or credentials).

---

## Public Data Security (MongoDB -> Storefront)

When running in `mongo` mode:

1. All database access modules (`server/db/mongo.ts`, `server/db/tm-admin-repository.ts`) are protected by `import 'server-only'`.
2. Every query reads only published/active records and applies projections that strip internal fields (`costPrice`, `lastImportPrice`, `passwordHash`, `refreshTokens`, `internalNotes`, `apiKey`, `secretKey`, etc.).
3. All returned payloads pass through `parsePublicContract` and `assertNoPrivatePublicFields` from `@tuanmjnh/tm-admin-contracts/public/v1`.
4. Guest order lookup (`/api/v1/public/orders/lookup`) requires matching both **order code + customer phone number** and always returns `Cache-Control: no-store`.

---

## Development & Test Commands

This repository uses **`pnpm-lock.yaml`** as its single committed lockfile (see [`AGENTS.md`](./AGENTS.md)).

```bash
# Install dependencies (use --frozen-lockfile in CI)
pnpm install

# Start development server (port 3000)
pnpm run dev

# Run linter
pnpm run lint

# Run typecheck and tests
pnpm run typecheck
pnpm test

# Build for production
pnpm run build

# Start production server
pnpm run start
```

---

## Directory Structure

```text
app/
├── (public)/          # Home, products, categories, articles, about, contact, QR scanner, order lookup
├── (commerce)/        # Cart & Checkout
├── (account)/         # Customer account page
├── api/v1/            # Health check, universal search, contact, order lookup, revalidation
├── layout.tsx         # Root layout, SEO metadata & providers
└── manifest.ts        # PWA Web App Manifest
components/            # UI components (layout, products, commerce, content, qr, pwa, site, motion)
lib/
├── api/               # Adapters, HTTP client, DTO schemas, contract fixtures
├── config/            # Server env parser & data source mode resolver
└── i18n/              # VI / EN dictionaries & server locale helper
server/
├── db/
│   ├── mongo.ts                # Connection pool via @tuanmjnh/tm-mongo + mongoose
│   └── tm-admin-repository.ts  # TM-Admin collection queries & public/v1 contract mapping
└── loaders/
    └── storefront.ts           # Unified data loaders (mongo / live / fixture)
docs/                  # Architecture, API integration, Google auth & QA documentation
```

---

## Related Documentation

- [`docs/TM-SITE-BUILD-SPEC.md`](./docs/TM-SITE-BUILD-SPEC.md) — Overall TM-Site architecture specification
- [`docs/API_INTEGRATION.md`](./docs/API_INTEGRATION.md) — Public contract integration with TM-Admin
- [`docs/SHARED_PACKAGES_GUIDE.md`](./docs/SHARED_PACKAGES_GUIDE.md) — Guide to the `@tuanmjnh/*` shared packages
- [`docs/GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md`](./docs/GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md) — Google authentication & customer account governance
- [`docs/STOREFRONT_FEATURES_AND_QA.md`](./docs/STOREFRONT_FEATURES_AND_QA.md) — Storefront feature checklist & responsive QA matrix
