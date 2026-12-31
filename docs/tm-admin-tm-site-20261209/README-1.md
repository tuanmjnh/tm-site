# TM Ecosystem — Data Contracts, Google Maps, 3D Product & Media AI Upgrade

**Document date:** 2026-12-09  
**Scope:** `tuanmjnh/tm-platform`, `tuanmjnh/tm-admin`, `tuanmjnh/tm-site`  
**Purpose:** Work specification for AI coding agents. This is an upgrade spec, not a claim that the code has already been modified.

## 1. Documents by repository

| Repository | Document | Focus |
|---|---|---|
| `tm-platform` | [TM-PLATFORM-DATA-CONTRACTS-UPGRADE.md](./TM-PLATFORM-DATA-CONTRACTS-UPGRADE.md) | Extend `tm-data-contracts`: company addresses + Google Maps pins, `model3d`, media asset contracts, usage tracking, versioning |
| `tm-admin` | [TM-ADMIN-MEDIA-COMPANY-PRODUCT-UPGRADE.md](./TM-ADMIN-MEDIA-COMPANY-PRODUCT-UPGRADE.md) | Manage addresses, 3D products, Media Library, 3D uploads, AI Media Assistant, and approval workflows |
| `tm-site` | [TM-SITE-STOREFRONT-MAP-3D-UPGRADE.md](./TM-SITE-STOREFRONT-MAP-3D-UPGRADE.md) | Independent MongoDB connection, reading shared collections with own models/repositories, map and Three.js rendering, public DTO protection |

## 2. Agreed architecture

```text
                  @tuanmjnh/tm-data-contracts
                 Zod schemas / TS types / registry
                         (tm-platform)
                          /         \
                         /           \
              tm-admin                 tm-site
        Next.js + Mongoose        Next.js + Mongoose
        own models / APIs         own models / APIs
              |                         |
              +------ MongoDB ----------+
                    shared collections
```

- `tm-platform` only provides **data contracts, types, validators, collection metadata, and pure helpers**. It does not export Mongoose models, DB connections, API routes, or UI components.
- `tm-admin` and `tm-site` have independent runtimes, MongoDB connections, Mongoose models, repositories, services, APIs, deployments, and releases.
- `tm-admin` owns master data management: company/location info, menus, products, categories, content, and Media Library.
- `tm-site` builds its own storefront APIs/read models and queries MongoDB directly via `tm-mongo` + `mongoose`; it does not need to call TM-Admin HTTP APIs.
- Sharing a database/collections **does not mean unrestricted writes across apps**. Read/write permissions must be declared per collection and operation; orders, stock, and payments require an owner decision before enabling production checkout.

## 3. Reviewed baseline

The SHAs below reflect the `main` state inspected when preparing these documents; agents must re-check `HEAD` before making changes because repositories may have moved forward.

| Repository | Reviewed `main` commit | Key observations |
|---|---|---|
| `tm-platform` | `89ef12c4afbd91fd619ff3897aa5117808355fe8` | `@tuanmjnh/tm-data-contracts` is at `0.1.1`, `DATA_CONTRACT_SCHEMA_VERSION` is `1.0.0`; `config.ts` supports string/localized/legacy array for `CompanyDocSchema.address`; `catalog.ts` lacks `model3d`; registry does not yet register `media_assets`. |
| `tm-admin` | `4499b246af0dec0076ff8b241d865a97b0688dbf` | Uses `tm-data-contracts@0.1.1`; `Company.ts` only has `address: string`; `Product.ts` lacks `model3d`; `MediaAsset` and Media Center exist but do not yet support `model3d`; upload allowlist currently covers images/PDF/video/audio. |
| `tm-site` | `8e08be0e719136970fef1e3146831857db10e78e` | Has `mongoose`, `tm-mongo`, and Mongo connection manager; currently has native Mongo repository queries and own APIs. Needs standardized models/repositories using shared contracts plus map/3D renderers; `tm-data-contracts` was not yet declared in `package.json` at baseline. |

### Reviewed source files

- Platform: [config.ts](https://github.com/tuanmjnh/tm-platform/blob/main/packages/tm-data-contracts/src/config.ts), [catalog.ts](https://github.com/tuanmjnh/tm-platform/blob/main/packages/tm-data-contracts/src/catalog.ts), [registry.ts](https://github.com/tuanmjnh/tm-platform/blob/main/packages/tm-data-contracts/src/registry.ts), [common.ts](https://github.com/tuanmjnh/tm-platform/blob/main/packages/tm-data-contracts/src/common.ts), [tm-data-contracts README](https://github.com/tuanmjnh/tm-platform/blob/main/packages/tm-data-contracts/README.md).
- Admin: [Company.ts](https://github.com/tuanmjnh/tm-admin/blob/main/server/models/Company.ts), [Product.ts](https://github.com/tuanmjnh/tm-admin/blob/main/server/models/Product.ts), [MediaAsset.ts](https://github.com/tuanmjnh/tm-admin/blob/main/server/models/MediaAsset.ts), [storage.ts](https://github.com/tuanmjnh/tm-admin/blob/main/server/media/storage.ts), [MediaView.tsx](https://github.com/tuanmjnh/tm-admin/blob/main/components/admin/views/MediaView.tsx), [AI client](https://github.com/tuanmjnh/tm-admin/blob/main/server/ai/client.ts).
- Site: [Mongo connection](https://github.com/tuanmjnh/tm-site/blob/main/server/db/mongo.ts), [Mongo repository](https://github.com/tuanmjnh/tm-site/blob/main/server/db/tm-admin-repository.ts), [storefront loaders](https://github.com/tuanmjnh/tm-site/blob/main/server/loaders/storefront.ts), [package.json](https://github.com/tuanmjnh/tm-site/blob/main/package.json).

## 4. Proposed design decisions

### 4.1 Company addresses: keep legacy `address`, add canonical `addresses[]`

In TM-Admin, `Company.ts` currently defines `address` as a string. In `tm-data-contracts/config.ts`, `address` also supports localized objects and legacy arrays. Do not change `address` directly from a string to an array, because that risks breaking existing readers/writers of `company.address`.

Recommendation:

- Keep `address` for backward compatibility.
- Add `addresses: CompanyAddressDoc[]` as the new canonical locations list.
- Each item carries `mapEmbed?: CompanyAddressMapEmbed`, along with `id`, `label`, `address`, `fullAddress`, `phone`, `email`, `isDefault`, `isActive`, and `sortOrder`.
- `mapEmbed` stores location data (Google Place ID, query, or latitude/longitude pair) — **never raw iframe HTML**.
- Site/Admin construct the iframe URL from validated metadata and a domain/API-restricted API key. When map config is absent, still show the address and a Google Maps link.

Google Maps Embed API renders maps via iframe `src`, supports address queries or Place IDs, and requires an API key restricted by referrer/API. See [Embed a map](https://developers.google.com/maps/documentation/embed/embedding-map) and [API key setup](https://developers.google.com/maps/documentation/embed/get-api-key).

### 4.2 Product `model3d`: keep shape simple with asset management support

Recommended v1 shape:

```ts
model3d?: {
  url: string;                 // Primary GLB/GLTF URL
  posterUrl: string;           // Preview/fallback image, required when model3d is present
  usdzUrl?: string;             // Optional Apple Quick Look / AR asset
  autoRotate?: boolean;        // default false
  format?: 'glb' | 'gltf';     // default 'glb'
  assetId?: string;            // MediaAsset _id for usage tracking
  posterAssetId?: string;
  usdzAssetId?: string;
  cameraControls?: boolean;    // default true
  autoPlayAnimation?: boolean; // default false
}
```

Notes: `url`, `posterUrl`, `usdzUrl`, and `autoRotate` are enough to prototype a viewer, but lack format, asset ownership, safe usage tracking/deletion, and basic controls. The extra fields above remain compact while solving most operational needs. `posterUrl` should be required whenever `model3d` exists; the viewer must always have a poster fallback.

- Prefer **GLB** for the main model file since it bundles geometry/materials/textures into a single deliverable file; support GLTF when a multi-resource pipeline is needed.
- Three.js uses `GLTFLoader` for glTF 2.0/GLB; `usdzUrl` is not passed to `GLTFLoader`.
- USDZ powers Apple Quick Look on iOS/iPadOS; keep it as a separate optional AR asset. See [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html), [Three.js loading models](https://threejs.org/manual/pages/loading-3d-models.html), and [Apple Quick Look](https://developer.apple.com/documentation/quicklook/).
- Do not put renderer-specific camera vectors, shaders, Three.js scene graphs, or complex animation metadata into the persisted product contract in v1. Defer advanced viewer config until real use cases arise.

### 4.3 File management and AI

Do not build a brand-new File Manager: TM-Admin already has `MediaAsset`, `MediaView`, and storage adapters for local/Cloudinary/S3-R2. **Upgrade the existing Media Center** into the unified asset hub, adding the 3D media type, asset references, versioning/lifecycle, and large-file uploads.

Embed the AI Media Assistant inside TM-Admin's Media Center and Product editor. Do not place AI file generation inside `tm-platform`: Platform holds pure contracts, while Admin manages providers, jobs, output assets, and publish approvals. The current AI client is mainly verified for chat/model discovery; do not assume every provider supports image or 3D generation. Capabilities must be explicitly declared and checked before exposing actions.

## 5. Rollout order

1. **P0 — tm-platform:** finalize schemas and tests; publish a backward-compatible minor release of `tm-data-contracts`.
2. **P0 — tm-admin:** update Company/Product/MediaAsset models, dry-run migration, address and 3D management UI.
3. **P0 — tm-site:** adopt the new contracts, own Mongoose models/repositories/APIs, safely render maps and 3D models.
4. **P1 — Media lifecycle:** direct-to-object-storage large uploads, asset usages, versioning, derivatives, orphan detection.
5. **P1 — AI Media Assistant:** metadata + image operations first; capability-gated image/file generation; 3D generation in a separate phase.
6. **P2 — Cross-app optimization:** contract conformance CI, revalidation events/webhooks, data ownership matrix, monitoring.

## 6. How to brief an AI agent

Open the corresponding MD file in the target repository and ask the agent to:

1. Read `AGENTS.md`, README, ADRs, current source code, and record the `HEAD` commit.
2. Audit real files/fields/routes before editing; update the plan if the code has evolved.
3. Implement in phases — do not skip checks or strip compatibility just to get a green build.
4. Create dry-run migrations and test both old and new documents; never overwrite legacy data without a reviewed report.
5. Commit only to a separate branch; do not merge or deploy to production without owner approval.
6. Report changed files, test commands/outputs, migration counts, residual risks, and open owner decisions.
