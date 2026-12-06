# TM-Site — TM-Admin API Integration & BFF Guide

## 1. Canonical Packages

TM-Site consumes TM-Admin exclusively through the shared versioned packages published on npm:

- **`@tuanmjnh/tm-admin-contracts@0.2.0`** (`@tuanmjnh/tm-admin-contracts/public/v1`):
  - `createPublicAdminClient` — typed HTTP client for `/api/v1/public/*`
  - Zod v4 response/request schemas (`PublicBootstrapResponseSchema`, `PublicBrandingResponseSchema`, `PublicProductsResponseSchema`, `PublicPagesResponseSchema`, `PublicPostsResponseSchema`, `PublicRedirectLookupResponseSchema`, `PublicCreateInquiryRequestSchema`, `PublicCreateInquiryResponseSchema`)
  - Tree & path helpers (`buildPublicMenuTree`, `buildPublicCategoryTree`, `buildLocalizedPath`)
  - Privacy guard (`FORBIDDEN_PUBLIC_FIELDS`, `assertNoPrivatePublicFields`)
- **`@tuanmjnh/tm-core@0.6.0`**:
  - `formatCurrencyAmount` (respects `R-06` raw numeric values + `PublicCurrencyConfig`)
  - `formatDate`, `formatSeoTitle`, `countStats`
  - `sanitizePublicHref`, `normalizeRedirectFromPath`
  - `clampPagination`, `removeVietnameseAccents`, `redactSecrets`

## 2. Live TM-Admin Endpoints Consumed

- `GET /api/v1/public/bootstrap?locale=vi`
- `GET /api/v1/public/branding`
- `GET /api/v1/public/products?page=&limit=&locale=&categoryId=`
- `GET /api/v1/public/posts?page=&limit=&locale=&slug=`
- `GET /api/v1/public/pages?locale=&slug=`
- `GET /api/v1/public/redirects?path=`
- `POST /api/v1/public/inquiries`

## 3. TM-Site BFF Endpoints

- `GET /api/v1/public/bootstrap`
- `GET /api/v1/public/products`
- `GET /api/v1/public/products/[slug]`
- `GET /api/v1/public/categories`
- `GET /api/v1/public/search` (rate-limited, `no-store`)
- `GET /api/v1/public/content/[slug]`
- `GET /api/v1/public/redirects` (lookup by `?path=` or full list)
- `POST /api/v1/public/inquiries` (Zod-validated, same-origin verified, rate-limited, returns `ticketCode`)
- `POST /api/v1/public/contact` (compatibility alias forwarding to the canonical inquiry flow)
- `POST /api/v1/revalidate` (authenticated webhook cache invalidation using `TM_ADMIN_REVALIDATE_SECRET`)
- `GET /api/v1/health`

## 4. Environment Configuration (Server-Only)

Set in `.env.local` or deployment secrets (never prefix with `NEXT_PUBLIC_`):

- `APP_URL`: Canonical public URL of TM-Site.
- `TM_ADMIN_API_URL`: Base origin of your TM-Admin deployment (activates live mode automatically).
- `TM_ADMIN_API_TOKEN`: Optional server-only Bearer token.
- `TM_ADMIN_MEDIA_HOSTS`: Comma-separated approved image hostnames for `next/image`.
- `TM_SITE_DEFAULT_LOCALE`: `vi` or `en`.
- `TM_ADMIN_REVALIDATE_SECRET`: Shared webhook secret for tag invalidation.
