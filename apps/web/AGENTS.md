# VesselJS Web Portal (`apps/web/`)

Zero-JS-budgeted HTML-first portal (`@ivkit/web`) for **`https://ivkit.sh`** built on **VesselJS `0.2.0-alpha.32`**, **React `19.3.1`**, **TypeScript `7.1.2`**, and **Bun `1.5.0`** inside the root Bun workspace.

## Commands

Run from repository root:

```sh
bun install --frozen-lockfile
bun run check:web
bun run build:web
bun --filter @ivkit/web explain -- / --json
bun --filter @ivkit/web explain -- /packages --json
bun test ./apps/web/scripts/
```

## Invariants

- **Zero-JS budgets:** `vessel.config.json` enforces `maxInitialJsBytes: 0` on `/` and `/packages`. Keep `app/layout.tsx`, `app/page.tsx`, and `app/packages/page.tsx` strictly HTML-only without `"use client"` or client hooks.
- **Fail-closed production catalog:** `src/server/catalog.server.ts` serves seed packages only when `IVKIT_API_URL` is unset. When `IVKIT_API_URL` is set, upstream timeouts or errors fail closed with an unavailable state.
- **Strict GET-only proxy:** `src/server/apiProxy.server.ts` allowlists `GET /health`, `GET /v1/packages`, and `GET /v1/packages/<owner>/<name>` (allowing dotted Blood names like `flatline.state` while rejecting traversal and encoded slashes), with a 5-second timeout and 1 MiB response cap.
- **Single root lockfile:** Never add a nested `apps/web/bun.lock` or `package-lock.json`.
