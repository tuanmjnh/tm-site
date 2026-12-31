# TM Admin / TM Site / TM Platform — Upgrade Briefs

**Document date:** 2026-12-08  
**Purpose:** Work package for AI coding agents to execute synchronized upgrades across all three repositories under a shared-MongoDB, independent-app architecture.

## Documents

1. [`TM-PLATFORM-UPGRADE-BRIEF.md`](./TM-PLATFORM-UPGRADE-BRIEF.md) — standardize collection schemas/contracts and shared libraries.
2. [`TM-ADMIN-UPGRADE-BRIEF.md`](./TM-ADMIN-UPGRADE-BRIEF.md) — standardize admin ownership, models, write permissions, menus, and business data.
3. [`TM-SITE-UPGRADE-BRIEF.md`](./TM-SITE-UPGRADE-BRIEF.md) — complete the storefront with an independent MongoDB connection and own repositories/services/APIs.

## Agreed architecture

- `tm-admin` and `tm-site` are two independent apps that can be built, deployed, and operated separately.
- Both may connect directly to shared MongoDB via `@tuanmjnh/tm-mongo` and `mongoose` (following the actual workspace package APIs), each with its own runtime connection lifecycle.
- `tm-admin` owns master data management: products, categories, menus, content, configuration, and back-office workflows.
- `tm-site` builds its own repositories, services, loaders, and storefront APIs; it does not have to call `tm-admin` HTTP APIs to read data.
- `tm-platform` provides shared data schema/contract definitions, constants, types, validation, domain helpers, and foundational libraries. It is not a required runtime service and does not hold a shared MongoDB connection between the two apps.
- Each app maintains its own Mongoose models, repositories, API handlers, and UI. Shared contracts define canonical data shapes; they do not force the two apps to share one Mongoose connection or runtime model instances.

## Dependency diagram

```text
                         tm-platform
           ┌────────────────────────────────────┐
           │ Collection/data contracts          │
           │ Shared domain rules & utilities    │
           │ tm-mongo connection helpers        │
           │ Optional API contracts             │
           └──────────────────┬─────────────────┘
                              │ npm packages
                 ┌────────────┴────────────┐
                 │                         │
          ┌──────▼──────┐           ┌──────▼──────┐
          │  tm-admin   │           │   tm-site   │
          │             │           │             │
          │ Own models  │           │ Own models  │
          │ Own repos   │           │ Own repos   │
          │ Own APIs    │           │ Own APIs    │
          │ Own UI      │           │ Own UI      │
          └──────┬──────┘           └──────┬──────┘
                 │                         │
                 └──────────┬──────────────┘
                            │
                   ┌────────▼────────┐
                   │ Shared MongoDB  │
                   │ e.g. sen-tuan   │
                   └─────────────────┘
```

## Non-negotiable rules

1. **Do not guess schemas.** Agents must read existing models, migrations, repositories, validators, API handlers, fixtures, and docs across all three repos before defining collection contracts.
2. **Do not rename collections/fields or mutate legacy data unilaterally.** Any breaking change requires a migration, compatibility plan, and owner approval.
3. **Do not share Mongoose runtime models or connections between apps.** Share neutral schemas/contracts and test parity; each app compiles models on its own connection.
4. **Read and write permissions must be scoped per collection.** `tm-site` may read the storefront data it needs; write operations such as orders, stock, and payments must follow approved contracts and write permissions.
5. **No synthetic success.** Checkout APIs must never return a successful order unless a valid order was persisted to the Admin-managed data source.
6. **Never expose secrets to the client.** Mongo URIs, API secrets, signing keys, and credentials exist only in server runtimes.
7. **Keep fixtures/mocks out of production paths.** Fixtures must be explicitly enabled for development/tests; production with missing configuration must fail clearly.
8. **Do not create a shared UI package just because both apps use React.** Follow `tm-platform`'s current ADR; prefer schemas/contracts/domain utilities. UI and theming stay owned by each app unless an explicit architectural decision changes that.

## Recommended implementation order

| Order | Repository | Required outcome |
|---|---|---|
| 1 | `tm-platform` | Canonical collection contracts and domain helpers grounded in real schemas; publishable version installable by both apps. |
| 2 | `tm-admin` | Contract-compatible models/validators/APIs; updated ownership, write permissions, and architecture docs; green CI. |
| 3 | `tm-site` | Independent Mongo connection; own models/repos/services/APIs; complete menus; catalog/search/SEO/checkout free of fake data. |
| 4 | All three | Integration/contract tests against a test DB; confirm Admin and Site read the exact same document shapes; green CI. |

Work may proceed in parallel where safe, but do not release dependent changes before their upstream contracts are finalized.

## AI coding agent workflow

- Read this file and the target repository's upgrade brief before editing code.
- Start with a read-only audit recording commit SHAs, package versions, current scripts, env variable names (never print secret values), models, collection names, indexes, and test coverage.
- Compare real code against docs; tag each item as `CONFIRMED`, `DRIFT`, or `UNKNOWN`. Do not turn assumptions into facts.
- Write a phased implementation plan listing files to modify before making large changes.
- Make small, tested changes per phase; never delete legacy paths before proving no consumers remain.
- Do not push directly to `main`, merge, deploy, run production data migrations, or rotate secrets without explicit approval.
- Finish by updating docs and reporting changed files, commands executed, test outputs, incomplete items, and open owner decisions.

## Repository baselines used when authoring these briefs

These are snapshots from a prior audit; agents must check the latest `main` before executing because commits may have changed.

- `tm-admin`: `a53960ecfd9c2df56bcec2b8c25311bfbc2e0f22` — <https://github.com/tuanmjnh/tm-admin/commit/a53960ecfd9c2df56bcec2b8c25311bfbc2e0f22>
- `tm-site`: `8e08be0e719136970fef1e3146831857db10e78e` — <https://github.com/tuanmjnh/tm-site/commit/8e08be0e719136970fef1e3146831857db10e78e>
- `tm-platform`: `c7589fa3b315c16e284cc57e1fb24cce0fdeaf7b` — <https://github.com/tuanmjnh/tm-platform/commit/c7589fa3b315c16e284cc57e1fb24cce0fdeaf7b>

## Overall definition of done

- Both apps install and run independently without requiring the other app to be online.
- Each app opens/closes its Mongo connection properly, handles concurrent requests, and avoids unintended duplicate connections/models.
- Both conform to the same collection/data contracts published from `tm-platform`.
- Admin-managed menus are read completely by Site, preserving groups, positions, ordering, active flags, parent-child links, and link metadata.
- Product/category/content queries cover the entire dataset, not just the first 50 records.
- Order creation and business mutations enforce write permissions, validation, idempotency, and concurrency handling; zero synthetic success.
- Zero internal fields or sensitive data leak through public APIs.
- CI enforces consistent lockfile/package-manager usage, typecheck, lint, tests, and builds across all three repos.
- Docs accurately reflect running code with setup, config, local development, test, and release instructions.
