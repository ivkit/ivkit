# IVKit Full-Stack Platform Design (`ivkit.sh`)

**Date:** 2027-01-01
**Canonical brand & domain:** **IVKit** — `https://ivkit.sh` (`ivkit.dev` and `ivkit.org` redirect to `https://ivkit.sh`; any legacy `ivpkg.*` redirects point to `https://ivkit.sh/packages` externally without touching code)
**Canonical GitHub repo:** `https://github.com/ivkit/ivkit` — the **IVKit** package SaaS / registry monorepo under `github.com/ivkit` (alongside `ivkit/claret`, `ivkit/flatline`, `ivkit/moon`)
**Current workspace path:** `/Users/seanknowles/Documents/Projects/blood-works/ivpkg` (rebranded in Milestone 0 cleanly to `ivkit`: Blood namespaces `ivkit.*`, `@ivkit/web`, `IVKIT_API_URL`, `ivkit` binaries, and `github.com/ivkit/ivkit` remote)
**Project size:** Full multi-service platform project (Milestone 0 rebrand + 6 sequential feature milestones sharing one unified SurrealDB schema, Flatline workflow store, and JSON-RPC 2.0 contract)
**Selected approach:** **Approach A — Unified SurrealDB + Claret + Flatline over JSON-RPC 2.0**

---

## 1. Intent and Why

`IVKit` (`https://ivkit.sh`) is the unified flagship home and capstone Blood `0.0.28` package registry, capability inspector, and ecosystem discovery platform. Blood resolves third-party dependencies directly from Git repositories (`package.blood` / `workspace.blood` with explicit `caps`, `allow_ffi`, and `Grant` chains) and intentionally ships no centralized tarball registry. Existing community directories such as `blood.so` index repositories at a high level, leaving Blood developers without package-level workspace resolution, capability-diff auditing, reverse dependency visibility, exported symbol inspection, or agent-native tooling.

IVKit improves decisively on `blood.so` and combines the best features of modern package registries — tailored natively to Blood's capability model — while serving as a production dogfood showcase of **IVKit's** own Blood libraries (**Claret** + **Flatline**):

- **Socket.dev → Static Capability & FFI Inspector:** Exact, zero-heuristic authority breakdown (`caps`, `test_caps`, `allow_ffi`, `allow_callback`, transitive `Grant`s) and version-to-version capability diffs.
- **JSR (`jsr.io`) → Readiness Score & Install Bar:** Transparent 0–100 package quality checklist and one-click copy snippets for `Dep { ... }`, `Grant`s, `blood pkg add`, and `ivkit add`.
- **crates.io → Dependency & Reverse-Dependency Graph:** Forward dependency trees and **"Used by"** reverse dependents powered directly by SurrealDB graph relations via Claret, plus version/tag history and ecosystem stats.
- **pkg.go.dev → Workspace Hierarchy & Exported API Index:** Groups multi-package monorepos cleanly (`ivkit/flatline` → `flatline.state`, `flatline.workflow`, etc.) and indexes exported `pub` symbols so developers can inspect APIs without cloning.
- **blood.so → Automated GitHub Discovery, `/submit` & Badges:** Automated GitHub crawling, instant self-serve repo submission backed by durable Flatline workflows with live status, trending/categories, and embeddable SVG badges.
- **Flatline Web Quality Bar:** Institutional engineering typography and branding ripped directly from Flatline's VesselJS portal (`Public Sans`, white/paper surfaces, `#171a1f` ink, `#d70c29` crimson, hairline rules, night footer, strict initial JS budgets) plus hosted `/mcp`, `/llms.txt`, and a native `ivkit` developer CLI.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Unified single-brand `IVKit` codebase (Milestone 0):** Rebrand the existing scaffold from `ivpkg` → `ivkit` (`ivkit.core`, `ivkit.store`, `ivkit.api`, `ivkit.indexer`, `ivkit.cli`, `@ivkit/web`, `IVKIT_API_URL`, `https://ivkit.sh`, `github.com/ivkit/ivkit`) so zero runtime code or branding depends on `ivpkg`.
2. **Unified single-datastore IVKit stack:** One SurrealDB `4.1.5` instance accessed natively from Blood via **Claret** (`github.com/ivkit/claret`, `path: "lib"`), storing both the package/version/symbol graph (`CatalogStore.Surreal`) and **Flatline's** durable workflow state (`Store.Surreal`, verified by `flatline.store.conformance`).
3. **Package-first discovery & intelligence:** Every installable `package.blood` (standalone or workspace member, both libraries and apps tagged `kind: "lib" | "app"`) resolves as `owner/name` with capability badges, readiness score, version capability diffs, exported `pub` symbols, dependency/reverse-dependency graph, rendered README, and SVG badges.
4. **Automated GitHub crawler & instant `/submit`:** Always-on Flatline worker (`apps/indexer`) executing scheduled GitHub sweeps and on-demand `/submit` repo crawls with `ETag` caching, `pkg/ratelimit` quota control, lease heartbeats, `UnknownOutcome` safety, and immutable audit trails.
5. **Typed JSON-RPC 2.0 backend (`apps/api`):** Native Blood `pkg/http` + `pkg/jsonrpc` service serving `POST /rpc`, `GET /health`, `GET /badges/:owner/:name.svg`, and backwards-compatible `GET /v1/*` JSON read mirrors.
6. **Flatline-branded VesselJS portal + hosted `/mcp` + `/llms.txt` (`apps/web`):** Crisp white/paper/crimson design system adapted from `flatline/apps/web`, `0 B` React budgets on browse/search/detail/repo/trending/stats/docs routes, `96 KB` hydrated budget on `/submit`, and a hosted JSON-RPC 2.0 `/mcp` server for coding agents.
7. **Native `ivkit` developer CLI (`apps/cli`):** Blood `0.0.28` `@derive(cli.Command)` executable (`search`, `info`, `add` with actual manifest/grant wiring + `--dry-run`, offline `audit`, `submit`, `status`, `--json`) distributed via cross-platform GitHub Releases + `install.sh`.
8. **Production 4-service Railway topology:** `surrealdb`, `ivkit-api`, `ivkit-indexer`, and `ivkit-web`, communicating internally over `*.railway.internal` with public HTTPS terminated at Railway's edge proxy.

### Non-Goals (v1)
- User accounts, login flows, GitHub OAuth, or package ownership claims (v1 remains strictly GitHub-sourced).
- Hosting or mirroring package source tarballs or custom binary artifact registries (Blood `0.0.28` installs from Git URLs and refs).
- Executing or compiling untrusted crawled repositories inside remote build sandboxes (v1 uses static manifest parsing and safe lexical `pub` symbol scanning only).
- Browser WASM sandboxes or monetization/sponsorship billing flows.

### Anti-Goals
- **Zero Node / npm / Python:** Bun `1.5.0` and Blood `0.0.28` only (`scripts/check-workspace.ts` enforces zero `package-lock.json` and zero `.py` files).
- **Zero unaudited Blood TLS/crypto on secret-bearing or external internet traffic:** Blood `0.0.28` TLS/crypto remains pre-alpha and unaudited. Public HTTPS terminates at Railway's edge; internal Railway calls (`ivkit-web` → `ivkit-api` → `surrealdb`) stay on `*.railway.internal`; outbound HTTPS to GitHub (`apps/indexer`) and registry calls from `apps/cli` use system TLS via `curl` (`std.sys.Process`), matching `flatline/apps/dev-cli`.
- **Zero silent production seed fallback:** When `IVKIT_API_URL` is configured, `apps/web` fails closed with an explicit unavailable state instead of substituting demo seed entries.
- **Zero capability creep into core libraries:** `packages/core` and `packages/store` stay `caps: []` with zero FFI, HTTP, TLS, or Claret dependencies.
- **Zero visual clutter or AI slop:** Follow Flatline's institutional report clarity — no decorative eyebrow soup, no bloated card chrome, no invented metrics.

---

## 3. Constraints & Dependencies

### Toolchain, Runtime & Public Upstream IVKit Pins
| Component | Exact Pin / Source | Readiness & Notes |
| --- | --- | --- |
| Blood toolchain | `0.0.28` | SHA-256 verified across macOS arm64, Linux x86_64, Linux arm64 (existing pins in `ci.yml` & `Dockerfile.blood`) |
| Bun | `1.5.0` | `oven/bun:1.5.0-slim`, single root `bun.lock` |
| VesselJS / React / TS | `vessel-react@0.2.0-alpha.32`, `react@19.3.1`, `typescript@7.1.2` | Matches existing `apps/web/package.json` and `flatline/apps/web` |
| SurrealDB | `4.1.5` | Matches Claret's verified protocol `surrealdb-protocol v0.15.0` & `MIGRATE EXISTING ROWS` support |
| IVKit: Claret | **Public** `https://github.com/ivkit/claret.git`, `path: "lib"` | Already implements interactive transactions (`session.transaction`), `SessionPool`, `Traversal`, `claret typegen`, `migrate_*`, and `QueryExecutor.Fake`. Only the private-network host check in `lib/client.blood` is being lifted upstream in parallel for Railway. |
| IVKit: Flatline | **Public** `https://github.com/ivkit/flatline.git`, `packages/{state,workflow,runner,patterns,stores/conformance}` | Public repo; unauthenticated `blood pkg fetch` works in CI and `Dockerfile.blood`. Pin exact Blood `0.0.28` `.Git` tag/rev in `package.blood` / `package.lock`. |
| Flatline Web Reference Assets | Local sibling `/Users/seanknowles/Documents/Projects/blood-works/flatline/apps/web` (and public `github.com/ivkit/flatline`) | Accessible directly during build to port `public/fonts/public-sans.woff2`, `OFL.txt`, `external.svg`, `forward.svg`, `Icon.tsx`, `mcp.server.ts`, CSS tokens/layout/catalogue styles, and `install.sh`. |

### Upstream Claret Private-Network Dependency
`ivkit/claret` currently restricts `EndpointConfig.host` in `lib/client.blood` to `"127.0.0.1"` and `"localhost"`. The maintainer is lifting this restriction upstream in parallel to support private-network hosts (such as `surrealdb.railway.internal`) for Railway deployments.
- **Development & CI isolation:** Local development and CI tests run against disposable loopback `127.0.0.1` SurrealDB `4.1.5` containers and zero-socket `claret.QueryExecutor.Fake`, so Milestones 0–6 proceed immediately without blocking; once the updated Claret tag is pushed, `package.blood` / `package.lock` pins it cleanly for Railway deployment.

### Repository & Architecture Budgets (`scripts/architecture-budget.json`)
- `maxHandAuthoredLines: 600` per code file (keep Blood modules and TS modules cleanly decomposed).
- `maxFlatCodeFilesPerDir: 20`, `maxBloodPackageDepth: 2`, `maxWebSrcDepth: 4`.
- Register Claret-generated Blood models (`packages/db/gen/**`) in `architecture-budget.json`'s `generatedGlobs`.
- `Dockerfile.blood` runtime stage must install `curl` alongside `ca-certificates` so `ivkit-indexer` can perform system-TLS GitHub API fetches.
- All Blood code must pass `blood --frozen lint` (`lexicon: true`, zero findings) and `blood --frozen lint --dead` (zero dead code).

---

## 4. Approaches Considered

| Approach | Architecture Summary | Trade-offs | Decision |
| --- | --- | --- | --- |
| **A — Unified SurrealDB + Claret + Flatline over JSON-RPC 2.0** | One SurrealDB `4.1.5` service storing both the catalog/graph (`CatalogStore.Surreal`) and Flatline workflow state (`Store.Surreal`, verified by `flatline.store.conformance`), accessed natively via Claret; `apps/api` exposes typed JSON-RPC 2.0 (`pkg/http` + `pkg/jsonrpc`) + SVG badges; `apps/web` calls `/rpc` with plain `fetch` and hosts `/mcp` | Requires implementing & conformance-testing Flatline's 34-op `Store` on SurrealDB upfront; **pays off** with a single datastore, clean multi-service sharing between `api` and `indexer`, zero gRPC/proto bloat in Bun, and a true unified IVKit showcase | **Selected** |
| **B — Hybrid Storage (SurrealDB Catalog + Flatline SQLite Worker)** | Same JSON-RPC 2.0 + VesselJS + Claret catalog, but `apps/indexer` embeds `flatline.store.sqlite` on a Railway volume and `apps/api` proxies `/submit` over internal HTTP | Faster initial crawl bring-up, **but** adds a second database, single-writer volume coupling across Railway services, and misses integrating Flatline with Claret/SurrealDB | Rejected |
| **C — Native gRPC Internal Backend (`pkg/grpc`) + Unified SurrealDB** | Same unified SurrealDB as A, but `apps/api` speaks gRPC/Protobuf to `apps/web` over HTTP/2 | Adds cross-language `.proto` codegen and a JS gRPC client dependency in `apps/web`, while still requiring an HTTP/JSON bridge for `/mcp`, `apps/cli`, and external callers | Rejected |

---

## 5. Monorepo Layout & Package Boundaries

```text
/Users/seanknowles/Documents/Projects/blood-works/ivpkg/   (remote: github.com/ivkit/ivkit)
├── packages/
│   ├── core/                # ivkit.core (caps: []) — domain model, full manifest & workspace parsers,
│   │                        #   lossless manifest Grant merger, safe .blood `pub` symbol scanner,
│   │                        #   capability diff, quality score, Dep/Grant/CLI snippet renderers,
│   │                        #   deterministic SVG badge builder
│   ├── store/               # ivkit.store (caps: []) — CatalogStore service contract + Store.Memory
│   ├── db/                  # ivkit.db — SurrealDB 4.1.5 schema (.surql), claret typegen models (gen/),
│   │                        #   Claret rollout runner, CatalogStore.Surreal (graph + full-text search)
│   ├── workflow-store/      # ivkit.workflow_store — Flatline 34-op Store.Surreal over Claret +
│   │                        #   flatline.store.conformance live & fake verification suite
│   └── crawler/             # ivkit.crawler — pure flatline.state crawl/sweep machines (pkg/verify) +
│                            #   GitHubClient service contract + GitHubClient.Fake
├── apps/
│   ├── api/                 # ivkit.api — Blood HTTP + JSON-RPC 2.0 backend (/rpc, /health, /badges/*, /v1/*)
│   ├── indexer/             # ivkit.indexer — always-on Flatline runner + cron discovery + curl GitHub client
│   ├── cli/                 # ivkit.cli — native `ivkit` CLI (@derive(cli.Command), curl RPC + local add/audit)
│   └── web/                 # @ivkit/web — Flatline-styled VesselJS portal, /mcp, /llms.txt, strict proxies
├── railway.api.toml         # ivkit-api service config
├── railway.indexer.toml     # ivkit-indexer continuous worker config
├── railway.web.toml         # ivkit-web service config
├── railway.surrealdb.toml   # SurrealDB 4.1.5 persistent SurrealKV reference config
├── Dockerfile               # VesselJS web container (Bun 1.5.0-slim)
└── Dockerfile.blood         # Blood 0.0.28 native container (builds api, indexer, cli; includes curl in runtime)
```

Every Blood member sits at depth 2 (`packages/<name>` or `apps/<name>`), matching `maxBloodPackageDepth: 2` cleanly.

---

## 6. Domain Intelligence & Pure Core (`packages/core`)

`ivkit.core` stays strictly **`caps: []`** and safe against arbitrary untrusted bytes (never traps on slices or UTF-8 boundaries).

### 6.1 Extended Manifest & Workspace Parsing + Lossless Grant Merger
Extend `manifest.blood` parsers so `parse_package_blood` extracts:
- `name`, `version`, `entry: Option<str>`, `toolchain: Option<str>`, `license: Option<str>`
- `kind`: derived as `PackageKind.App` when `entry` is `.Some(_)` and `PackageKind.Lib` when `.None`
- `caps: Vec<str>`, `test_caps: Vec<str>`
- `deps: Vec<DeclaredDep>` (`name`, `source_kind: Blood | Git | Path`, `git_url`, `git_ref`, `git_path`, `caps`, `allow_ffi: bool`, `allow_callback: bool`)
- `grants: Vec<DeclaredGrant>` (`source`, `via: Vec<str>`, `caps: Vec<str>`, `allow_ffi: bool`, `allow_callback: bool`)
- `has_ffi_block: bool` (detects top-level `ffi:` declaration in `package.blood`)

Extend `parse_workspace_blood` to extract `members: Vec<str>`, `toolchain: Option<str>`, and workspace-level `grants: Vec<DeclaredGrant>`.

Also include a **comment-preserving `Grant` insertion helper** (`merge_missing_grants(manifest_text, required_grants)`) in `ivkit.core` so `ivkit add` can add missing transitive `Grant { ... }` blocks into `workspace.blood` or `package.blood` cleanly before invoking `blood pkg add` *(Design Call)*.

### 6.2 Safe Exported API Symbol Scanner (`pkg.go.dev` style)
Pure lexical scanner over `.blood` source files (excluding `*_tests.blood` and `tests/` directories) that extracts top-level `pub` declarations and immediately preceding `///` doc comments:
- Kinds: `fn`, `struct`, `enum`, `service`, `layer`, `trait`, `const`
- Captures: `kind`, `name`, `signature` (single-line normalized signature up to `{`, excluding body), `doc_comment` (first paragraph / up to 280 chars), `file_path`, `line`
- Strict bounds: scans up to 64 `.blood` files / 1 MiB total per package; skips strings and block/line comments cleanly so nested tokens never produce false symbols.

### 6.3 Static Capability Diff Engine (`Socket.dev` style)
Given previous and current `VersionSnapshot`s for a package:
- Computes `added_caps: Vec<str>`, `removed_caps: Vec<str>`, `ffi_added: bool`, `ffi_removed: bool`, `callback_added: bool`, `new_grants_count: u64`.
- Classifies severity: `None` (no expansion), `Additive` (e.g. `.Clock` / `.Env`), `Elevated` (`.Net`, `.Fs`, `.Process`, `allow_ffi`, or `allow_callback` newly introduced).

### 6.4 Transparent Readiness / Quality Score (`JSR` style, 0–100)
Deterministic, explainable checklist stored alongside every package so users see *why* a package got its score (zero opaque ML scoring):
- Valid `package.blood` & Blood `0.0.28` compatibility
- Non-empty summary / description and rendered `README.md` present
- Recognised SPDX license declared
- Tagged release / immutable ref (vs. bare `main` branch)
- Capability hygiene (`caps: []` pure or minimal non-FFI authority with explicit grants)
- Public API documentation (`///` doc comments on exported `pub` symbols)
- Repository health (not archived, valid source URL)

### 6.5 Install Snippets & SVG Badges
- `render_dep_snippet(entry)` — exact `Dep { ... }` line with `tag` vs `branch` vs `rev` and optional `path` & `caps`
- `render_grant_snippets(entry)` — required transitive `Grant { ... }` blocks when present
- `render_cli_add_command(entry)` — exact `blood pkg add github:<owner>/<repo>@<ref> [--path <subpath>] [--caps ...]` and `ivkit add <owner>/<name>` commands
- `render_badge_svg(label, value, tone)` — pure deterministic flat architectural SVG badge (XML-escaped, matching IVKit's crisp square-corner aesthetic) supporting `version`, `caps`, `score`, and `listed` metrics.

---

## 7. Unified SurrealDB 4 Data Model & Claret Integration (`packages/db` & `packages/workflow-store`)

### 7.1 Catalog & Graph Schema (`packages/db/schema/ivkit.surql`)
All tables are `SCHEMAFULL` under namespace `ivkit` / database `registry` (configurable via env), managed via Claret's durable rollout/sync engine (`claret.migrate_setup` / `claret.migrate_sync`) with Blood models generated by `claret typegen` into `packages/db/gen/models.blood`:

- **`repository`:** `slug` (unique), `owner`, `repo_name`, `html_url`, `clone_url`, `default_branch`, `description`, `stars`, `forks`, `open_issues`, `archived`, `is_fork`, `status` (`active` | `archived` | `removed`), `tombstoned_at` (`option<datetime>`), `topics`, `license`, `pushed_at`, `etag`, `last_crawled_at`, `crawl_status`, `crawl_error`, `conflict_warnings` (`array<string>`), `is_workspace`, `workspace_toolchain`, `workspace_members`.
- **`package`:** `key` (unique, `owner/name`), `owner`, `name`, `kind` (`lib` | `app`), `status` (`active` | `archived` | `removed`), `tombstoned_at` (`option<datetime>`), `pinned_rank` (`option<int>`, `NONE` for community packages, `1..N` for pinned first-party IVKit packages such as `ivkit/flatline.*`, `ivkit/claret`, `ivkit/moon`), `repo` (`record<repository>`), `repo_slug`, `summary`, `readme_md`, `latest_version`, `git_ref`, `git_ref_kind` (`tag` | `branch` | `rev`), `subpath` (`option<string>`), `toolchain`, `license`, `categories`, `caps`, `test_caps`, `allow_ffi`, `allow_callback`, `has_ffi_block`, `grants_json`, `is_pure`, `quality_score`, `quality_checks_json`, `stars`, `dependents_count`, `symbols_count`, `latest_cap_severity`, `updated_at`, `indexed_at`.
- **`package_version`:** `pkg` (`record<package>`), `pkg_key`, `version`, `git_ref`, `commit_sha`, `toolchain`, `caps`, `allow_ffi`, `added_caps`, `removed_caps`, `cap_severity`, `deps_json`, `published_at`.
- **`exported_symbol`:** `pkg` (`record<package>`), `pkg_key`, `kind`, `name`, `signature`, `doc_comment`, `file_path`, `line`.
- **`unresolved_dependency` *(Design Call)*:** `from_pkg` (`record<package>`), `from_pkg_key`, `target_repo_slug`, `target_pkg_name`, `target_git_url`, `requested_caps`, `allow_ffi`, `ref_spec` — indexed by `(target_repo_slug, target_pkg_name)` so newly crawled targets retroactively wire `depends_on` edges and update `dependents_count` without scanning `deps_json`.
- **Graph Relations (`TYPE RELATION`):**
  - `contains`: `repository -> contains -> package` (fields: `subpath`)
  - `depends_on`: `package -> depends_on -> package` (fields: `dep_name`, `source_kind`, `requested_caps`, `allow_ffi`, `ref_spec`) — queried via `claret.Traversal` for forward dependency trees (up to 3 hops) and paginated 1-hop reverse `"Used by"` dependents; built-in `.Blood` deps (`http`, `grpc`, `verify`, etc.) remain visible via `package_version.deps_json`.
- **Search & Indexes:** SurrealDB `DEFINE ANALYZER ivkit_search` (`class, punct`, `lowercase, ascii`) + BM25 `SEARCH` indexes on `package.key`, `package.name`, `package.summary`, `package.categories`; ordered indexes on `(status, pinned_rank, quality_score)`, `(status, is_pure, quality_score)`, `(status, kind)`, `(status, stars)`, `(status, dependents_count)`, `(status, updated_at)`, `(status, toolchain)`.
- **First-Party Pinning:** A declarative config list (`PINNED_PACKAGES`, defaulting to `ivkit/flatline.state`, `ivkit/flatline.workflow`, `ivkit/flatline.runner`, `ivkit/claret`, `ivkit/moon`, and other `ivkit/*` packages) sets `pinned_rank` on upsert so Flatline and our own IVKit repo packages always appear pinned at the top of `/` and the default `/packages` catalog (while explicit user sorts like `stars` or `updated` honor the requested order).

### 7.2 Flatline `Store.Surreal` (`packages/workflow-store`)
Implements all **34 operations** of `flatline.workflow.Store` over `claret.QueryExecutor` using `SCHEMAFULL` tables (`fl_workflow`, `fl_audit`, `fl_intent`, `fl_timer`, `fl_signal`, `fl_queue_state`, `fl_barrier`, `fl_barrier_child`):
- **Atomicity & OCC:** Every mutating operation (`start_workflow`, `commit_transition`, `commit_noop_transition`, `claim_intent`, `claim_next_due`, `heartbeat_intent`, `update_intent`, `reconcile_intent_record`, `replay_dead_letter`, `recover_expired`, `claim_due_timers`, `claim_pending_signals`, `ack_signal`, `record_child_outcome`) executes inside a single `claret` interactive transaction checking `expected_revision` / `expected_attempt` / `expected_owner` before mutating state.
- **Trusted Store Clock:** Lease expiry, heartbeat validity, claim readiness, and recovery decisions consult SurrealDB's server clock (`time::unix::ns(time::now())`, with an explicit deterministic clock hook for offline unit tests) inside the transaction, matching Flatline's `Store.Postgres` authority contract.
- **`u64` Preservation:** Uses Flatline's order-preserving `u64 <-> i64` XOR-bias encoding (and Flatline's `<= std.i64.MAX` timestamp bounds) so ordering matches `COLLATE "C"` / SQLite semantics cleanly.
- **Mandatory Conformance Gate:** `packages/workflow-store` runs `flatline.store.conformance.verify_store_conformance` against a live loopback SurrealDB `4.1.5` instance in integration tests, plus `QueryExecutor.Fake` unit tests offline.

---

## 8. Durable Automated GitHub Discovery & Indexer (`packages/crawler` + `apps/indexer`)

### 8.1 Catalog Eligibility, Ref Precedence, Collisions & Graph Resolution *(Design Calls)*
1. **Eligibility & filtering:**
   - Automated sweeps exclude GitHub **forks** (`is_fork == true`), and `/submit` rejects forks with a clear validation message so forks like `user/flatline.state` never pollute the index.
   - Both libraries (`kind: "lib"`) and executable apps/tools (`kind: "app"`, where `package.blood` declares `entry:`) are indexed and filterable by `kind` (preserving full `blood.so` parity for Blood tools and CLIs).
   - When a repository has a root `workspace.blood`, **only** `workspace.blood` `members` are indexed (ignoring sample/fixture `package.blood` files under `examples/`, `tests/`, `fixtures/`). When no `workspace.blood` exists, only a root `package.blood` (or explicitly single-member layout such as `lib/package.blood`) is indexed.
2. **Authoritative ref precedence & historical tag backfilling:**
   - **Canonical ref** (used for `latest_version`, `git_ref`, `Dep { tag | branch }`, `README.md`, and `exported_symbol`s): prefer the highest valid non-prerelease semver tag matching either unified `v<semver>` or monorepo `<pkg>-v<semver>` (falling back to highest prerelease semver tag if only prereleases exist, and finally to `default_branch` when untagged — failing the "tagged release" quality check when untagged).
   - **Historical backfill:** On first crawl of a repo (or when new tags appear), fetch **manifest-only** (`workspace.blood` + member `package.blood`, never README/symbols) for up to the **5 latest semver tags** not yet cached in `package_version`. Because tags are immutable, cached `package_version` rows are never re-fetched — giving every newly indexed package a populated version history and capability-diff timeline on day 1 with bounded GitHub quota cost.
3. **`owner/name` collisions:**
   - `package.key` remains `owner/name`. If one GitHub owner publishes two repositories declaring the same `Package.name`, the repo where `repo_name == package_name` wins; otherwise the earliest-indexed active repo retains `owner/name`, and the colliding repo records a visible `NameConflict` warning in `repository.conflict_warnings` without clobbering the existing package.
4. **Deleted / privatized repos & dropped workspace members:**
   - Returning HTTP `404` / `403` (non-rate-limit) or removing a member from `workspace.blood` **soft-tombstones** the `repository` / `package` (`status = "removed"`, `tombstoned_at = now`). Tombstoned entries are excluded from default search and trending, while preserving historical capability diffs and `"Used by"` graph audit integrity.
5. **Unindexed `.Git` dependency resolution & graph depth:**
   - When a crawled package declares a `.Git` dependency on a public GitHub repo not yet indexed, `RepoCrawlMachine` records an `unresolved_dependency` row **and** automatically enqueues a depth-1 child `RepoCrawlMachine` (strictly capped at `crawl_depth <= 1` with dedupe key to prevent crawl storms/cycles). Whenever any package finishes indexing, `CatalogStore.Surreal` checks `unresolved_dependency` rows targeting it, wires the `depends_on` graph edges, removes resolved rows, and updates `dependents_count`.
   - `packages.graph` returns a bounded **up-to-3-hop** forward dependency tree and a paginated **1-hop** reverse `"Used by"` list.

### 8.2 Pure State Machines (`packages/crawler`, `caps: []`)
Two `flatline.state.Machine` implementations verified with `pkg/verify` (`explore`, invariants, transition coverage):
1. **`DiscoverySweepMachine`** — Driven by a durable Flatline `Cron` timer (`0 * * * *` hourly incremental sweep, plus daily full refresh):
   - Rotates through GitHub search queries (`filename:package.blood`, `filename:workspace.blood`, `topic:blood-lang`, `topic:blood`, `topic:ivkit`) plus curated bootstrap repos (`ivkit/claret`, `ivkit/flatline`, `ivkit/moon`).
   - Emits deduplicated child `RepoCrawlMachine` workflows (`crawl:<owner>/<repo>:<bucket>`), enforces bounded concurrency, and records a `SweepSummary` in its snapshot for `/stats`.
2. **`RepoCrawlMachine`** — Lifecycle: `Queued -> FetchingRepo -> ResolvingTags -> BackfillingHistory -> ExtractingCanonical -> PersistingCatalog -> Completed | SkippedUnchanged | Failed`:
   - Handles both scheduled sweeps (`crawl_depth: 0` or `1`) and instant `/submit` requests (deduplicated by `submit:<owner>/<repo>` while in flight so duplicate submissions attach to the live workflow).
   - Uses GitHub `ETag` (`If-None-Match`) so unchanged repos short-circuit to `SkippedUnchanged` with zero rate-limit penalty.
   - Runs pure `ivkit.core` parsing, capability diffing, quality scoring, and atomic SurrealDB catalog + graph upsert (`CatalogStore.Surreal`).

### 8.3 System-TLS GitHub Transport & Worker Runtime (`apps/indexer`)
- Defines `shareable service GitHubClient` with `GitHubClient.Curl` (production) and `GitHubClient.Fake` (offline tests).
- **`GitHubClient.Curl`** invokes `/usr/bin/curl` via `std.sys.Process` with:
  - Strict URL allowlist (`https://api.github.com/...` and `https://raw.githubusercontent.com/...` only; `--proto =https`, `--max-redirs 0` or GitHub-host-checked redirects, `--max-time 15`, `--max-filesize 1048576`).
  - `GITHUB_TOKEN` passed via `0600` temp config or stdin `-K -` (never in argv), wrapped in `std.Redacted`.
  - Respects `X-RateLimit-Remaining` / `X-RateLimit-Reset` + `pkg/ratelimit` token bucket and Flatline `RetryBudget`.
- **CLI modes:**
  - `ivkit-indexer serve` (default on Railway): runs `flatline.runner` continuously across `discovery` and `crawl` queues (plus reaper, timer, and signal loops), seeding the recurring hourly `DiscoverySweepMachine` cron timer idempotently on startup.
  - `ivkit-indexer --once [--dry-run] [--json]`: runs a single pass (or seed sync in offline tests) and exits.

---

## 9. JSON-RPC 2.0 & HTTP Backend (`apps/api`)

Native Blood `0.0.28` server (`pkg/http` + `pkg/jsonrpc`) bound dual-stack (`[::]:$PORT`, default `8081`), backed by `claret.SessionPool` → `CatalogStore.Surreal` + `Store.Surreal`:

### 9.1 `POST /rpc` (JSON-RPC 2.0, 64 KiB body cap)
| Method | Params | Returns |
| --- | --- | --- |
| `packages.search` | `{ q?, kind?, caps?, pure_only?, no_ffi?, toolchain?, category?, repo?, sort?, limit?, cursor? }` | `{ packages, total, next_cursor, facets }` |
| `packages.get` | `{ owner, name }` | `{ package, repo, snippets: { dep, grants, cli_add, ivkit_add }, quality_checks, latest_diff, workspace_siblings }` |
| `packages.versions` | `{ owner, name }` | `{ versions: Vec<VersionSnapshot> }` |
| `packages.graph` | `{ owner, name, max_depth? }` | `{ dependencies: Vec<DepNode>, dependents: Vec<DependentSummary>, dependents_total }` |
| `packages.symbols` | `{ owner, name, kind?, q?, limit? }` | `{ symbols: Vec<ExportedSymbol>, total }` |
| `repos.get` | `{ owner, repo }` | `{ repository, packages: Vec<PackageSummary> }` |
| `stats.overview` | `{}` | `{ totals, capability_breakdown, toolchain_breakdown, trending, recent, pure_spotlight, indexer_health }` |
| `submit.enqueue` | `{ repo_url }` | `{ workflow_id, repo_slug, status, deduplicated }` |
| `submit.status` | `{ workflow_id }` | `{ workflow_id, repo_slug, phase, progress, discovered_packages, error?, updated_at }` |

Error codes: JSON-RPC standard (`-32600`..`-32603`) plus `-32001` (`not_found`), `-32002` (`invalid_params`), `-32003` (`rate_limited`), `-32004` (`store_unavailable`).

### 9.2 Direct HTTP Endpoints on `apps/api`
- `GET /health` — Verifies SurrealDB pool liveness, returns `{ status, service: "ivkit-api", version, packages_count, repos_count, last_sweep_at }`.
- `GET /badges/:owner/:name.svg` — Query `?metric=version|caps|score|listed`; renders deterministic SVG via `ivkit.core` (`Cache-Control: public, max-age=300`).
- `GET /v1/packages` and `GET /v1/packages/:owner/:name` — Read-only JSON mirrors for simple scripts and curl consumers.

---

## 10. VesselJS Web Portal, Flatline Brand System & Hosted `/mcp` (`apps/web`)

### 10.1 Visual Design System (Adapted from `flatline/apps/web`)
Replace the scaffold's dark oxblood theme with Flatline's crisp institutional design system:
- **Ported from `/Users/seanknowles/Documents/Projects/blood-works/flatline/apps/web`:** `public/fonts/public-sans.woff2` + `OFL.txt`, `external.svg`, `forward.svg`, `Icon.tsx`, `tokens.css`, `global.css`, `layout.css`, `catalogue.css`, `mcp.server.ts`, and `public/install.sh` pattern.
- **Tokens (`src/styles/tokens.css`):** Ground `#ffffff`, paper surface `#f4f5f6`, hairline `#d4d7da` / `#e3e5e7`, charcoal ink `#171a1f`, secondary grey `#535a62`, hot crimson `#d70c29` / `#cc0824` / `#ab0822`, night-slate footer `#16191e`, `0px` architectural corners, `Public Sans` + `SFMono-Regular` monospace, tabular numerals.
- **Semantic distinction:** Brand crimson (`#d70c29`) drives primary actions and active navigation; capability states use clear semantic text + icons (`caps: [] Pure` emerald-ink pill, `.Net`/`.Fs`/`.Process` amber/slate authority badges, `FFI` high-contrast bordered warning pill) so brand red is never confused with a security alert.
- **Masthead & footer (`app/layout.tsx`, strictly HTML-only):** IVKit geometric crimson mark + `IVKit` wordmark, primary nav (`Packages`, `Trending`, `Stats`, `Submit`, `Docs`), right-aligned `GitHub` (`https://github.com/ivkit/ivkit`) link, and night-slate footer linking `Hosted MCP`, `/llms.txt`, `Install CLI`, and `github.com/ivkit`.

### 10.2 Routes & Verified Initial JS Budgets (`vessel.config.json`) *(Design Call)*
Under `react@19.3.1` + `react-dom@19.3.1` + `vessel-react@0.2.0-alpha.32`, the gzipped React client closure floor is ~73 KB. Matching Flatline's exact discipline (`0 B` on HTML-first browse/detail/docs pages, `96 KB` on hydrated interactive pages):

| Route | Initial JS Budget | Purpose & Key UI |
| --- | ---: | --- |
| `/` | `0 B` | Editorial IVKit hero + instant search bar + live ecosystem metrics strip + **pinned first-party IVKit spotlight at the top** (`flatline.*`, `claret`, `moon`, and our own repo packages) + featured Pure & Trending community packages + recent indexer activity |
| `/packages` | `0 B` | Flatline-density faceted catalog: **pinned IVKit packages surfaced at the top** on default browse (with clear `IVKit` badge), search, kind (`All`, `Lib`, `App`), capability filters (`caps: []`, `.Net`, `.Fs`, `.Clock`, `No FFI`), category, toolchain, sort, cursor pagination, "View JSON" |
| `/packages/[owner]/[name]` | `0 B` | Flagship package inspector — strictly HTML-first (`?tab=overview|capabilities|symbols|graph|versions` server-rendered tabs + plain `<pre>` install bar with optional `<1 KB` non-React progressive copy enhancement): quality score (`0–100`) + checklist sidebar, sanitized README, Capability & FFI Inspector + version capability diff timeline, exported `pub` API symbol table, 3-hop forward deps + `"Used by"` reverse dependents, version history, workspace siblings, SVG badge snippet |
| `/repos/[owner]/[repo]` | `0 B` | Repository & `workspace.blood` hierarchy showing all member packages side-by-side with shared repo stats and any `NameConflict` warnings |
| `/trending` | `0 B` | Trending by activity/stars, newly indexed, recently updated, and `caps: []` Pure Spotlight |
| `/stats` | `0 B` | Ecosystem health report: package/repo totals, capability distribution bars, Blood toolchain adoption, and live Flatline indexer status |
| `/submit` | `96000 B` | Self-serve GitHub repo URL submission form + live Flatline workflow phase progress tracker (`pollWhileVisible` island, 100% functional via plain HTML form POST/GET fallback with JS disabled) linking straight to newly indexed packages |
| `/docs`, `/docs/[...slug]` | `0 B` | Concise guides: publishing for IVKit, Blood capabilities & `Grant`s, JSON-RPC API, hosted `/mcp` setup, and `ivkit` CLI reference |
| `/llms.txt` | route handler | Machine-readable plain-text guide + RPC/MCP pointers for coding agents |
| `/mcp` | route handler | Hosted JSON-RPC 2.0 MCP server (adapted from `flatline/apps/web/src/server/mcp.server.ts`, protocol versions `2025-06-18`, `2025-11-25`, `2026-07-28`) |
| `/badges/[owner]/[name]` | route handler | Proxies SVG badges from `ivkit-api` (`GET /badges/:owner/:name.svg`) with `image/svg+xml` and cache headers |
| `/api/rpc`, `/api/v1/[...path]`, `/api/health` | route handlers | Strict allowlisted proxy to `IVKIT_API_URL` (5s timeout, 1 MiB response cap, IP rate-limiting on `submit.enqueue`, fail-closed when `IVKIT_API_URL` is set) |

### 10.3 Hosted MCP Tools (`POST /mcp`)
Read-only tools (`readOnlyHint: true`):
1. `search_packages` (`q`, optional `kind`, `pure_only`, `cap`, `toolchain`, `limit`)
2. `get_package` (`id`: `"owner/name"`)
3. `inspect_capabilities` (`id`: `"owner/name"` → `caps`, `test_caps`, `allow_ffi`, `grants`, version cap diff history)
4. `get_package_symbols` (`id`: `"owner/name"`, optional `kind`, `q`)
5. `get_dependents` (`id`: `"owner/name"` → forward deps + `"Used by"` reverse dependents)
6. `get_install_snippet` (`id`: `"owner/name"` → `Dep`, `Grant`s, `blood pkg add`, and `ivkit add` command)

Write-annotated tool (`readOnlyHint: false`, `idempotentHint: true`, rate-limited):
7. `submit_repository` (`repo_url` → enqueues a Flatline crawl workflow and returns `{ workflow_id, status }`)

---

## 11. Native `ivkit` Developer CLI (`apps/cli`)

Single native Blood `0.0.28` executable (`ivkit`, `@derive(cli.Command)`), zero unaudited Blood TLS (calls `https://ivkit.sh/api/rpc` or `--registry` via system `curl`, matching `flatline.dev`):
- `ivkit search <query> [--kind lib|app] [--pure] [--cap <name>] [--toolchain <ver>] [--limit <n>] [--json]`
- `ivkit info <owner/name> [--json]` — summary, quality score, capabilities, grants, dependents, versions, and `Dep` snippet
- `ivkit add <owner/name> [--dry-run] [--no-lock] [--json]` — fetches the authoritative package metadata & required transitive `Grant`s from the registry, previews changes cleanly with `--dry-run` (zero writes), and when applied merges any missing transitive `Grant` blocks into local `workspace.blood` / `package.blood` via `ivkit.core`'s comment-preserving patcher before delegating dependency insertion & locking to `blood pkg add` / `blood pkg lock` *(with explicit user confirmation on elevated caps/FFI unless `--yes` is passed)*.
- `ivkit audit [dir] [--json]` — **100% offline**: parses local `workspace.blood` and member `package.blood` manifests using `ivkit.core`, reporting declared caps, FFI flags, undeclared/broad grants, and readiness checklist score.
- `ivkit submit <github-url> [--wait] [--json]` — triggers `submit.enqueue` and optionally polls `submit.status` until indexed.
- `ivkit status [--json]` — registry stats & health check.
- **Distribution *(Design Call)*:** Cross-platform GitHub Actions release workflow (`.github/workflows/release.yml`) building SHA-256 checksummed binaries (`macos-arm64`, `linux-x86_64`, `linux-arm64`) attached to `github.com/ivkit/ivkit` Releases + `apps/web/public/install.sh` (`curl -fsSL https://ivkit.sh/install.sh | sh`) modeled on Flatline's installer.

---

## 12. Railway 4-Service Deployment & Verification Strategy

### Railway Services
| Service | Config | Image | Exposure & Env |
| --- | --- | --- | --- |
| `surrealdb` | `railway.surrealdb.toml` | `surrealdb/surrealdb:v4.1.5` | Private only (`surrealdb.railway.internal:8000`), persistent volume `/data`, `surrealkv:///data/ivkit.db`, credentials via Railway secrets |
| `ivkit-api` | `railway.api.toml` | `Dockerfile.blood` | Private (`ivkit-api.railway.internal:8081`), `GET /health`, `SURREALDB_HOST/PORT/NS/DB/USER/PASSWORD` |
| `ivkit-indexer` | `railway.indexer.toml` | `Dockerfile.blood` | Always-on worker (`ivkit-indexer serve`), `SURREALDB_*`, `GITHUB_TOKEN`, `restartPolicyType = "ON_FAILURE"` |
| `ivkit-web` | `railway.web.toml` | `Dockerfile` | Public HTTPS (`ivkit.sh`), `PORT=3000`, `GET /api/health`, `IVKIT_API_URL=http://ivkit-api.railway.internal:8081` |

### Verification Gates
1. **Offline CI & local gate (no Docker/network required):**
   - `bun scripts/check-workspace.ts` + `bun test ./scripts/ ./apps/web/scripts/`
   - `blood --frozen check && blood --frozen lint && blood --frozen lint --dead`
   - `BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --skip-tag live_surreal`
   - `BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --engine vm --seeds 0:100 --skip-tag live_surreal`
   - `BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --release --guard=underflow --skip-tag vm_only --skip-tag live_surreal`
   - Release builds for `ivkit.api.main`, `ivkit.indexer.main`, and `ivkit.cli.main`
   - `bun --filter @ivkit/web check && bun --filter @ivkit/web build` + `vessel explain` verifying `0 B` routes and `/submit` <= `96000 B`
   - `docker build -f Dockerfile .` and `docker build -f Dockerfile.blood .`
2. **Live SurrealDB `4.1.5` integration gate (`--tag live_surreal`):**
   - Disposable loopback SurrealDB `4.1.5` container (`127.0.0.1`), running Claret rollouts, `flatline.store.conformance.verify_store_conformance` on `Store.Surreal`, full `CatalogStore.Surreal` graph/search/diff/retroactive-dep tests, and end-to-end `apps/api` + `apps/indexer` tests against `GitHubClient.Fake`.
3. **Responsive & Accessibility QA (before launch):**
   - Verify `apps/web` routes at `1440×900`, `390×844`, and `320px` widths, with JavaScript both enabled and disabled on `0 B` and `/submit` routes, checking keyboard navigation, contrast, and zero horizontal overflow.

---

## 13. Delivery Milestones (Suggested Implementation Sequence)

- **Milestone 0 — Unified `IVKit` Rebrand & GitHub Repo:** Cleanly rename existing scaffold symbols, packages (`ivpkg.*` → `ivkit.*`), `@ivkit/web`, `IVKIT_API_URL`, domains (`ivkit.sh`), Railway configs, Dockerfiles, scripts, docs, and adapted skills; re-verify full offline test/lint/build gate green; create public `github.com/ivkit/ivkit` repo and push `main` as `origin`.
- **Milestone 1 — Pure Domain Intelligence (`packages/core`, `packages/store`):** Full manifest/workspace parser (`deps`, `grants`, `test_caps`, `allow_ffi`, `kind`), comment-preserving `Grant` merger, safe `.blood` `pub` symbol scanner, capability diff engine, quality scorer, snippet & SVG badge renderers, expanded `CatalogStore` + `CatalogStore.Memory`, `pkg/verify` property tests.
- **Milestone 2 — SurrealDB Schema & Claret Catalog (`packages/db`):** `ivkit.surql`, Claret rollout setup, `claret typegen` Blood models, `CatalogStore.Surreal` (full-text search, faceted filtering, `contains`/`depends_on` graph traversals, `unresolved_dependency` reconciliation, tombstones), fake + live SurrealDB `4.1.5` tests.
- **Milestone 3 — Flatline `Store.Surreal` (`packages/workflow-store`):** All 34 `flatline.workflow.Store` operations over Claret interactive transactions + passing `flatline.store.conformance.verify_store_conformance` live on SurrealDB `4.1.5`.
- **Milestone 4 — Durable GitHub Discovery & Indexer (`packages/crawler`, `apps/indexer`):** Verified `DiscoverySweepMachine` & `RepoCrawlMachine` (`pkg/verify`), 5-tag backfill + canonical ref precedence + depth-1 dep discovery + fork/collision/tombstone rules, `GitHubClient.Curl` + `GitHubClient.Fake`, `flatline.runner` always-on worker, `ETag` + `pkg/ratelimit` + `RetryBudget`, end-to-end crawl tests.
- **Milestone 5 — JSON-RPC 2.0 Backend & Native CLI (`apps/api`, `apps/cli`):** Full `POST /rpc` method suite, `/badges/:owner/:name.svg`, `/health`, `/v1/*` mirrors, `ivkit` CLI (`search`, `info`, `add` with manifest/grant wiring + `--dry-run`, offline `audit`, `submit`, `status`), and `.github/workflows/release.yml`.
- **Milestone 6 — Flatline-Branded VesselJS Portal, Hosted `/mcp` & Railway Deploy Configs (`apps/web`, Docker, Railway, CI):** Port Flatline's tokens/typography/layout/catalogue styles and `Public Sans`, build all portal routes (`/`, `/packages`, `/packages/[owner]/[name]`, `/repos/[owner]/[repo]`, `/trending`, `/stats`, `/submit`, `/docs`), wire `/mcp`, `/llms.txt`, `/api/rpc`, badges proxy, `install.sh`, Railway 4-service configs, and responsive/zero-JS QA.

---

## 14. Left to the Builder

- Internal file splits inside each Blood package and `apps/web/src/features/*` to stay comfortably under the `600`-line architecture budget.
- Exact point weights of the 0–100 Quality Score criteria (must sum to 100 and expose per-check pass/fail reasons transparently).
- Exact HTML/Markdown sanitization implementation for `README.md` rendering (must strip raw `<script>`, event handlers, `javascript:` URLs, and unsafe HTML).
- Exact GitHub Search query rotation cadence, pagination depth, and per-IP submission rate-limit thresholds (sensible defaults documented in config/env vars).
- Exact CSS composition details for package detail sections, capability diff callouts, and mobile breakpoints within Flatline's token system and `vessel.config.json` budgets.
- Exact test fixtures, `pkg/verify` bounds, and CI workflow job splitting (offline fast gate vs. live SurrealDB Docker job).
