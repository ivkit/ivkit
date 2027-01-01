---
name: vesseljs
description: Build, debug or review IVKit's VesselJS (vessel-react) portal in apps/web/. Use for TypeScript and React routes, server loaders, hydration, zero-JS budgets, API proxying to apps/api, and Docker or Railway builds.
---

# VesselJS in IVKit

Start with the [VesselJS build and verification guide](../../../docs/vessel.md) and [apps/web/AGENTS.md](../../../apps/web/AGENTS.md). Resolve exact versions from [apps/web/package.json](../../../apps/web/package.json) and the root [bun.lock](../../../bun.lock) (`vessel-react@0.2.0-alpha.32`, `react@19.3.1`, Bun `1.5.0`).

## Rendering & Zero-JS Budget Rules

- Use Vessel file routing under `apps/web/app/`. Export a named `load` function beside the default component, typed with `PageProps<typeof load>`, and use HTTP verb exports in `route.ts` for API endpoints.
- Keep private server code in `apps/web/src/server/*.server.ts` and import it only from server loaders or `route.ts` handlers. Never leak `IVKIT_API_URL`, internal tokens, or private upstream errors to the browser.
- Keep `apps/web/app/layout.tsx`, `/`, and `/packages` strictly HTML-only so direct visits ship **0 bytes of initial JS**, enforced by [apps/web/vessel.config.json](../../../apps/web/vessel.config.json). Verify with `bun --filter @ivkit/web explain -- / --json` and `/packages`.

## Backend Proxy & Fail-Closed Contract

- Browser requests to `/api/v1/*` route through `apps/web/app/api/v1/[...path]/route.ts` and `apps/web/src/server/apiProxy.server.ts`.
- Preserve the strict `GET`-only path allowlist (`/health`, `/v1/packages`, `/v1/packages/<owner>/<name>` allowing dotted Blood package names like `flatline.state` while rejecting `..`, encoded slashes, and control characters), timeout (`5s`), and response byte cap (`1 MiB`).
- Keep `apiProxy.server.ts` a pure pass-through (`503` when `IVKIT_API_URL` is unset).
- In `apps/web/src/server/catalog.server.ts`: when `IVKIT_API_URL` is **unset** (local preview), serve the deterministic seed catalog; when `IVKIT_API_URL` **is set** (Railway), **fail closed** with an explicit unavailable state on timeout/5xx — never silently substitute seed rows in production.
