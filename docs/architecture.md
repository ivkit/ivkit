# IVPkg Architecture

## Dual Blood + Bun Workspace

IVPkg combines a Blood `0.0.28` workspace (`workspace.blood`) and a Bun `1.5.0` workspace (`package.json` + root `bun.lock`) in a single repository:

- **Blood members (`workspace.blood`):** `packages/core`, `packages/store`, `apps/api`, `apps/indexer`.
- **Bun workspace members (`package.json`):** `apps/web` (and any future TypeScript libraries placed under `packages/*` with a `package.json`).
- **Pure-Markdown `docs/` and zero Python/Node/npm:** Enforced automatically by `scripts/check-workspace.ts` and `scripts/architecture-budget.ts`.

## Package-First Registry Model

Every entry in `ivpkg.core` represents one installable `package.blood` identified by `PackageId { owner, name }` (e.g. `ivkit/claret`, `ivkit/flatline.state`, `ivkit/flatline.workflow`), linked to its parent `repo_slug` (e.g. `ivkit/flatline`) so multi-package workspaces group cleanly while exposing each package's exact `.Git` `Dep` snippet and capability (`caps`) list.

## Railway Multi-Service Topology

| Service | Config | Image | Port / Schedule |
| --- | --- | --- | --- |
| `ivpkg-web` | `railway.web.toml` | `Dockerfile` (`oven/bun:1.5.0-slim`) | `PORT=3000`, `GET /api/health` |
| `ivpkg-api` | `railway.api.toml` | `Dockerfile.blood` (`ubuntu:24.04` + Blood `0.0.28`) | `PORT=8081`, `GET /health` |
| `ivpkg-indexer` | `railway.indexer.toml` | `Dockerfile.blood` | Railway Cron (`ivpkg-indexer --once`) |

`ivpkg-api` binds dual-stack IPv6 (`[::]:$PORT` with `v6_only: false`, IPv4 fallback) so `ivpkg-web` can reach it over Railway's private IPv6 network (`IVPKG_API_URL=http://ivpkg-api.railway.internal:8081`). Public HTTPS terminates at Railway's edge proxy.

## Canonical Domains

- **IVPkg registry:** `https://ivpkg.sh` (`ivpkg.dev` and `ivpkg.org` redirect to `https://ivpkg.sh`).
- **IVKit packages:** `https://ivkit.sh` (`ivkit.dev` and `ivkit.org` redirect to `https://ivkit.sh`).
