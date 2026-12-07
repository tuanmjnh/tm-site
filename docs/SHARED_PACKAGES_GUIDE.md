# TM-Site — Shared Packages Guide (`@tuanmjnh/*` from `tm-platform/packages`)

> **Date:** 2026-12-07
> **Source workspace:** `d:\Applications\tm-platform\packages`
> **Target app:** `tm-site` (Next.js 15 App Router · React 19 · TypeScript · Tailwind CSS v4)

This guide audits every package in `tm-platform/packages` and specifies which shared libraries `tm-site` **already uses**, **should adopt immediately**, **may adopt optionally**, or **must never import**.

---

## 1. Decision Matrix for TM-Site

| Package | Version | Status in TM-Site | Role & Recommendation |
|---|---|---|---|
| `@tuanmjnh/tm-admin-contracts` | `0.2.0` | **Installed & Active** | Canonical Zod v4 DTOs & typed clients (`public/v1`, `service/v1`, `common`, `types`). Extend here when adding `portal/v1`, `auth-config`, or storefront `checkout` contracts. |
| `@tuanmjnh/tm-core` | `0.6.0` | **Installed & Active** | Framework-free helpers: `formatCurrencyAmount`, `formatDate`, `formatSeoTitle`, `resolveLocalized`, `sanitizePublicHref`, `sanitizeSvg`, `clampPagination`, `removeVietnameseAccents`, `redactSecrets`, `normalizeRedirectFromPath`, `buildTree`. |
| `@tuanmjnh/tm-auth` | `0.1.0` | **Recommended Now** | Framework-free auth session manager (`createAuthSessionManager` with SSR-safe single-flight refresh) + WebCrypto HS256 JWT verifier (`createHmacJwtVerifier`) + `AuthSession` / `AuthUser` / `AuthError` types. Use for `tm-site` Google/Customer session orchestration instead of custom auth boilerplate. |
| `@tuanmjnh/tm-types` | `0.2.0` | **Optional Now** | Minimal shared TypeScript interfaces (`ApiResponse<T>`, `PaginationParams`). Helpful if standardizing `tm-site`'s internal `/api/v1/*` BFF responses alongside `tm-admin-contracts`. |
| `@tuanmjnh/tm-validators` | `0.3.0` | **Optional Now** | Minimal Zod v4 helpers (`PaginationParamsSchema`, `ApiErrorSchema`, `ApiResponseSchema`). |
| `@tuanmjnh/tm-ai-client` | `0.7.0` | **Optional (Server-Only)** | Use only if adding a server-proxied AI shopping/FAQ assistant on `tm-site` (never expose API keys in browser bundles). |
| `@tuanmjnh/tm-chrome-ai` | `0.3.0` | **Optional (Browser)** | Use only if adding optional on-device Chrome Gemini Nano summarization/translation for product specs/articles. |
| `@tuanmjnh/tm-storage` | `0.2.0` | **Optional (Server-Only)** | Use only if `tm-site` accepts customer file uploads (e.g., warranty claim photos) through a BFF upload route. |
| `@tuanmjnh/tm-utils` | `0.1.1` | **Skip** | Currently exports only `deviceCredentialScope` and `aiError`; unrelated to public storefront features. |
| `@tuanmjnh/tm-cut-core` | `0.1.3` | **Do Not Use** | Video editing engine for TMCut; unrelated domain. |
| `@tuanmjnh/tm-hub-client` | `1.2.3` | **Do Not Use** | Control-plane SDK for TM-Hub; must not be coupled to public catalog/storefront flows. |
| `@tuanmjnh/tm-mongo` | `0.1.1` | **Installed & Active (Server-Only)** | Pooled fail-fast MongoDB connection manager injected with `mongoose` (`server/db/mongo.ts`) to read real TM-Admin collections directly when `MONGODB_URI` is configured. Strictly guarded by `import 'server-only'`, private-field exclusion projections, and `@tuanmjnh/tm-admin-contracts/public/v1` `parsePublicContract` + `assertNoPrivatePublicFields`. |
| `@tuanmjnh/tm-nuxt` | `0.1.0` | **Forbidden in TM-Site** | Nuxt 4 / Vue peer dependencies; incompatible with Next.js / React 19. |
| `@tuanmjnh/tm-ui` | `0.4.0` | **Forbidden in TM-Site** | Vue 3 / Nuxt UI components (`@nuxt/ui`, `@vueuse/core`); `tm-site` owns React 19 + shadcn/ui primitives under `components/ui/*`. |

---

## 2. Immediate Adoption Guide (React 19 / Next.js 15)

### 2.1 `@tuanmjnh/tm-admin-contracts` (`0.2.0`)
- **Subpath imports:**
  - `@tuanmjnh/tm-admin-contracts/public/v1` — `createPublicAdminClient`, `PublicAdminClientError`, `assertNoPrivatePublicFields`, `FORBIDDEN_PUBLIC_FIELDS`, `buildPublicMenuTree`, `buildPublicCategoryTree`, `buildLocalizedPath`, and Zod v4 schemas (`PublicBootstrapResponseSchema`, `PublicBrandingResponseSchema`, `PublicPushConfigResponseSchema`, `PublicProductsResponseSchema`, `PublicPagesResponseSchema`, `PublicPostsResponseSchema`, `PublicRedirectsResponseSchema`, `PublicRedirectLookupResponseSchema`, `PublicCreateInquiryRequestSchema`, `PublicCreateInquiryResponseSchema`).
  - `@tuanmjnh/tm-admin-contracts/service/v1` — `createServiceAdminClient`, `ServiceSummaryResponseSchema`, `ServiceCatalogResponseSchema`, `ServiceOrdersResponseSchema` (**server-only**, authenticated with `X-Service-Key`).
- **Rule:** Never import `@tuanmjnh/tm-admin-contracts/service/v1` in `'use client'` files. Keep all `createPublicAdminClient` and `createServiceAdminClient` calls inside `lib/api/*` (guarded with `import 'server-only'`) and `server/loaders/*`.

### 2.2 `@tuanmjnh/tm-core` (`0.6.0`)
Already installed in `tm-site`. Replace any local duplicate formatters or sanitizers with `@tuanmjnh/tm-core` exports:
- **Money & Date Formatting:** `formatCurrencyAmount`, `formatDate`
- **Localization & Text:** `resolveLocalized`, `removeVietnameseAccents`, `formatSeoTitle`
- **Security & URLs:** `sanitizePublicHref`, `sanitizeSvg`, `redactSecrets`, `normalizeRedirectFromPath`
- **Tree & Pagination:** `clampPagination`, tree builders

### 2.3 `@tuanmjnh/tm-auth` (`0.1.0`) — Recommended for Customer Auth
Install `@tuanmjnh/tm-auth` in `tm-site` when implementing Phase 4 (Google Sign-In + Customer Session):
- **`createAuthSessionManager(provider)`** (`AuthSessionManager`):
  - Per-instance, SSR-safe session manager (`getState`, `loadSession`, `refresh`, `signOut`, `subscribe`, `dispose`).
  - Built-in single-flight `refresh()` deduplication so concurrent API 401s or React hook mounts only trigger one `/api/v1/auth/refresh`.
- **`createHmacJwtVerifier(options)`** (`@tuanmjnh/tm-auth` -> `adapters/customJwt`):
  - Edge/Node-compatible WebCrypto HS256 JWT verifier with strict `alg`, `iss`, `aud`, `exp`, and `nbf` verification.
  - Can verify `tm-site` BFF session cookies or delegated customer session tokens issued by `tm-admin`.
- **Canonical Types (`AuthUser`, `AuthSession`, `AuthCapabilities`, `AuthError`):**
  - Keep the exact same session model already adopted by `tm-admin` (`server/auth/session.ts` -> `toTmAuthSession`).
  - Store `customerCode`, `segment`, `loyaltyPoints`, and `authProvider: 'google'` in `AuthUser.claims`.

---

## 3. Contract Expansion Roadmap (`tm-admin-contracts`)

When implementing Customer Google Auth (`D3`) and Authoritative Checkout (`D5`), publish schema additions in `@tuanmjnh/tm-admin-contracts` **before** building UI forms in `tm-site`:

1. **Auth Config & Google OAuth Exchange (`public/v1` + `service/v1`):**
   - `PublicAuthConfigResponseSchema`: `{ googleEnabled: boolean, googleClientId: string }` (never exposes `GOOGLE_CLIENT_SECRET`).
   - `ServiceCustomerOAuthExchangeRequestSchema` & `ServiceCustomerOAuthExchangeResponseSchema`: verifies Google identity claims (`provider: 'google'`, `providerSubject`, `email`, `emailVerified`, `displayName`, `avatarUrl`) and returns governed `Account` + `Customer` DTO + active status.
2. **Customer Portal v1 (`portal/v1`):**
   - `PortalProfileResponseSchema` / `PortalProfilePatchSchema`
   - `PortalOrdersResponseSchema` (matching live `GET /api/v1/portal/my-orders`)
   - `PortalQuotationsResponseSchema` + `PortalQuotationActionSchema` (matching live `GET/POST /api/v1/portal/my-quotations`)
3. **Authoritative Checkout (`portal/v1` or `service/v1`):**
   - `CheckoutPreviewRequestSchema` / `CheckoutPreviewResponseSchema` (recalculates authoritative prices, promo eligibility, shipping fee, tax)
   - `CheckoutSubmitRequestSchema` / `CheckoutSubmitResponseSchema` (enforces `X-Idempotency-Key`, atomic stock deduction, and returns canonical `orderCode`).
