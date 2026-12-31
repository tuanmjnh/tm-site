<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Lockfile & Dependency Rules

- **Single lockfile only:** Only keep and commit `pnpm-lock.yaml`. Never commit `package-lock.json`, `bun.lock`, or `bun.lockb` (all are ignored in `.gitignore`).
- **Keep lockfile in sync:** Every change to `package.json` must update `pnpm-lock.yaml` using `pnpm install` (or `pnpm install --lockfile-only`) in the same change/commit.
- **External tool sync (e.g. AI Studio using npm):** If an external tool modifies `package.json`, run `pnpm install` locally and commit both `package.json` and `pnpm-lock.yaml` before pushing to GitHub CI.
- **Strict CI installs:** Keep `pnpm install --frozen-lockfile` in `.github/workflows/*.yml`; do not replace it with `npm install`, `npm ci`, or non-frozen installs.

