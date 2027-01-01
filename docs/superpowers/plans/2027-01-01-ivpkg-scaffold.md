# `ivpkg` Monorepo Scaffold Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Scaffold `/Users/seanknowles/Documents/Projects/blood-works/ivpkg` as a dual Blood `0.0.28` + Bun `1.5.0` monorepo with package-first Blood registry packages (`packages/core`, `packages/store`), Railway-ready Blood API & discovery indexer apps (`apps/api`, `apps/indexer`), a zero-JS-budgeted VesselJS portal (`apps/web`), 18 ported agent skills, workspace/architecture validators, Dockerfiles, Railway configs, and SHA-pinned CI.

**Architecture:** Blood owns the pure package-first domain (`packages/core`, `caps: []`), storage service boundary (`packages/store`, `caps: []` with `std.BTreeMap`), HTTP API (`apps/api`, dual-stack Railway-ready `pkg/http`), and discovery/manifest-sync worker (`apps/indexer`, Railway Cron entrypoint). Bun `1.5.0` workspaces manage the VesselJS (`vessel-react@0.2.0-alpha.32`, React `19.3.1`) web portal (`apps/web`) with HTML-first layouts, zero-JS catalog pages, and a fail-closed server-side proxy to `IVPKG_API_URL`.

**Tech Stack:** Blood `0.0.28`, Bun `1.5.0`, VesselJS `0.2.0-alpha.32`, React `19.3.1`, TypeScript `7.1.2`, Docker, Railway, GitHub Actions.

**Spec:** [docs/superpowers/specs/2027-01-01-ivpkg-scaffold-design.md](../specs/2027-01-01-ivpkg-scaffold-design.md)

## Global Constraints

- Blood toolchain pinned to `0.0.28` across `workspace.blood`, `.agents/skills/blood/.version`, `.github/workflows/ci.yml`, and `Dockerfile.blood` (with exact SHA-256 digests).
- Bun `1.5.0` only (`oven/bun:1.5.0-slim`); single root `bun.lock`; zero Node/npm/`package-lock.json`; zero `.py` files anywhere in repo.
- All Blood packages, root `package.json`, and `apps/web/package.json` share initial version `0.1.0`.
- `packages/core` and `packages/store` stay `caps: []` and FFI/crypto/TLS-free.
- `apps/web` enforces `maxInitialJsBytes: 0` on `/` and `/packages`, HTML-only `app/layout.tsx`, and fail-closed behavior when `IVPKG_API_URL` is configured.
- `blood --frozen lint` (`blood-lint.json` with `lexicon: true`), `blood --frozen lint --dead`, and `bun scripts/check-workspace.ts` must exit `0` with zero warnings or dead code.

## Review Focus

1. Dotted Blood package names (`ivkit/flatline.state`, `ivkit/flatline.workflow`) must validate cleanly in `packages/core`, route cleanly through `GET /v1/packages/:owner/:name`, and pass `apiProxy.server.ts` allowlist checks without false rejection.
2. Path traversal and encoded-slash inputs (`..`, `%2e%2e`, `%2f`, null bytes, control chars) in package IDs, git paths, or proxy URLs must be rejected with `400`/`403` rather than forwarded or normalized.
3. Malformed or partial `package.blood` / `workspace.blood` inputs (missing `name`, unclosed strings, empty files) must return typed `ManifestError` values in `packages/core` — never trap on UTF-8 slice boundaries or array indexing.
4. When `IVPKG_API_URL` is configured (production) and upstream times out or returns 5xx, `/packages` must fail closed with an unavailable state rather than silently rendering hardcoded seed entries; when unset (local dev), `/packages` renders seed entries while `/api/v1/*` returns `503`.
5. `scripts/check-workspace.ts` must verify Blood/Bun/CI/Docker/skill/docs/link/architecture-budget parity on the clean monorepo without false-failing on portable downstream consumer skills (`blood-state-machines`, `flatline*`).

---

### Task 1: Root Monorepo Configs, Docs, Licenses & Ported Skills

**Files:**
- Create: `workspace.blood`, `package.json`, `blood-lint.json`, `.gitignore`, `.dockerignore`, `.gitattributes`, `.geminiignore`, `.gemini/settings.json`, `.opencode/opencode.jsonc`, `GEMINI.md`, `LICENSE-MIT`, `LICENSE-APACHE`, `SECURITY.md`, `CONTRIBUTING.md`, `README.md`, `AGENTS.md`
- Create: `docs/README.md`, `docs/architecture.md`, `docs/vessel.md`
- Create: `.agents/README.md`, `.agents/skills/*` (15 verbatim + 3 adapted: `blood`, `blood-engineering`, `vesseljs`)

- [x] **Step 1:** Initialize git repository and copy 17 base skills + `install-blood-linux.sh` + `setup-blood/action.yml` from `flatline`.
- [ ] **Step 2:** Adapt `blood/agents/openai.yaml`, `blood-engineering/{SKILL.md,agents/openai.yaml}`, and `vesseljs/{SKILL.md,agents/openai.yaml}` for `ivpkg`.
- [ ] **Step 3:** Author root manifests, agent configs, licenses, and `docs/*.md`.

### Task 2: `packages/core` (`ivpkg.core`, `caps: []`)

**Files:**
- Create: `packages/AGENTS.md`, `packages/core/package.blood`, `packages/core/manifest.blood`, `packages/core/core_tests.blood`

**Interfaces:**
- Produces: `PackageId`, `GitSource`, `PackageEntry`, `ParsedPackage`, `ParsedWorkspace`, `ManifestError`, `validate_package_id`, `validate_entry`, `parse_package_blood`, `parse_workspace_blood`, `render_dep_snippet`.

- [ ] **Step 1:** Write `packages/core/package.blood`, `manifest.blood`, and `core_tests.blood` (covering valid dotted IDs, traversal rejection, malformed manifest errors, `Dep` rendering, and `pkg/verify` property invariants).
- [ ] **Step 2:** Verify `blood pkg lock && blood pkg fetch && blood --frozen check packages/core && BLOOD_NO_VERDICT_CACHE=1 blood --frozen test packages/core`.

### Task 3: `packages/store` (`ivpkg.store`, `caps: []`)

**Files:**
- Create: `packages/store/package.blood`, `packages/store/store.blood`, `packages/store/store_tests.blood`

**Interfaces:**
- Consumes: `ivpkg.core.{PackageId, GitSource, PackageEntry, validate_entry}`
- Produces: `StoreError`, `shareable service Store` (`upsert`, `get`, `list`, `list_by_repo`, `search`, `count`), `MemoryState`, `Store.Memory`, `seed_entries`, `seed_memory_state`.

- [ ] **Step 1:** Implement `packages/store/store.blood` over deterministic `std.BTreeMap<str, PackageEntry>` (`caps: []`) and `Shared<Mutex<MemoryState>>`.
- [ ] **Step 2:** Write `packages/store/store_tests.blood` covering upsert/update, dotted lookup, repo grouping, case-insensitive search, validation refusal, and deterministic seeding.
- [ ] **Step 3:** Verify `blood --frozen check packages/store && BLOOD_NO_VERDICT_CACHE=1 blood --frozen test packages/store`.

### Task 4: `apps/api` (`ivpkg.api`) & `apps/indexer` (`ivpkg.indexer`)

**Files:**
- Create: `apps/api/package.blood`, `apps/api/main.blood`, `apps/api/api_tests.blood`
- Create: `apps/indexer/package.blood`, `apps/indexer/main.blood`, `apps/indexer/indexer_tests.blood`

**Interfaces:**
- Consumes: `ivpkg.core.*`, `ivpkg.store.*`
- Produces: `ivpkg.api.main` (`GET /health`, `GET /v1/packages`, `GET /v1/packages/:owner/:name`, dual-stack Railway listener on `PORT`) and `ivpkg.indexer.main` (`--once`, `--dry-run`, `--json`).

- [ ] **Step 1:** Implement `apps/api/main.blood` with pure testable `route_request(method, target)` + dual-stack `http.serve_on` server, and `apps/api/api_tests.blood` (health, list, `?q=`, `?repo=`, dotted lookup, traversal 400, 404, 405).
- [ ] **Step 2:** Implement `apps/indexer/main.blood` (`@derive(cli.Command)` with `--once`, `--dry-run`, `--json`, `sync_manifests` over `ivpkg.core` + `ivpkg.store`) and `apps/indexer/indexer_tests.blood`.
- [ ] **Step 3:** Run `blood pkg lock && blood pkg fetch && blood --frozen check && blood --frozen lint && blood --frozen lint --dead && BLOOD_NO_VERDICT_CACHE=1 blood --frozen test`.

### Task 5: `apps/web` (`@ivpkg/web` VesselJS Portal)

**Files:**
- Create: `apps/web/AGENTS.md`, `apps/web/package.json`, `apps/web/tsconfig.json`, `apps/web/vessel.config.json`
- Create: `apps/web/app/{layout.tsx,layout.css,page.tsx,page.css,404.tsx,error.tsx,packages/page.tsx,api/health/route.ts,api/v1/[...path]/route.ts}`
- Create: `apps/web/src/styles/{tokens.css,global.css}`, `apps/web/src/server/{apiProxy.server.ts,catalog.server.ts}`
- Create: `apps/web/scripts/proxy-and-catalog.test.ts`

- [ ] **Step 1:** Author VesselJS portal files, oxblood/ivory/ruby editorial CSS, allowlisted `apiProxy.server.ts`, fail-closed `catalog.server.ts`, and Bun unit tests.
- [ ] **Step 2:** Run `bun install` at repo root, verify `bun --filter @ivpkg/web check`, `bun --filter @ivpkg/web build`, `bun --filter @ivpkg/web explain -- / --json` (0B JS), `bun --filter @ivpkg/web explain -- /packages --json` (0B JS), and `bun test ./apps/web/scripts/`.

### Task 6: Railway Configs, Dockerfiles, Workspace Validators & SHA-Pinned CI

**Files:**
- Create: `Dockerfile`, `Dockerfile.blood`, `railway.web.toml`, `railway.api.toml`, `railway.indexer.toml`
- Create: `scripts/architecture-budget.ts`, `scripts/architecture-budget.json`, `scripts/check-workspace.ts`, `scripts/check-workspace.test.ts`
- Create: `.github/workflows/ci.yml`, `.github/dependabot.yml`

- [ ] **Step 1:** Author Dockerfiles, Railway TOML configs, workspace validator + tests, and SHA-pinned CI workflow.
- [ ] **Step 2:** Run `bun scripts/check-workspace.ts && bun test ./scripts/ ./apps/web/scripts/`.

### Task 7: Final Full Verification Gate & Git Commit

- [ ] **Step 1:** Run every Blood, Bun, VesselJS, workspace, binary build, and live indexer dry-run check fresh with zero cached test verdicts.
- [ ] **Step 2:** Commit the clean scaffold on `main` and verify `git status` is clean.
