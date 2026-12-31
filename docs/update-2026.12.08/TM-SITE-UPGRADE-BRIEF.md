# TM-Site — Upgrade Brief: Independent MongoDB Storefront APIs & Full Storefront Completion

**Repository:** <https://github.com/tuanmjnh/tm-site>  
**Role:** Independent public storefront/website with storefront-optimized data, APIs, and UX.  
**Goal:** Complete TM-Site by connecting directly to MongoDB via `@tuanmjnh/tm-mongo` + `mongoose`, owning its own models/repositories/services/APIs, and consuming shared collection contracts and libraries from `tm-platform` for data compatibility with `tm-admin`.

## 1. Agreed architecture

- `tm-site` and `tm-admin` are two independent apps that build, deploy, and run separately.
- TM-Site is authorized to connect directly to the shared MongoDB database (e.g. `sen-tuan`) via `@tuanmjnh/tm-mongo` and `mongoose`.
- TM-Site does not have to call Admin HTTP APIs to read products, categories, menus, posts/pages, or site configuration.
- TM-Site owns its own BFF/API routes, repositories, services, loaders, caching, filtering, aggregation, and storefront DTOs.
- `tm-platform` provides canonical collection data contracts, types, validation, constants, pure domain helpers, and shared Mongo connection helpers.
- TM-Site maintains its own Mongoose models and query logic; it must not import runtime models or the Mongo connection singleton from TM-Admin.
- Admin remains the master owner of catalog/content/menu/config data; Site reads directly according to the ownership matrix. Site's business write permissions must be explicitly defined, never inferred from read access.

**This supersedes earlier audit notes claiming that direct Mongo access from Site was an architectural mistake.** Direct Mongo access is the intended design; the implementation must be upgraded to be safe, accurate, and complete.

## 2. Baseline from the prior audit

Audited snapshot:

- Commit `8e08be0e719136970fef1e3146831857db10e78e`.
- `server/db/mongo.ts` already includes a Mongo connection path using `tm-mongo`/Mongoose.
- `server/db/tm-admin-repository.ts` already defines raw collection projections.
- `lib/config/env.ts` has modes `mongo`, `live`, `fixture`, and `unconfigured` with auto mode selection that needs verification.
- `server/loaders/storefront.ts` has both a direct Mongo branch and a live/API/fixture branch.
- Site already has BFF routes for bootstrap, catalog, content, search, orders, revalidation, health, etc.
- `lib/api/adapters.ts` already has a navigation adapter, but it flattens items and drops children/metadata.
- `MobileBottomNav` actually already consumes `navigation.bottomQuick`; do not repeat outdated claims that it is unwired.
- Cart provider still had some hardcoded coupon/shipping values; in the live path, checkout risked returning a synthetic fixture order instead of creating a real order.
- Product/article/sitemap loaders capped some paths at the first 50 results.
- Auth/account UI was not yet a complete session/auth implementation.
- No GitHub Actions workflow existed at baseline; package scripts lacked typecheck/test; `next.config.ts` ignored ESLint during build.

Agents must re-check the latest `main` before editing and tag each item: `confirmed`, `fixed`, `drift`, or `unknown`.

## 3. Read before editing

- `README.md`, `docs/**`, `docs/API_INTEGRATION.md`, `docs/BASELINE_AND_GAP_REPORT.md`.
- `lib/config/env.ts` and server-only config.
- `server/db/**`, `server/models/**` (if present), repositories, and loaders.
- `server/loaders/storefront.ts`.
- `lib/api/adapters.ts`, `lib/api/client.ts`.
- All API handlers under `app/api/**`.
- `components/layout/**`, `components/commerce/**`, account/auth components.
- `package.json`, `pnpm-lock.yaml`, `next.config.ts`, hosting configs, and CI.
- Shared contracts/versions in `tm-platform` and actual collection definitions in `tm-admin`.

Do not read or print secret values. Only report env variable names and configured/missing status.

## 4. MongoDB connection and server boundaries

### 4.1 Connection layer

Standardize `server/db/mongo.ts` against the real `@tuanmjnh/tm-mongo` API:

- Server-only; enforce the boundary clearly with `server-only` or the repository convention.
- Proper connection caching per process/serverless runtime — do not open a new connection per request.
- Support development hot reload without registering duplicate connections or models.
- Configure connect timeout, selection timeout, clean error paths, and credential-free logging.
- Database name must come explicitly from env. Do not silently fall back to another database.
- Production must never automatically fall back to fixtures or fake `live` data when Mongo config fails.
- Tests must be able to inject a test connection/URI and close it after the suite.

### 4.2 Site-owned model layer

- Define Site's own Mongoose schemas/models tailored to storefront queries.
- Point models explicitly at actual collection names; avoid wrong Mongoose auto-pluralization.
- Validate shapes against shared persisted-data contracts from `tm-platform`.
- Do not copy an independent TypeScript schema without parity tests.
- Do not import TM-Admin server models or repositories directly.
- Site-specific read models/projections are allowed, provided they do not silently alter persisted schemas/semantics.

If Site requires its own collections (cache, search analytics, revalidation, sessions, etc.), namespace them clearly and document Site as the owner; never create shadow collections for Admin-owned data without an explicit decision.

## 5. Repository / service / API architecture

Follow layers that fit the current structure; do not refactor everything just to rename folders.

```text
app/api/v1/...              # Request/response, validation, status codes
server/services/...         # Storefront use-cases/domain orchestration
server/repositories/...     # Mongoose queries, projections, pagination
server/models/...           # Local Mongoose models
server/db/...               # Mongo connection and model registry
lib/adapters/...            # DB/domain -> Site DTO mapping
lib/validators/...          # Request validation (shared schemas where appropriate)
```

Requirements:

- API routes must not contain long Mongo queries or complex business logic.
- Never return raw Mongoose documents; always serialize through DTOs and field allowlists.
- Validate query params/bodies with Zod/shared schemas.
- Provide consistent error envelopes/status codes, input limits, and rate limits for public write/search endpoints.
- Use minimal projections; guard against NoSQL injection, regex abuse, unbounded limits, and unsafe sort fields.
- Apply domain-based caching/revalidation; never cache private/customer-specific responses in shared CDNs.
- Log structured request correlation and errors without logging unnecessary PII.

## 6. Consuming shared contracts from `tm-platform`

Once `tm-platform` publishes the persisted data-contract package:

- Install the exact released version.
- Use schemas/types/constants from public exports.
- Write local Mongoose models with parity tests against the shared contracts.
- Keep persisted Mongo documents, domain models, and Site response DTOs separate.
- Put storefront-specific projections in Site adapters; do not modify shared contracts for a single UI need.
- Report new fields to Admin/Platform and follow versioning/migration rules.

Keep `@tuanmjnh/tm-admin-contracts` only if Site still uses valid HTTP API contracts/clients or utilities. Do not remove the dependency before verifying zero remaining imports/consumers.

## 7. Menu/navigation — P0 priority

Site must read menu collections directly from Mongo per the shared contract and preserve full structure.

### Data source

- `MenuGroup` and `MenuItem` (verify exact collection/field names against real Admin source).
- Group positions/locations: `header`, `footer`, `quick`, or other confirmed values.
- Parent-child hierarchy via `parentId` or the actual relation field.
- Localized label/href, `linkType`, active state, `sortOrder`, `openInNewTab`.

### Adapter/DTO

Do not reduce every node to `{ label, href }` during bootstrap. The Site DTO must preserve at least:

- `id`, `label`, `href`, `children`.
- `sortOrder`, group/position context.
- `linkType`, `openInNewTab`, active/visibility semantics required for rendering.
- locale-resolved values.

Do not expose unnecessary internal Mongo fields.

### UI behavior

- Desktop header: support nested dropdowns/mega-menus matching the configured depth and structure.
- Mobile sheet/drawer: support clear nested navigation with back/expand/collapse and accessible keyboard/focus behavior.
- Footer: render exact groups and children without flattening groups away.
- Bottom nav: continue using the wired `navigation.bottomQuick`; do not replace with static config. Provide a clear fallback when quick links are missing or insufficient.
- Deterministic handling for empty/disabled groups, inactive items, orphan parents, circular parents, external URLs, and locale fallbacks.
- Sanitize URLs and allow only safe protocols.

### Tests

- Tree ordering.
- Nested levels.
- Active/inactive groups and items.
- Orphan/cycle handling.
- Locale fallback.
- URL sanitization.
- Header/footer/quick position mapping.
- Desktop/mobile/bottom navigation rendering.

## 8. Storefront data loaders and catalog

Do not cap the storefront at the first 50 records.

### Product listing

- Repository queries must support page/cursor, bounded limit, category, text search, availability, featured flag, and verified sort keys.
- Run counts/facets only when needed; tune indexes to actual query patterns.
- Keep pagination consistent as data updates.
- Do not fetch 50 products and filter/sort/paginate in memory on large collections.

### Product detail

- Query directly by slug/index, locale, and status.
- Do not fetch page 1 and search for a slug in memory.
- Provide canonical/404 handling, variants, images, category breadcrumbs, and SEO mapping.

### Categories/content

- Server-side pagination for categories/posts/pages whenever counts may exceed limits.
- Align publication/active/locale semantics with Admin contracts.
- Avoid loading entire content collections into memory.

### Search

- Validate request schema, min/max query length, allowlisted filters/sorts, result limits, and timeouts.
- Avoid unescaped dynamic regexes or queries that easily trigger full collection scans.
- Document required indexes and fallback behavior if using Mongo text/search indexes.

### Sitemap/SEO

- Fetch all products/posts/pages/URLs using pagination, cursors, or valid partitioning.
- Never hard-cap at 50 entries.
- Respect published/active/canonical/redirect rules.
- Use a sitemap index if counts exceed single-sitemap limits.
- Use versioned/tagged cache/revalidation; never expose draft or private URLs.

## 9. Cart, checkout, orders, and inventory — critical

Never keep synthetic success in live/production paths.

### Current state to verify

The prior audit found localStorage cart state, hardcoded coupon/shipping values in the cart provider, and a fixture branch in `createPublicOrder()` that could return a fake `orderCode` in live mode. Re-verify before editing.

### Target behavior

1. Client cart state is UX only; the server must re-read current product/variant, price, stock/availability, and business rules.
2. Coupons, shipping fees, discounts, and taxes (if applicable) must come from managed configuration/data — never trust client values.
3. Provide a checkout preview/validation endpoint returning server-calculated totals.
4. On submit, the server recalculates and persists the order to the shared collection following the canonical contract.
5. Site must not arbitrarily mutate pricing/inventory master data; stock reservation/deduction must use appropriate atomic updates/transactions.
6. Support an idempotency key so double-clicks/retries do not create duplicate orders.
7. Maintain explicit pending/payment/confirmed/cancelled states; never mark an order paid without payment gateway confirmation.
8. Admin must be able to read and display orders created by Site.
9. If atomic stock/transaction guarantees are not yet met, keep production checkout disabled or inquiry-only — never return fake success.
10. Never store sensitive card data; store only necessary payment references and provider metadata.

Specific API paths proposed here are suggestions for the agent, not pre-existing APIs. Align them with the Admin data contract before implementing, reusing existing naming conventions where appropriate.

## 10. Authentication / account

- Audit the real session implementation; do not treat local state, toasts, or redirect stubs as complete auth.
- Do not expose profile or order-history APIs without trusted identity/session verification and ownership checks.
- Do not simulate successful sign-in.
- If OAuth/session is incomplete, keep the UI clearly gated; never let a default `authReady` flag make users appear logged in.
- Do not invent a custom auth protocol without checking shared platform/auth decisions.
- Session cookies must be `HttpOnly`, `Secure` in production, and use appropriate `SameSite`; verify sessions server-side on every private request.
- Account/order routes must not leak other customers' data via guessable order IDs.

## 11. Security / resilience / performance

- Server-only MongoDB URI.
- Least-privilege DB users where supported; separate dev/test/prod credentials.
- Disable verbose database debug logging in production to avoid leaking document data.
- Rate-limit public writes, search, contact, and lookup endpoints.
- Validate ObjectIds/slugs; never build raw queries from client-supplied objects.
- Apply safe projections and output encoding.
- Enforce timeouts, bounded pagination, and request cancellation where supported.
- Provide graceful error states; database outages must not fall back to fixtures in production.
- Cache public content with clear invalidation; never cache personal data.

## 12. Quality gates / CI

Create or complete the GitHub Actions workflow since the baseline snapshot had none.

Minimum scripts:

- `lint`
- `typecheck`
- `test` (unit + integration subset)
- `build`

Requirements:

- Commit the lockfile; pin the package manager version explicitly.
- Do not use `eslint.ignoreDuringBuilds: true` to mask lint failures; if a temporary migration is needed, track it and enforce lint independently in CI.
- Verify dependency compatibility: the snapshot had Next 15 and `eslint-config-next` 16 — verify and align major versions without blindly upgrading the entire stack without tests.
- Include repository tests with a test Mongo DB / memory server, contract tests, API tests, menu tests, and checkout/idempotency tests.
- Builds and tests must succeed from a clean checkout.
- Never use production MongoDB or production credentials in CI.

## 13. Docs to update

Update documentation to match the new code:

- `docs/ARCHITECTURE.md` or equivalent: direct Mongo, layer boundaries, independence.
- `docs/DATA_ACCESS.md`: env vars, database/collection access, ownership, local models, shared contracts.
- `docs/API_INTEGRATION.md`: clearly state direct Mongo as the source for content/catalog; Admin API is optional if still used.
- `docs/BASELINE_AND_GAP_REPORT.md`: remove stale findings, mark fixed/remaining items, and update commit SHA.
- `docs/CHECKOUT_FLOW.md`: server pricing, inventory, order persistence, idempotency, payment state.
- `docs/LOCAL_DEVELOPMENT.md`: secret-free sample env setup, seeds/fixtures, test commands.

Never include real connection strings in documentation.

## 14. Implementation phases

### Phase 0 — Audit & reconcile

- Confirm latest SHA and current code state.
- Cross-check Admin collection models and Platform contracts.
- Inventory Mongo modes, API routes, loaders, fixtures, dependencies, and stale docs.
- Do not modify code before confirming which datasource production uses.

### Phase 1 — Stabilize direct Mongo foundation

- Standardize connection lifecycle, env modes, model registry, and `server-only` boundaries.
- Establish direct Mongo as the sole production source; keep fixtures strictly for explicit dev/test use.
- Remove unsafe fallbacks without deleting optional integrations that still have consumers.

### Phase 2 — Build local model/repository layer

- Minimal models for menu/config/catalog/content matching verified contracts.
- Repository methods and indexes/query plans.
- Shared contract parity tests.

### Phase 3 — Complete navigation and storefront loaders

- Preserve menu tree/group metadata.
- Render header/footer/mobile/bottom nav from Admin config.
- Complete pagination for products/categories/content/search/detail/sitemap.

### Phase 4 — Commerce correctness

- Finalize shared order/inventory contracts with Admin/Platform.
- Preview, revalidation, idempotent order creation, and Admin visibility.
- Do not enable live checkout before integration tests pass.

### Phase 5 — Authentication and account

- Implement only after session/identity contracts are finalized.
- Enforce ownership checks on private order/profile access.

### Phase 6 — Quality/CI/docs/release

- Add CI, scripts, tests, and verify dependency compatibility.
- Run a production build (without deploying), update docs, and close stale issues.

## 15. Acceptance criteria

- [ ] TM-Site starts and operates independently without requiring the TM-Admin API to be online.
- [ ] Mongo connection is independent, server-only, pooled/cached per runtime, and does not open per request.
- [ ] Site local Mongoose models match `tm-platform` data contracts.
- [ ] Zero runtime model/repository imports from `tm-admin`.
- [ ] Production never falls back to fixtures or synthetic data.
- [ ] Header/footer/quick menus read directly from DB, preserving nested children, group/order/active/location/link metadata.
- [ ] Mobile bottom nav still consumes `bottomQuick` from Admin menus with controlled fallbacks.
- [ ] Product detail queries by slug; listing/search/filter/sitemap are not capped at the first 50 records.
- [ ] Cart totals/coupons/shipping are server-verified; clients cannot dictate prices.
- [ ] Checkout never returns synthetic success; valid orders persist per contract and appear in Admin.
- [ ] Idempotency/concurrency/privacy tests pass; production checkout stays disabled if invariants are unverified.
- [ ] Auth/account never simulate sessions; private data enforces authorization.
- [ ] CI runs lint/typecheck/test/build from a clean checkout.
- [ ] Docs match the current implementation.

## 16. Agent guardrails

Do NOT unilaterally:

- Delete the direct Mongo path — it is the intended architecture.
- Rename collections/fields or run production migrations.
- Grant broad write access to Site just because it holds a Mongo URI.
- Mutate master pricing/inventory or arbitrary order statuses from client input.
- Enable production checkout before transaction/atomicity/idempotency and Admin integration tests pass.
- Bypass RBAC/auth or public privacy safeguards.
- Merge to `main`, deploy, or rotate secrets without explicit approval.

## 17. Final report

Agents must report the commit SHA, active datasources per environment, connection lifecycle design, collection/model mapping, menu flow, loader/query pagination, checkout status, auth status, CI/test commands and outputs, updated docs, residual risks, and remaining owner decisions.
