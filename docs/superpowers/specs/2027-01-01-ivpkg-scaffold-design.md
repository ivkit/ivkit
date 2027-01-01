# `ivpkg` Monorepo Scaffold Design

**Date:** 2027-01-01
**Target path:** `/Users/seanknowles/Documents/Projects/blood-works/ivpkg`
**Brand / Domain:** `IVPkg` (`ivpkg.dev` / `ivpkg.sh` / `ivpkg.org`, GitHub org `github.com/ivpkg`)

---

## 1. Intent and Why

`ivpkg` is a modern Blood package registry and capability inspector (sibling to `IVKit` at `github.com/ivkit`). Blood `0.0.28` fetches third-party packages via `.Git { url, tag | branch | rev, path? }` with explicit `caps` and `Grant` declarations, and there is no package-first registry tailored to inspecting Blood capabilities and generating copy-paste `Dep` blocks.

Before building indexing pipelines or database persistence, we want a rock-solid, zero-drift project scaffold at `/Users/seanknowles/Documents/Projects/blood-works/ivpkg` inheriting the engineering discipline proven in `flatline`:

- Dual **Blood `0.0.28`** + **Bun `1.5.0`** workspace monorepo (`packages/` + `apps/`)
- A single **VesselJS** (`vessel-react`) frontend portal in `apps/web/`
- Native Blood domain, storage boundary, and HTTP API service built for a clean two-service deployment on **Railway**
- Reusable agent skills, linting rules, architecture budgets, SHA-pinned CI, and Railway Docker builds ported cleanly from `flatline` with zero stale Flatline references.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Clean dual workspace:** Root `workspace.blood` (Blood `0.0.28`) and root `package.json` + single root `bun.lock` (Bun `1.5.0` workspaces) coexisting cleanly across `packages/` and `apps/`.
2. **Package-first registry model (`jsr.io` / `crates.io` style):**
   - Each registry entry represents **one installable `package.blood`** (`owner/package_name`, e.g. `ivkit/claret`, `ivkit/flatline.state`, `ivkit/flatline.workflow`), linked to its parent repository slug (`ivkit/flatline`) so multi-package workspaces group cleanly while every package surfaces its exact `.Git { url, tag, path? }` `Dep` snippet and exact `caps` badge set.
3. **Minimal working vertical slice (Approach A):**
   - `packages/core` (`ivpkg.core`, `caps: []`) — pure Blood domain model (`PackageId`, `GitSource`, `Capability`, `PackageEntry`), validation (allowing dotted Blood package names like `flatline.state`), minimal `package.blood` / `workspace.blood` metadata parser, and valid `Dep { ... }` snippet rendering, verified with unit + `pkg/verify` property tests.
   - `packages/store` (`ivpkg.store`, `caps: []`) — `Store` service contract (`upsert`, `get`, `list`, `list_by_repo`, `search`) + `Store.Memory` layer and deterministic seed helper (`ivkit/claret`, `ivkit/flatline.state`, `ivkit/flatline.workflow`).
   - `apps/api` (`ivpkg.api`) — native Blood `0.0.28` HTTP server (`pkg/http`) exposing `GET /health`, `GET /v1/packages` (optional `?q=` / `?repo=` filtering), and `GET /v1/packages/:owner/:name`, bound to `0.0.0.0:$PORT` (default `8081`).
   - `apps/indexer` (`ivpkg.indexer`) — native Blood `0.0.28` scheduled discovery & manifest-sync worker skeleton (`--once` / `--dry-run`) designed to run as a **Railway Cron** (or durable worker using `ivkit/flatline` in M1): discovers public Blood repos via GitHub search (`package.blood`, `workspace.blood`, `topic:blood-lang`, `topic:ivpkg`), extracts member manifests through `ivpkg.core`, and upserts discovered packages into `ivpkg.store`.
   - `apps/web` (`@ivpkg/web`) — VesselJS (`vessel-react@0.2.0-alpha.32`) + React `19.3.1` + TypeScript `7.1.2` portal with HTML-only `app/layout.tsx`, zero-JS routes (`/`, `/packages`), `GET /api/health`, strict allowlisted server proxy `app/api/v1/[...path]/route.ts` → `IVPKG_API_URL`, `404.tsx`, `error.tsx`, and `vessel.config.json` enforcing `maxInitialJsBytes: 0` on `/` and `/packages`.
4. **Complete Railway multi-service readiness:**
   - `Dockerfile` + `railway.web.toml` for `apps/web` (`oven/bun:1.5.0-slim`, non-root `bun` user, `healthcheckPath = "/api/health"`, `PORT=3000`).
   - `Dockerfile.blood` + `railway.api.toml` + `railway.indexer.toml` for `apps/api` and `apps/indexer` (`ubuntu:24.04`, SHA-256-verified Blood `0.0.28` via `scripts/install-blood-linux.sh`, non-root `ivpkg` user, building both `ivpkg-api` and `ivpkg-indexer` binaries in one shared Blood image; `railway.api.toml` runs `ivpkg-api` with `healthcheckPath = "/health"`, `railway.indexer.toml` runs `ivpkg-indexer --once` on a Railway cron schedule).
5. **Ported agent skills & engineering guardrails from `flatline`:**
   - Port 18 reusable skills under `.agents/skills/`, `.agents/README.md`, root `AGENTS.md` + child `packages/AGENTS.md` & `apps/web/AGENTS.md`, `GEMINI.md`, `.gemini/settings.json`, `.geminiignore`, `.opencode/opencode.jsonc`, and `blood-lint.json`.
   - Port and adapt `scripts/check-workspace.ts`, `scripts/architecture-budget.ts`, clean zero-legacy `scripts/architecture-budget.json`, and `scripts/install-blood-linux.sh`.
6. **CI, security & legal foundations:**
   - `.github/actions/setup-blood/action.yml`, SHA-pinned `.github/workflows/ci.yml`, `.github/dependabot.yml`.
   - Dual `LICENSE-MIT` + `LICENSE-APACHE` (`IVPkg contributors`), `SECURITY.md`, `CONTRIBUTING.md`, `.gitignore`, `.dockerignore`, `.gitattributes`, `README.md`, and clean local git repo (`main`).

### Non-Goals (for this scaffold)
- Provisioning live Railway projects/services or deploying to `ivpkg.dev` yet.
- Live authenticated GitHub API crawling (wired into `apps/indexer` in Milestone 1 once Postgres + `GITHUB_TOKEN` + optional `ivkit/flatline` durable scheduling are added — the scaffold ships `apps/indexer` with a clean `--dry-run` / seed-sync executable & parser tests so zero live tokens are needed to verify the repo).
- PostgreSQL/SQLite persistence adapters, auth/submissions UI, or `apps/cli`.
- Creating/pushing the GitHub remote (awaiting `github.com/ivpkg` org creation).
- Browser WASM sandboxes (not needed for `ivpkg`).

### Anti-Goals
- **Zero Node / npm / Python:** Bun `1.5.0` only; `check-workspace.ts` forbids `package-lock.json` and `.py` files anywhere in the repo.
- **Zero unaudited Blood crypto/TLS in core libraries:** `packages/core` and `packages/store` link zero crypto/TLS/HTTP/FFI; TLS terminates at Railway's edge proxy.
- **Zero silent seed fallback in production:** Setting `IVPKG_API_URL` disables seed fallback so production never serves hardcoded demo rows during an API outage.
- **Zero client JS on zero-JS routes:** `/`, `/packages`, and `app/layout.tsx` remain HTML-only (`maxInitialJsBytes: 0`).
- **Zero leaked Flatline strings or broken local links** in adapted skills, guides, Dockerfiles, or scripts.

---

## 3. Constraints & Exact Version Pins

| Dependency / Tool | Exact Pin |
| --- | --- |
| Blood toolchain | `0.0.28` |
| Blood macOS arm64 SHA-256 | `67037f4b13d6e8eacfd9f320dac2a02f9f6fe393263bed06d02ba281db2d9ee1` |
| Blood Linux arm64 SHA-256 | `657610f36a2c0b04148a651f2f1308f58ef304e11f2991a4b7e0ad2207db1bce` |
| Blood Linux x86_64 SHA-256 | `6722f48ec0407017595c0539682077132385607710f1657e3766884a6483365b` |
| Bun | `1.5.0` (`oven/bun:1.5.0-slim`) |
| `vessel-react` | `0.2.0-alpha.32` |
| `react` / `react-dom` | `19.3.1` |
| `typescript` | `7.1.2` |
| `@types/node` / `@types/react` / `@types/react-dom` | `26.6.12` / `19.3.4` / `19.3.0` |
| `actions/checkout` | `3d3c42e5aac5ba805825da76410c181273ba90b1` (`v7.0.1`) |
| `actions/cache` | `55cc8345863c7cc4c66a329aec7e433d2d1c52a9` (`v6.1.0`) |
| `oven-sh/setup-bun` | `0c5077e51419868618aeaa5fe8019c62421857d6` (`v2.2.0`) |
| Initial package version | `0.1.0` (aligned across root `package.json`, `apps/web/package.json`, and all `package.blood`) |

### Dual Blood + Bun Workspace Coexistence
- **Root `workspace.blood`** lists Blood members only (`["apps/api", "apps/indexer", "packages/core", "packages/store"]`), pinned to `toolchain: "0.0.28"`, with any transitive `grants` required by `pkg/http` verified via `blood pkg lock` / `blood --frozen check`.
- **Root `package.json`** defines `"workspaces": ["apps/web", "packages/*"]` with a **single root `bun.lock`**. Blood folders under `packages/` have `package.blood` (no `package.json`), so Bun ignores them while future TS packages under `packages/*` join automatically. `apps/web` scripts invoke hoisted binaries (`vessel`, `tsc`) via `bun run` PATH resolution rather than assuming an unhoisted `apps/web/node_modules/.bin/`.

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
| --- | --- | --- | --- |
| **A — Full Flatline two-service Railway topology** | Pure Blood `packages/core` + `packages/store` + native Blood `apps/api` (`Dockerfile.blood` + `railway.api.toml`) + VesselJS `apps/web` (`Dockerfile` + `railway.web.toml`) in a dual Blood + Bun workspace | Mirrors Flatline's exact separation of concerns on Railway; two services to deploy | **Selected** |
| **B — Lean single-service starter** | `packages/core` + single VesselJS `apps/web` service on Railway | Simpler initial deploy, but defers Blood HTTP service boundary | Rejected |
| **C — Two-service + Blood CLI** | Approach A + `apps/cli` from day one | Extra CLI surface before index schema settles | Rejected |

---

## 5. Architecture, Directory Layout & Engineering Calls

### Directory Layout

```text
/Users/seanknowles/Documents/Projects/blood-works/ivpkg/
├── .agents/
│   ├── README.md
│   └── skills/                           # 18 skills (see Skills Porting Call below)
├── .gemini/settings.json
├── .github/
│   ├── actions/setup-blood/action.yml
│   ├── dependabot.yml
│   └── workflows/ci.yml
├── .opencode/opencode.jsonc
├── apps/
│   ├── api/                              # Blood 0.0.28 HTTP API (ivpkg.api)
│   │   ├── package.blood                 # entry: "ivpkg.api.main"
│   │   ├── main.blood                    # GET /health, /v1/packages, /v1/packages/:owner/:name
│   │   └── api_tests.blood
│   ├── indexer/                          # Blood 0.0.28 discovery & manifest-sync worker (ivpkg.indexer)
│   │   ├── package.blood                 # entry: "ivpkg.indexer.main"
│   │   ├── main.blood                    # CLI/Cron entrypoint (--once, --dry-run) + DiscoverySource contract
│   │   └── indexer_tests.blood
│   └── web/                              # VesselJS 0.2.0-alpha.32 portal (@ivpkg/web)
│       ├── AGENTS.md
│       ├── package.json
│       ├── tsconfig.json
│       ├── vessel.config.json            # maxInitialJsBytes: { "/": 0, "/packages": 0 }
│       ├── app/
│       │   ├── 404.tsx
│       │   ├── error.tsx
│       │   ├── layout.tsx                # HTML-only masthead/footer (IVPkg, ivpkg.dev)
│       │   ├── layout.css
│       │   ├── page.tsx                  # Editorial landing + featured Blood packages (0B JS)
│       │   ├── page.css
│       │   ├── packages/page.tsx         # Package registry view + capability badges + Dep snippets (0B JS)
│       │   └── api/
│       │       ├── health/route.ts       # GET /api/health -> 200 "ok"
│       │       └── v1/[...path]/route.ts # Strict allowlisted pass-through proxy to IVPKG_API_URL
│       └── src/
│           ├── server/
│           │   ├── apiProxy.server.ts
│           │   └── catalog.server.ts
│           └── styles/
│               ├── tokens.css            # IVKit/IVPkg oxblood, warm ivory, ruby accent palette
│               └── global.css
├── docs/
│   ├── README.md
│   ├── architecture.md
│   ├── vessel.md
│   └── superpowers/specs/2027-01-01-ivpkg-scaffold-design.md
├── packages/
│   ├── AGENTS.md
│   ├── core/                             # ivpkg.core (caps: [], deps: [verify])
│   │   ├── package.blood
│   │   ├── manifest.blood
│   │   └── core_tests.blood
│   └── store/                            # ivpkg.store (caps: [], deps: [ivpkg.core])
│       ├── package.blood
│       ├── store.blood
│       └── store_tests.blood
├── scripts/
│   ├── architecture-budget.json          # Zero-legacy clean baseline
│   ├── architecture-budget.ts
│   ├── check-workspace.ts
│   ├── check-workspace.test.ts
│   └── install-blood-linux.sh
├── AGENTS.md
├── CONTRIBUTING.md
├── Dockerfile                            # Railway web portal (Bun 1.5.0-slim + VesselJS)
├── Dockerfile.blood                      # Railway Blood API (Ubuntu 24.04 + Blood 0.0.28)
├── GEMINI.md
├── LICENSE-APACHE
├── LICENSE-MIT
├── README.md
├── SECURITY.md
├── blood-lint.json
├── bun.lock
├── package.json
├── package.lock
├── railway.api.toml
├── railway.indexer.toml
├── railway.web.toml
└── workspace.blood
```

### Package-First Domain Contract (`packages/core` & `packages/store`)
- **Identity:** `PackageId { owner: str, name: str }` where `name` supports valid dotted Blood package names (`[a-z][a-z0-9_.-]*`, e.g., `claret`, `flatline.state`, `flatline.workflow`).
- **Entry:** `PackageEntry` holds `id`, `version`, `summary`, `repo_slug` (e.g. `ivkit/flatline` for workspace grouping), `source: GitSource { url, git_ref, path: Option<str> }`, `toolchain` (`"0.0.28"`), `license` (`"MIT OR Apache-2.0"`), and `caps: Vec<str>`.
- **Manifest helper:** `render_dep_snippet(entry)` formats a copy-paste-ready Blood `Dep { name, source: .Git { ... }, caps: [...] }` snippet.
- **Seed entries:** `ivkit/claret` (`path: .Some("lib")`), `ivkit/flatline.state` (`path: .Some("packages/state")`, `caps: []`), and `ivkit/flatline.workflow` (`path: .Some("packages/workflow")`, `caps: [.Clock]`).

### Explicit Design Calls (Settled From Builder Review)

1. **Skills porting & `check-workspace.ts` validation *(Design Call)*:**
   - **Copied verbatim (15 skills):** `blood-state-machines`, `flatline`, `flatline-architecture`, `flatline-patterns`, `flatline-review`, `design-taste-frontend`, `frontend-design`, `frontend-design-deslop`, `ui-visual-composition`, `design-systems-frontend-architecture`, `ux-usability-foundations`, `ux-writing-content-design`, `interaction-patterns-components`, `information-architecture-navigation`, `accessibility-inclusive-design` (preserving all upstream `LICENSE*`, `references/`, and `agents/openai.yaml`).
   - **Adapted for `ivpkg` (3 skills):**
     - `blood` (`0.0.28` official snapshot preserved verbatim, with `agents/openai.yaml` display name updated from `Flatline · Blood 0.0.28` → `IVPkg · Blood 0.0.28`).
     - `blood-engineering` (reusable testing/linting/verify/profiling guidance & `references/` preserved, Flatline-specific repo links rewritten to `ivpkg` paths and `agents/openai.yaml` updated to `IVPkg · Blood Engineering`).
     - `vesseljs` (rewritten cleanly for `ivpkg`'s `apps/web/`, zero-JS budgets, `apiProxy.server.ts`, and Railway build).
   - **Omitted (2 Flatline-only skills):** `flatline-frontend-design` and `flatline-layout-qa`.
   - **`check-workspace.ts`:** Validates all relative Markdown links across root, `docs/`, `AGENTS.md`, and `.agents/skills/*/SKILL.md`, while scoping local `(?:apps|packages)/...blood` file-existence checks to repo docs/guides (`README.md`, `AGENTS.md`, `docs/`, and `ivpkg`-authored skills) so portable downstream consumer skills (`blood-state-machines`, `flatline*`) do not false-fail on illustrative downstream examples.

2. **`IVPKG_API_URL` fail-closed & `/api/v1/[...path]` proxy contract *(Design Call)*:**
   - **`IVPKG_API_URL` unset (local web dev / standalone preview):** `catalog.server.ts` serves the deterministic seed catalog cleanly; `/api/v1/*` returns `503 Service Unavailable` (`apiProxy.server.ts` remains a pure HTTP pass-through with zero seed coupling).
   - **`IVPKG_API_URL` set (Railway production):** `/packages` **fails closed** with a clear unavailable status UI if `apps/api` times out or returns 5xx — never silently substituting hardcoded seed data.
   - **Proxy allowlist (`apiProxy.server.ts`):** `GET` only, strict path allowlist mapping `/api/v1/health` → `/health`, `/api/v1/packages` → `/v1/packages` (forwarding sanitized `q` and `repo` query params), and `/api/v1/packages/<owner>/<name>` → `/v1/packages/<owner>/<name>` (allowing dots in `<name>`, rejecting `..` / encoded slashes / traversal), with explicit fetch timeout (`5s`) and response size cap (`1 MiB`).

3. **CI & pre-handoff verification matrix *(Design Call)*:**
   - `.github/workflows/ci.yml` runs on `ubuntu-24.04` with SHA-pinned `actions/checkout`, `actions/cache`, `oven-sh/setup-bun`, and local `.github/actions/setup-blood` (`permissions: contents: read`, `persist-credentials: false`):
     1. Workspace & scripts: `bun scripts/check-workspace.ts` + `bun test ./scripts/`
     2. Blood checks & suites: `blood --frozen check`, `blood --frozen lint`, `blood --frozen lint --dead`, `BLOOD_NO_VERDICT_CACHE=1 blood --frozen test`, `BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --engine vm --seeds 0:100`, `BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --release --guard=underflow --skip-tag vm_only`, and release builds for `ivpkg.api.main` and `ivpkg.indexer.main`
     3. Web portal: `bun install --frozen-lockfile`, `bun --filter @ivpkg/web check`, `bun --filter @ivpkg/web build`, and `bun --filter @ivpkg/web explain -- / --json` + `/packages` confirming `0` initial JS bytes
     4. Container build check: plain `docker build -f Dockerfile .` and `docker build -f Dockerfile.blood .` (no extra third-party Docker actions needed).
   - Local pre-handoff verification runs gates 1–3 in full (plus `docker build` if Docker daemon is running locally).

---

## 6. Left to the Builder

- Exact Blood function/helper structure inside `packages/core/manifest.blood`, `packages/store/store.blood`, and `apps/api/main.blood` adhering to Blood `0.0.28` lexicon rules (`blood --frozen lint` zero warnings, zero dead code).
- Visual polish and CSS layout details in `apps/web/src/styles/{tokens,global}.css` and `apps/web/app/{layout,page}.css` (editorial `IVPkg` design matching the oxblood/ivory/ruby-glass brand family, zero AI slop, responsive mobile layout).
- Specific unit & property test cases across `core_tests.blood`, `store_tests.blood`, `api_tests.blood`, `scripts/check-workspace.test.ts`, and `apps/web` route/proxy tests.
