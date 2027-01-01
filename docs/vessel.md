# VesselJS Portal Guide (`apps/web/`)

`apps/web/` runs **VesselJS** (`vessel-react@0.2.0-alpha.32`), **React `19.3.1`**, and **TypeScript `7.1.2`** on **Bun `1.5.0`** inside the root Bun workspace.

## Commands

Run from repository root:

```sh
bun install --frozen-lockfile
bun run dev:web
bun run check:web
bun run build:web
bun --filter @ivkit/web explain -- / --json
bun --filter @ivkit/web explain -- /packages --json
bun test ./apps/web/scripts/
```

## Zero-JS Route Budgets

`apps/web/vessel.config.json` pins `maxInitialJsBytes: 0` for `/` and `/packages`. Keep `apps/web/app/layout.tsx`, `app/page.tsx`, and `app/packages/page.tsx` strictly HTML-only without client-side hooks or `"use client"` directives.

## Server-Side API Proxy & Fail-Closed Behavior

- `apps/web/src/server/apiProxy.server.ts` proxies `GET /api/v1/health`, `GET /api/v1/packages`, and `GET /api/v1/packages/<owner>/<name>` to `IVKIT_API_URL` with path-traversal protection, a 5-second timeout, and a 1 MiB response cap.
- When `IVKIT_API_URL` is unset (local preview), `catalog.server.ts` serves the deterministic seed catalog and `/api/v1/*` returns `503`.
- When `IVKIT_API_URL` is set (Railway), `/packages` fails closed with an unavailable notice if `ivkit-api` is unreachable or returns 5xx.
