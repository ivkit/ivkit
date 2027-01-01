# IVPkg

**Package-first registry, capability inspector, and automated discovery indexer for the [Blood](https://github.com/anomalyco/blood) programming language.**

Built as a dual **Blood `0.0.28`** + **Bun `1.5.0`** monorepo with a zero-JS-budgeted **VesselJS** portal (`apps/web`) and native Blood HTTP API & discovery indexer services (`apps/api`, `apps/indexer`) designed for **Railway**.

## Workspace Layout

| Path | Package / App | Stack | Role |
| --- | --- | --- | --- |
| `packages/core` | `ivpkg.core` | Blood `0.0.28` (`caps: []`) | Package-first domain types, dotted ID validation, `package.blood` / `workspace.blood` parser, `.Git` `Dep` snippet renderer |
| `packages/store` | `ivpkg.store` | Blood `0.0.28` (`caps: []`) | `Store` service contract (`upsert`, `get`, `list`, `list_by_repo`, `search`), deterministic `Store.Memory`, seed entries |
| `apps/api` | `ivpkg.api` | Blood `0.0.28` (`pkg/http`) | Dual-stack Railway HTTP API (`/health`, `/v1/packages`, `/v1/packages/:owner/:name`) |
| `apps/indexer` | `ivpkg.indexer` | Blood `0.0.28` (`cli.Command`) | Scheduled repo discovery & manifest-sync worker (`--once`, `--dry-run`, `--json`) |
| `apps/web` | `@ivpkg/web` | Bun `1.5.0` · VesselJS `0.2.0-alpha.32` · React `19.3.1` | HTML-first portal (`https://ivpkg.sh`) with 0B initial JS routes, capability badges, and fail-closed API proxy |

## Quick Start

Requires **Blood `0.0.28`**, **Clang 16+**, and **Bun `1.5.0+`**.

```sh
blood pkg fetch
bun install --frozen-lockfile

# Verify Blood + Bun workspace, lint, and tests
bun scripts/check-workspace.ts
bun test ./scripts/ ./apps/web/scripts/
blood --frozen check && blood --frozen lint && blood --frozen lint --dead
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test

# Run the VesselJS portal locally (uses seed catalog when IVPKG_API_URL is unset)
bun run dev:web
```

## Railway Deployment

IVPkg ships three Railway service configs backed by two multi-stage Dockerfiles:

- `railway.web.toml` (`Dockerfile`) — `@ivpkg/web` VesselJS portal (`PORT=3000`, healthcheck `/api/health`; set `IVPKG_API_URL=http://ivpkg-api.railway.internal:8081`)
- `railway.api.toml` (`Dockerfile.blood`) — `ivpkg-api` Blood HTTP server (`PORT=8081`, healthcheck `/health`)
- `railway.indexer.toml` (`Dockerfile.blood`) — `ivpkg-indexer --once` scheduled Railway Cron worker

See [docs/architecture.md](docs/architecture.md) and [docs/vessel.md](docs/vessel.md) for details.

## License

Dual-licensed under your choice of [MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE).
