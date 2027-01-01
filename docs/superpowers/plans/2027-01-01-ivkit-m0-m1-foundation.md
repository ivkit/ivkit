# IVKit Foundation (Milestone 0 & Milestone 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebrand the monorepo cleanly to unified **IVKit** (`https://ivkit.sh`), publish `github.com/ivkit/ivkit`, and build the complete pure-Blood domain intelligence (`ivkit.core`, `caps: []`) and upgraded `CatalogStore` (`ivkit.store`, `caps: []`) with first-party pinned package ordering (`ivkit/flatline.*`, `ivkit/claret`, `ivkit/moon`).

**Architecture:** This is Plan 1 of the phased IVKit platform rollout (covering Milestones 0 and 1; subsequent focused plans cover M2 SurrealDB + Claret `packages/db`, M3 Flatline `Store.Surreal`, M4 GitHub Crawler + Indexer, M5 JSON-RPC 2.0 API + `ivkit` CLI, and M6 Flatline-Branded VesselJS Portal + `/mcp` + Railway). Keeping M0 + M1 as a self-contained plan delivers a green, verified `github.com/ivkit/ivkit` repository and all pure domain contracts immediately without waiting on upstream Claret private-network changes.

**Tech Stack:** Blood `0.0.28` (`workspace.blood`, `package.lock`, `pkg/verify`), Bun `1.5.0` (single root `bun.lock`), VesselJS `0.2.0-alpha.32`, React `19.3.1`, TypeScript `7.1.2`, GitHub CLI (`gh`).

**Spec:** [docs/superpowers/specs/2027-01-01-ivkit-platform-design.md](../specs/2027-01-01-ivkit-platform-design.md)

## Global Constraints

- Blood toolchain pinned to `"0.0.28"` across `workspace.blood`, `.agents/skills/blood/.version`, `.github/workflows/ci.yml`, and `Dockerfile.blood` (all three platform SHA-256 checksums preserved).
- Bun pinned to `"1.5.0"` (`oven/bun:1.5.0-slim`) with a single root `bun.lock` (zero `apps/web/bun.lock`, zero `package-lock.json`, zero `.py` files).
- `packages/core` (`ivkit.core`) and `packages/store` (`ivkit.store`) MUST remain `caps: []` with zero FFI, HTTP, TLS, crypto, or Claret dependencies.
- Architecture budgets (`scripts/architecture-budget.json`): `maxHandAuthoredLines: 600`, `maxFlatCodeFilesPerDir: 20`, `maxBloodPackageDepth: 2`, `maxWebSrcDepth: 4`, `rootAgentsMaxBytes: 6000`, `childAgentsMaxBytes: 5000`.
- Blood lexicon lint (`blood-lint.json`, `lexicon: true`): every top-level item explicitly `pub` or `priv`; test-only helpers stay `priv`; never suffix types with `Ctx`, `Ctrl`, `Err`, `Opts`, or `Cfg`; zero findings on `blood --frozen lint` and `blood --frozen lint --dead`.
- Zero-JS budgets preserved on `/` and `/packages` (`maxInitialJsBytes: 0`), and fail-closed production behavior when `IVKIT_API_URL` is configured.
- Zero `ivpkg` brand/code references remaining anywhere outside historical archive files under `docs/superpowers/` (specifically `2027-01-01-ivpkg-scaffold*`).

## Review Focus

1. **Untrusted UTF-8, comments, and triple-quoted strings in `parse_package_blood` and `scan_blood_symbols`:** Multi-byte UTF-8 doc comments, `pub fn fake()` inside `"""..."""` or `/* ... */`, and unterminated quotes/comments at EOF must never trap on byte slicing and must never emit false symbols (tested in Tasks 4 and 5).
2. **Idempotent, comment-preserving `merge_missing_grants`:** Running `merge_missing_grants` twice on the same manifest must return `added == 0` with byte-identical output on the second call, preserve existing `//` comments, and insert a fresh `grants: [...]` field when none exists (tested in Task 4).
3. **SVG badge XML injection safety:** `render_badge_svg` must XML-escape `<`, `>`, `&`, `"`, `'` across all interpolated text and reject or sanitize invalid characters so arbitrary package metadata can never inject raw SVG/script markup (tested in Task 6).
4. **Tombstone visibility vs. audit retention:** After `CatalogStore.tombstone_repository`, removed packages must disappear from `search_packages` and `count_active`, while `get_package` and `list_versions` still return the tombstoned record and historical capability diffs (tested in Task 7).
5. **Pinned first-party ordering vs. explicit user sort:** `CatalogSort.Default` must surface pinned `ivkit/*` packages (`ivkit/flatline.state`, `ivkit/flatline.workflow`, `ivkit/flatline.runner`, `ivkit/claret`, `ivkit/moon`) ahead of higher-star community packages, while explicit `CatalogSort.Stars` and `CatalogSort.Updated` must honor the requested sort without pinning overrides (tested in Task 7).

---

## File Map

| Task | Files Created / Modified | Responsibility |
| --- | --- | --- |
| Task 1 | `packages/core/*`, `packages/store/*`, `apps/api/*`, `apps/indexer/*`, `package.lock` | Rebrand all Blood package names/namespaces `ivpkg.*` → `ivkit.*` and refresh `package.lock` |
| Task 2 | `package.json`, `bun.lock`, `apps/web/*`, `Dockerfile*`, `railway.*.toml`, `.github/workflows/ci.yml`, `scripts/*`, root/child `AGENTS.md`, docs & adapted skills | Rebrand Bun workspace (`@ivkit/web`, `IVKIT_API_URL`, `https://ivkit.sh`), add `curl` to `Dockerfile.blood` runtime stage, enforce zero stray `ivpkg` refs in `check-workspace.ts` |
| Task 3 | Git remote `origin` (`github.com/ivkit/ivkit`) | Create public `github.com/ivkit/ivkit` repository and push `main` |
| Task 4 | `packages/core/{types.blood,manifest.blood,grant_merge.blood,core_tests.blood,grant_merge_tests.blood}` | Full domain types, `default_pinned_rank`, extended `package.blood`/`workspace.blood` parser, CLI/grant snippet renderers, comment-preserving `merge_missing_grants` |
| Task 5 | `packages/core/{symbols.blood,symbols_tests.blood}` | Bounded safe lexical `.blood` `pub` symbol scanner (`fn`, `struct`, `enum`, `service`, `layer`, `trait`, `const` + `///` doc comments) |
| Task 6 | `packages/core/{audit.blood,badges.blood,audit_badges_tests.blood}` | Static capability diff engine, transparent 0–100 quality scorer, XML-safe deterministic SVG badge renderer |
| Task 7 | `packages/store/{types.blood,store.blood,memory_seed.blood,store_tests.blood}`, `apps/api/{main.blood,api_tests.blood}`, `apps/indexer/{main.blood,indexer_tests.blood}` | Full `CatalogStore` service contract, `CatalogStore.Memory` with pinned ordering, faceted filtering, versions, graph, symbols, tombstones, stats, and updated app callers |

---

### Task 1: Rebrand Blood Workspace Members (`ivpkg.*` → `ivkit.*`)

**Files:**
- Modify: `packages/core/package.blood`, `packages/core/types.blood`, `packages/core/manifest.blood`, `packages/core/core_tests.blood`
- Modify: `packages/store/package.blood`, `packages/store/store.blood`, `packages/store/store_tests.blood`
- Modify: `apps/api/package.blood`, `apps/api/main.blood`, `apps/api/api_tests.blood`
- Modify: `apps/indexer/package.blood`, `apps/indexer/main.blood`, `apps/indexer/indexer_tests.blood`
- Modify: `package.lock` (regenerated via `blood pkg lock`)

**Interfaces:**
- Produces: Blood workspace members `ivkit.core`, `ivkit.store`, `ivkit.api` (`entry: "ivkit.api.main"`, health `service: "ivkit-api"`), `ivkit.indexer` (`entry: "ivkit.indexer.main"`, CLI binary name `"ivkit-indexer"`).

- [ ] **Step 1: Update Blood manifests and namespaces from `ivpkg.*` to `ivkit.*`**

Update every `package.blood` (`name`, `entry`, path `Dep` names) and every `.blood` file (`namespace`, qualified imports, log/CLI/health strings `"ivkit-api"` and `"ivkit-indexer"`). Keep `packages/core` and `packages/store` strictly `caps: []` and version `"0.1.0"`.

- [ ] **Step 2: Refresh `package.lock` and verify zero stray `ivpkg` references in Blood code**

Run: `blood pkg lock && grep -rn "ivpkg\|IVPkg" packages/ apps/api/ apps/indexer/ workspace.blood`
Expected: `blood pkg lock` exits 0; `grep` returns exit 1 (zero matches).

- [ ] **Step 3: Run full Blood check, lint, dead-code, and offline test gates**

Run:
```sh
blood --frozen check && blood --frozen lint && blood --frozen lint --dead
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --engine vm --seeds 0:100
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --release --guard=underflow --skip-tag vm_only
```
Expected: 0 errors, 0 lint findings, 0 dead-code findings, all native/VM/release tests PASS.

- [ ] **Step 4: Commit**

```sh
git add workspace.blood package.lock packages/ apps/api/ apps/indexer/
git commit -m "refactor: rebrand Blood workspace members from ivpkg to ivkit"
```

---

### Task 2: Rebrand Bun Workspace, VesselJS Portal, Dockerfiles, Railway Configs, CI, Docs & Skills

**Files:**
- Modify: `package.json`, `apps/web/package.json`, `bun.lock`
- Modify: `apps/web/src/server/apiProxy.server.ts`, `apps/web/src/server/catalog.server.ts`, `apps/web/scripts/proxy-and-catalog.test.ts`
- Modify: `apps/web/app/layout.tsx`, `apps/web/app/page.tsx`, `apps/web/app/packages/page.tsx`, `apps/web/app/404.tsx`, `apps/web/app/error.tsx`
- Modify: `Dockerfile`, `Dockerfile.blood`, `railway.api.toml`, `railway.indexer.toml`, `railway.web.toml`, `.github/workflows/ci.yml`
- Modify: `scripts/check-workspace.ts`, `scripts/check-workspace.test.ts`, `scripts/architecture-budget.ts`
- Modify: `AGENTS.md`, `packages/AGENTS.md`, `apps/web/AGENTS.md`, `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE-MIT`, `LICENSE-APACHE`, `docs/README.md`, `docs/architecture.md`, `docs/vessel.md`
- Modify: `.agents/README.md`, `.agents/skills/blood/agents/openai.yaml`, `.agents/skills/blood-engineering/SKILL.md`, `.agents/skills/blood-engineering/agents/openai.yaml`, `.agents/skills/vesseljs/SKILL.md`, `.agents/skills/vesseljs/agents/openai.yaml`

**Interfaces:**
- Consumes: Task 1 Blood package names (`ivkit.api.main`, `ivkit.indexer.main`) and binaries (`/usr/local/bin/ivkit-api`, `/usr/local/bin/ivkit-indexer`).
- Produces: `@ivkit/web`, `IVKIT_API_URL` env var (`http://ivkit-api.railway.internal:8081`), canonical domain `https://ivkit.sh`, canonical GitHub link `https://github.com/ivkit/ivkit`, `Dockerfile.blood` runtime image including `curl`, and `scripts/check-workspace.ts` asserting zero stray `ivpkg` strings outside `docs/superpowers/`.

- [ ] **Step 1: Add failing workspace guard test for stray `ivpkg` branding in `scripts/check-workspace.test.ts`**

Add a test `"checkWorkspace rejects stray ivpkg references outside historical specs"` that writes a temp fixture containing `ivpkg` in `README.md` and asserts `checkWorkspace(dir).errors` reports a stray brand reference while allowing `docs/superpowers/` archive files.

- [ ] **Step 2: Run workspace script tests to verify the new test fails**

Run: `bun test ./scripts/check-workspace.test.ts`
Expected: FAIL (guard not yet implemented).

- [ ] **Step 3: Rebrand Bun workspace, web portal, infra configs, docs, skills, and add `curl` to `Dockerfile.blood` runtime stage**

Key exact values to apply:
- `package.json`: `"name": "ivkit"`, scripts using `--filter @ivkit/web`.
- `apps/web/package.json`: `"name": "@ivkit/web"`; regenerate single root `bun.lock` with `bun install`.
- `apiProxy.server.ts` & `catalog.server.ts`: read `env.IVKIT_API_URL` (replace `IVPKG_API_URL`), error copy referencing `ivkit-api`, internal dummy URL `http://ivkit.local`.
- `Dockerfile.blood`: build `/out/ivkit-api` and `/out/ivkit-indexer`, install `ca-certificates curl` in `runtime` stage, create system user `ivkit`, default `CMD ["/usr/local/bin/ivkit-api"]`.
- `railway.api.toml`, `railway.indexer.toml`, `railway.web.toml`: reference `/usr/local/bin/ivkit-api`, `/usr/local/bin/ivkit-indexer`, and `IVKIT_API_URL = "http://ivkit-api.railway.internal:8081"`.
- `.github/workflows/ci.yml`: build `ivkit.api.main` / `ivkit.indexer.main`, tags `ivkit-web:ci` / `ivkit-blood:ci`, and add `submodules: recursive` on `actions/checkout` steps so `vendor/claret` and `vendor/flatline` git submodules check out in CI.
- `scripts/check-workspace.ts`: update `@ivpkg/web` message to `@ivkit/web`, allow `.Path` dependencies resolving into `vendor/<submodule>/...` when `<resolved>/package.blood` exists with a matching `name:`, and add check scanning non-archive tracked text files (excluding `docs/superpowers/**` and `vendor/**`) for accidental `\bivpkg\b` (case-insensitive) regressions.
- Update `AGENTS.md` (<= 6000 B), child `AGENTS.md` (<= 5000 B), `docs/`, `README.md`, `LICENSE-*` (`IVKit contributors`), and adapted `.agents/skills/*` to `IVKit` / `https://ivkit.sh` / `github.com/ivkit/ivkit`.

- [ ] **Step 4: Run full offline verification gate**

Run:
```sh
bun scripts/check-workspace.ts
bun test ./scripts/ ./apps/web/scripts/
bun run check:web && bun run build:web
bun --cwd apps/web run --silent explain -- / --json
bun --cwd apps/web run --silent explain -- /packages --json
```
Expected: All workspace/unit tests PASS, web typecheck & build PASS, both `/` and `/packages` report `gzipBytes: 0`.

- [ ] **Step 5: Commit**

```sh
git add -A
git commit -m "refactor: unify branding, web workspace, Docker, Railway, and CI under IVKit"
```

---

### Task 3: Create Public `github.com/ivkit/ivkit` Repository and Push `main`

**Files:**
- External GitHub repository: `https://github.com/ivkit/ivkit` (public)
- Git config: `origin` remote pointing to `https://github.com/ivkit/ivkit.git`

**Interfaces:**
- Consumes: Clean verified `main` branch from Tasks 1–2.
- Produces: Public GitHub repository `github.com/ivkit/ivkit` with `main` pushed and tracked as `origin/main`.

- [ ] **Step 1: Verify GitHub CLI authentication and confirm repo does not already exist**

Run: `gh auth status && gh repo view ivkit/ivkit`
Expected: Authenticated for org `ivkit`; `ivkit/ivkit` not found (or if already created, skip creation and wire remote).

- [ ] **Step 2: Create public `ivkit/ivkit` repo and push current branch**

Run:
```sh
gh repo create ivkit/ivkit --public \
  --description "IVKit — Package registry, capability inspector, and ecosystem discovery platform for Blood" \
  --homepage "https://ivkit.sh" \
  --source . --remote origin --push
```
Expected: `https://github.com/ivkit/ivkit` created and current branch pushed cleanly.

- [ ] **Step 3: Verify remote tracking and clean working tree**

Run: `git remote -v && git status -sb`
Expected: `origin` points to `github.com/ivkit/ivkit`, current branch tracks `origin/<branch>`, clean tree.

---

### Task 4: Upgrade `ivkit.core` Domain Types, Extended Manifest Parsers & Lossless `Grant` Merger

**Files:**
- Modify: `packages/core/types.blood` (keep <= 600 lines; split validation helpers if needed into `packages/core/validate.blood`)
- Modify: `packages/core/manifest.blood` (keep <= 600 lines)
- Create: `packages/core/grant_merge.blood`
- Modify: `packages/core/core_tests.blood`
- Create: `packages/core/grant_merge_tests.blood`

**Interfaces:**
- Produces (all `pub`, `caps: []` in `namespace ivkit.core`):
  - Enums: `PackageKind { Lib, App }`, `PackageStatus { Active, Archived, Removed }`, `GitRefKind { Tag, Branch, Rev }`, `DepSourceKind { Blood, Git, Path }`, `CapabilitySeverity { None, Additive, Elevated }`, `ExportedSymbolKind { Fn, Struct, Enum, Service, Layer, Trait, Const }`, `BadgeMetric { Version, Caps, Score, Listed }`
  - Structs:
    - `DeclaredDep { name: str, source_kind: DepSourceKind, git_url: Option<str>, git_ref: Option<str>, git_path: Option<str>, caps: Vec<str>, allow_ffi: bool, allow_callback: bool }`
    - `DeclaredGrant { source: str, via: Vec<str>, caps: Vec<str>, allow_ffi: bool, allow_callback: bool }`
    - `CapabilityDiff { added_caps: Vec<str>, removed_caps: Vec<str>, ffi_added: bool, ffi_removed: bool, callback_added: bool, new_grants_count: u64, severity: CapabilitySeverity }`
    - `QualityCheck { id: str, label: str, passed: bool, points: u64, max_points: u64, detail: str }`
    - `QualityScore { total: u64, checks: Vec<QualityCheck> }`
    - `ExportedSymbol { kind: ExportedSymbolKind, name: str, signature: str, doc_comment: str, file_path: str, line: u64 }`
    - `VersionSnapshot { version: str, git_ref: str, commit_sha: str, toolchain: str, caps: Vec<str>, allow_ffi: bool, allow_callback: bool, grants_count: u64, deps: Vec<DeclaredDep>, diff: Option<CapabilityDiff>, published_at: str }`
    - `RepositoryRecord { slug: str, owner: str, repo_name: str, html_url: str, clone_url: str, default_branch: str, description: str, stars: u64, forks: u64, open_issues: u64, archived: bool, is_fork: bool, status: PackageStatus, tombstoned_at: Option<str>, topics: Vec<str>, license: str, pushed_at: str, etag: Option<str>, is_workspace: bool, workspace_toolchain: Option<str>, workspace_members: Vec<str>, conflict_warnings: Vec<str> }`
    - Extended `GitSource { url: str, git_ref: str, ref_kind: GitRefKind = .Tag, path: Option<str> = .None }`
    - Extended `PackageEntry` adding `kind: PackageKind = .Lib`, `status: PackageStatus = .Active`, `tombstoned_at: Option<str> = .None`, `pinned_rank: Option<i64> = .None`, `test_caps: Vec<str> = []`, `allow_ffi: bool = false`, `allow_callback: bool = false`, `has_ffi_block: bool = false`, `grants: Vec<DeclaredGrant> = []`, `categories: Vec<str> = []`, `quality_score: u64 = 0`, `stars: u64 = 0`, `dependents_count: u64 = 0`, `symbols_count: u64 = 0`, `latest_cap_severity: CapabilitySeverity = .None`, `updated_at: str = ""`
    - Extended `ParsedPackage` adding `kind: PackageKind`, `toolchain: Option<str>`, `license: Option<str>`, `test_caps: Vec<str>`, `deps: Vec<DeclaredDep>`, `grants: Vec<DeclaredGrant>`, `has_ffi_block: bool`
    - Extended `ParsedWorkspace` adding `grants: Vec<DeclaredGrant>`
  - Functions:
    - `default_pinned_rank(id: PackageId) -> Option<i64>` (`ivkit/flatline.state -> 1`, `ivkit/flatline.workflow -> 2`, `ivkit/flatline.runner -> 3`, `ivkit/claret -> 4`, `ivkit/moon -> 5`, any other `ivkit/* -> 100`, non-`ivkit` -> `.None`)
    - `render_grant_snippets(grants: Vec<DeclaredGrant>) -> Vec<str>`
    - `render_cli_add_command(entry: PackageEntry) -> str fails { ManifestError }`
    - `render_ivkit_add_command(entry: PackageEntry) -> str fails { ManifestError }`
    - `merge_missing_grants(manifest_text: str, required: Vec<DeclaredGrant>) -> (str, u64) fails { ManifestError }`

- [ ] **Step 1: Write failing unit & `pkg/verify` tests in `core_tests.blood` and `grant_merge_tests.blood`**

Tests to add:
- `"parses extended package.blood deps, grants, test_caps, ffi, and kind"` — parses a `package.blood` with `entry`, `toolchain`, `license`, `test_caps: [.Fs]`, `.Blood`/`.Git`/`.Path` deps (including `allow_ffi: true`, `allow_callback: true`, `caps: [.Clock]`), `grants: [...]`, and an `ffi: { ... }` block; asserts `kind == .App`, `has_ffi_block == true`, exact `deps.len() == 3`, `grants.len() == 1`.
- `"parses workspace.blood grants alongside members and toolchain"` — parses `workspace.blood` with 3 `Grant` entries including `allow_ffi: true`.
- `"parse_package_blood handles multi-byte UTF-8 and unterminated inputs without trapping"` — covers Review Focus #1 (emoji/accented UTF-8 strings, unterminated quotes/blocks/comments at EOF).
- `"default_pinned_rank prioritizes flatline, claret, and moon"` — asserts exact ranks `1..5` for `ivkit/flatline.{state,workflow,runner}`, `ivkit/claret`, `ivkit/moon`, `100` for other `ivkit/*`, `.None` for third-party owners.
- `"renders Dep with tag vs branch vs rev, Grant snippets, blood pkg add, and ivkit add"` — asserts exact snippet formatting for `.Tag`, `.Branch`, and `.Rev`.
- `"merge_missing_grants preserves comments, adds missing grants, and is idempotent"` (in `grant_merge_tests.blood`, covering Review Focus #2) — tests (a) manifest with existing `grants: [...]` + `//` comments adds only missing grant (`added == 1`) and re-running returns `added == 0` with identical output, (b) manifest without any `grants:` field inserts `grants: [...]` before closing `}` cleanly and re-parses via `parse_package_blood`/`parse_workspace_blood`.
- `pkg/verify` property test (`verify.check`) asserting `merge_missing_grants` idempotence across generated `Grant` lists.

- [ ] **Step 2: Run tests to verify they fail**

Run: `BLOOD_NO_VERDICT_CACHE=1 blood --frozen test packages/core/core_tests.blood packages/core/grant_merge_tests.blood`
Expected: FAIL (new types/functions undefined).

- [ ] **Step 3: Implement extended types, parsers, snippet renderers, and `grant_merge.blood`**

Split validation helpers into `packages/core/validate.blood` if `types.blood` approaches 500 lines so every file stays comfortably <= 600 lines. Keep byte scanning strictly bounds-checked with zero trapping slices.

- [ ] **Step 4: Run Blood check, lint, dead-code, and core tests (native + VM)**

Run:
```sh
blood --frozen check && blood --frozen lint && blood --frozen lint --dead
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test packages/core/
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --engine vm --seeds 0:100 packages/core/
```
Expected: All core tests and `pkg/verify` checks PASS; 0 lint/dead-code findings.

- [ ] **Step 5: Commit**

```sh
git add packages/core/
git commit -m "feat(core): extend manifest parsers, domain types, pinned ranks, and lossless grant merger"
```

---

### Task 5: Safe Lexical `.blood` Exported `pub` Symbol Scanner (`packages/core/symbols.blood`)

**Files:**
- Create: `packages/core/symbols.blood`
- Create: `packages/core/symbols_tests.blood`

**Interfaces:**
- Consumes: `ExportedSymbolKind`, `ExportedSymbol` from `packages/core/types.blood`.
- Produces (in `namespace ivkit.core`, `caps: []`):
  - `pub const MAX_SYMBOL_FILES: u64 = 64`
  - `pub const MAX_SYMBOL_TOTAL_BYTES: u64 = 1_048_576`
  - `pub const MAX_DOC_COMMENT_BYTES: u64 = 280`
  - `pub fn is_scannable_blood_path(path: str) -> bool` (returns `false` for non-`.blood`, `*_tests.blood`, `tests/...`, `examples/...`)
  - `pub fn scan_blood_symbols(file_path: str, source: str, max_symbols: u64) -> Vec<ExportedSymbol>`
  - `pub fn scan_package_symbols(files: Vec<(str, str)>) -> Vec<ExportedSymbol>` (enforces `MAX_SYMBOL_FILES` and `MAX_SYMBOL_TOTAL_BYTES`, filters via `is_scannable_blood_path`, deterministic output order)

- [ ] **Step 1: Write failing tests in `packages/core/symbols_tests.blood`**

Tests to include:
- `"extracts all top-level pub kinds with preceding doc comments and normalized signatures"` — fixture containing `///` docs before `pub fn`, `pub struct`, `pub enum`, `pub shareable service`, `pub service`, `pub layer`, `pub trait`, `pub const`, plus `priv fn` and nested `pub` fields inside a struct (brace depth > 0 must NOT emit struct fields as top-level symbols); asserts exact `kind`, `name`, single-line `signature` (excluding body), `doc_comment`, and 1-based `line`.
- `"ignores fake pub declarations inside strings, triple-quoted strings, line comments, and nested block comments"` (covering Review Focus #1) — asserts 0 false positives on `"""pub fn fake() {}"""`, `r"pub struct Fake {}"`, `// pub enum Fake {}`, `/* outer /* inner */ pub fn fake2() {} */`, and safely handles multi-byte UTF-8 truncation at `MAX_DOC_COMMENT_BYTES` on valid UTF-8 char boundaries without trapping.
- `"enforces file exclusions, 64-file cap, and 1 MiB byte cap"` — verifies `foo_tests.blood` and `tests/helper.blood` are skipped, and scanning stops cleanly at `MAX_SYMBOL_FILES` and `MAX_SYMBOL_TOTAL_BYTES`.

- [ ] **Step 2: Run tests to verify failure**

Run: `BLOOD_NO_VERDICT_CACHE=1 blood --frozen test packages/core/symbols_tests.blood`
Expected: FAIL (`scan_blood_symbols` undefined).

- [ ] **Step 3: Implement `packages/core/symbols.blood`**

Track brace depth (`depth == 0` for top-level items), string/raw-string/triple-quote states, `//` line comments (capturing consecutive `///` lines and clearing on blank lines or non-doc tokens), and nested `/* ... */` block comments. Truncate `doc_comment` using `std.text.floor_char_boundary` so UTF-8 slicing can never trap.

- [ ] **Step 4: Run Blood check, lint, and tests (native + VM)**

Run:
```sh
blood --frozen check && blood --frozen lint && blood --frozen lint --dead
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test packages/core/symbols_tests.blood
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --engine vm --seeds 0:50 packages/core/symbols_tests.blood
```
Expected: All symbol scanner tests PASS, 0 lint findings.

- [ ] **Step 5: Commit**

```sh
git add packages/core/symbols.blood packages/core/symbols_tests.blood
git commit -m "feat(core): add bounded safe lexical .blood pub symbol scanner"
```

---

### Task 6: Capability Diff Engine, Transparent Quality Scorer & Deterministic SVG Badges

**Files:**
- Create: `packages/core/audit.blood`
- Create: `packages/core/badges.blood`
- Create: `packages/core/audit_badges_tests.blood`

**Interfaces:**
- Consumes: `PackageEntry`, `VersionSnapshot`, `CapabilityDiff`, `CapabilitySeverity`, `QualityCheck`, `QualityScore`, `BadgeMetric` from `packages/core/types.blood`.
- Produces (in `namespace ivkit.core`, `caps: []`):
  - `pub fn diff_capabilities(prev: Option<VersionSnapshot>, curr: VersionSnapshot) -> CapabilityDiff`
  - `pub fn score_package(entry: PackageEntry, has_readme: bool, documented_symbols: u64, total_symbols: u64, archived: bool) -> QualityScore`
  - `pub fn xml_escape(input: str) -> str`
  - `pub fn render_badge_svg(entry: PackageEntry, metric: BadgeMetric) -> str`

- [ ] **Step 1: Write failing tests in `packages/core/audit_badges_tests.blood`**

Tests to include:
- `"diff_capabilities classifies None, Additive, and Elevated changes deterministically"` — (a) initial version (`prev: .None`) with `caps: []` -> `.None`; (b) adding `.Clock` -> `.Additive`; (c) adding `.Net`, `.Fs`, `.Process`, `allow_ffi: true`, or `allow_callback: true` -> `.Elevated`; (d) removing `.Net` only -> `.None` with `removed_caps == ["Net"]`; asserts sorted deterministic `added_caps` and `removed_caps`.
- `"score_package sums to 100 and explains every failed check transparently"` — asserts a pure `0.0.28` tagged package with README, SPDX license, documented symbols, and active repo scores `100` (sum of `max_points == 100` across all 7 checks), while an untagged branch package with no README, FFI enabled, and archived repo drops the exact points for those failed checks with non-empty `detail`.
- `"render_badge_svg renders all four metrics and escapes XML injection payloads"` (covering Review Focus #3) — tests `.Version`, `.Caps` (`caps: [] pure` vs `.Clock, .Net`), `.Score` (`94/100`), `.Listed` (`ivkit.sh`), and verifies `xml_escape("<script>alert(\"x\")&'</script>")` produces zero unescaped `<`, `>`, `&`, `"`, `'`.
- `pkg/verify` property test asserting `score_package(...).total <= 100` and `sum(passed points) == total` across generated inputs.

- [ ] **Step 2: Run tests to verify failure**

Run: `BLOOD_NO_VERDICT_CACHE=1 blood --frozen test packages/core/audit_badges_tests.blood`
Expected: FAIL (functions undefined).

- [ ] **Step 3: Implement `packages/core/audit.blood` and `packages/core/badges.blood`**

Quality score fixed weights (sum = 100):
1. `manifest_toolchain` (15 pts): valid `PackageEntry` and `toolchain == "0.0.28"`
2. `readme_summary` (20 pts): non-empty `summary` (5 pts) + `has_readme` (15 pts)
3. `spdx_license` (15 pts): non-empty `license` (not `"UNLICENSED"` / `"UNKNOWN"`)
4. `tagged_release` (15 pts): `source.ref_kind == .Tag`
5. `cap_hygiene` (15 pts): `caps.is_empty() && !allow_ffi && !has_ffi_block` (15 pts); non-FFI minimal caps (10 pts); FFI declared with explicit grants (5 pts)
6. `documented_api` (10 pts): `total_symbols == 0` or `documented_symbols * 2 >= total_symbols` (full 10 pts, else 5 pts if any documented)
7. `repo_active` (10 pts): `!archived && status == .Active`

SVG badge styling: crisp square corners (`rx="0"`), `#16191e` left label plate, semantic right value plate (`#d70c29` IVKit crimson for `.Listed`/`.Version`, `#0f7a53` emerald for `caps: [] pure` and score >= 80, `#a35b00` amber for elevated caps/medium score, `#535a62` slate for neutral).

- [ ] **Step 4: Run Blood check, lint, dead-code, and tests (native + VM)**

Run:
```sh
blood --frozen check && blood --frozen lint && blood --frozen lint --dead
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test packages/core/
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --engine vm --seeds 0:100 packages/core/
```
Expected: All `ivkit.core` tests and `pkg/verify` checks PASS.

- [ ] **Step 5: Commit**

```sh
git add packages/core/audit.blood packages/core/badges.blood packages/core/audit_badges_tests.blood
git commit -m "feat(core): add capability diff engine, quality scorer, and SVG badge builder"
```

---

### Task 7: Upgrade `ivkit.store` to Full `CatalogStore` Contract + `CatalogStore.Memory` + App Integration

**Files:**
- Create: `packages/store/types.blood`
- Create: `packages/store/memory_seed.blood`
- Modify: `packages/store/store.blood`
- Modify: `packages/store/store_tests.blood`
- Modify: `apps/api/main.blood`, `apps/api/api_tests.blood`
- Modify: `apps/indexer/main.blood`, `apps/indexer/indexer_tests.blood`

**Interfaces:**
- Consumes: All upgraded types from `ivkit.core` (Tasks 4–6).
- Produces (in `namespace ivkit.store`, `caps: []`):
  - `CatalogSort { Default, Score, Stars, Updated, Dependents }`
  - `CatalogFilter { query: Option<str> = .None, kind: Option<ivkit.core.PackageKind> = .None, cap: Option<str> = .None, pure_only: bool = false, no_ffi: bool = false, toolchain: Option<str> = .None, category: Option<str> = .None, repo_slug: Option<str> = .None, sort: CatalogSort = .Default, limit: u64 = 50, offset: u64 = 0 }`
  - `SearchPage { packages: Vec<ivkit.core.PackageEntry>, total: u64, has_more: bool }`
  - `DepEdge { from_key: str, to_key: Option<str>, dep_name: str, source_kind: ivkit.core.DepSourceKind, requested_caps: Vec<str>, allow_ffi: bool, ref_spec: str }`
  - `DependentSummary { id: ivkit.core.PackageId, version: str, summary: str, stars: u64, is_pure: bool }`
  - `PackageGraph { dependencies: Vec<DepEdge>, dependents: Vec<DependentSummary>, dependents_total: u64 }`
  - `CountBucket { label: str, count: u64 }`
  - `OverviewStats { packages_count: u64, repos_count: u64, pure_count: u64, ffi_count: u64, capabilities: Vec<CountBucket>, toolchains: Vec<CountBucket>, pinned: Vec<ivkit.core.PackageEntry>, trending: Vec<ivkit.core.PackageEntry>, recent: Vec<ivkit.core.PackageEntry> }`
  - `pub shareable service CatalogStore` (replacing legacy `Store` cleanly across workspace):
    - `upsert_repository(repo: ivkit.core.RepositoryRecord) fails { StoreError }`
    - `get_repository(slug: str) -> ivkit.core.RepositoryRecord fails { StoreError }`
    - `upsert_package(entry: ivkit.core.PackageEntry) fails { StoreError }`
    - `get_package(id: ivkit.core.PackageId) -> ivkit.core.PackageEntry fails { StoreError }`
    - `search_packages(filter: CatalogFilter) -> SearchPage`
    - `list_by_repo(repo_slug: str) -> Vec<ivkit.core.PackageEntry>`
    - `upsert_versions(id: ivkit.core.PackageId, versions: Vec<ivkit.core.VersionSnapshot>) fails { StoreError }`
    - `list_versions(id: ivkit.core.PackageId) -> Vec<ivkit.core.VersionSnapshot> fails { StoreError }`
    - `replace_symbols(id: ivkit.core.PackageId, symbols: Vec<ivkit.core.ExportedSymbol>) fails { StoreError }`
    - `list_symbols(id: ivkit.core.PackageId, kind: Option<ivkit.core.ExportedSymbolKind>, query: Option<str>, limit: u64) -> Vec<ivkit.core.ExportedSymbol> fails { StoreError }`
    - `replace_dependencies(id: ivkit.core.PackageId, deps: Vec<DepEdge>) fails { StoreError }`
    - `get_graph(id: ivkit.core.PackageId, max_depth: u64, dependents_limit: u64) -> PackageGraph fails { StoreError }`
    - `tombstone_repository(slug: str, tombstoned_at: str) -> u64 fails { StoreError }`
    - `overview_stats() -> OverviewStats`
    - `count_active() -> u64`
  - `pub layer CatalogStore.Memory(move handle: std.sync.Shared<std.sync.Mutex<MemoryState>>): CatalogStore`
  - `pub fn seed_memory_state() -> MemoryState` preloaded with pinned first-party packages (`ivkit/flatline.state` rank 1, `ivkit/flatline.workflow` rank 2, `ivkit/flatline.runner` rank 3, `ivkit/claret` rank 4, `ivkit/moon` rank 5) plus repositories, sample versions, symbols, and `depends_on` edges (`flatline.workflow -> flatline.state`, `flatline.runner -> flatline.workflow`).

- [ ] **Step 1: Write failing tests in `packages/store/store_tests.blood`**

Tests to include:
- `"seed catalog pins flatline, claret, and moon at the top on default sort while honoring explicit sorts"` (covering Review Focus #5) — inserts a community package `acme/superstar` with `stars: 9999` and `quality_score: 100`, asserts `CatalogSort.Default` places `ivkit/flatline.state`..`ivkit/moon` ahead of `acme/superstar`, while `CatalogSort.Stars` places `acme/superstar` first.
- `"faceted filtering combines kind, pure_only, no_ffi, cap, toolchain, category, and pagination"` — tests every filter dimension plus `limit` / `offset` / `has_more`.
- `"dependency graph computes multi-hop forward deps and reverse Used By dependents"` — asserts `flatline.state` has `dependents_count >= 1` (`flatline.workflow`), and `get_graph("ivkit/flatline.runner", max_depth: 3, ...)` traverses `runner -> workflow -> state` without cycles.
- `"tombstone_repository hides removed packages from active search and counts while preserving history"` (covering Review Focus #4) — tombstones a repo, asserts `count_active()` drops and `search_packages` excludes it, while `get_package` returns `status == .Removed` and `list_versions` still returns its version snapshots.
- `"overview_stats computes capability and toolchain breakdowns accurately"` — asserts exact totals, pure/FFI counts, and pinned/trending slices.

- [ ] **Step 2: Run store tests to verify failure**

Run: `BLOOD_NO_VERDICT_CACHE=1 blood --frozen test packages/store/store_tests.blood`
Expected: FAIL (`CatalogStore` undefined).

- [ ] **Step 3: Implement `packages/store/{types.blood,memory_seed.blood,store.blood}` and update `apps/api` and `apps/indexer` callers**

Keep every file <= 600 lines and `packages/store/package.blood` strictly `caps: []`. Update `apps/api/main.blood` and `apps/indexer/main.blood` (and their tests) to use `CatalogStore` / `CatalogStore.Memory` cleanly (preserving JSON wire fields `id`, `version`, `summary`, `repo_slug`, `source.{url, git_ref, path}`, `toolchain`, `license`, `caps` expected by `apps/web/src/server/catalog.server.ts`) so the entire workspace compiles and passes every test.

- [ ] **Step 4: Run complete offline verification suite across the entire repository**

Run:
```sh
bun scripts/check-workspace.ts
bun test ./scripts/ ./apps/web/scripts/
blood --frozen check && blood --frozen lint && blood --frozen lint --dead
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --engine vm --seeds 0:100
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --release --guard=underflow --skip-tag vm_only
bun run check:web && bun run build:web
```
Expected: 100% PASS across workspace checks, architecture budgets (<= 600 lines per file), Blood lint/dead/native/VM/release tests, and VesselJS web build.

- [ ] **Step 5: Commit**

```sh
git add packages/store/ apps/api/ apps/indexer/
git commit -m "feat(store): upgrade to CatalogStore with pinned ordering, graph, symbols, and tombstones"
```

---

## Next Plans (After M0–M1 Land)

- **Plan 2 (`M2 + M3`):** `packages/db` (`ivkit.surql`, Claret `typegen`, rollouts, `CatalogStore.Surreal`) + `packages/workflow-store` (34-op Flatline `Store.Surreal` + live `flatline.store.conformance` gate on SurrealDB `4.1.5`).
- **Plan 3 (`M4`):** `packages/crawler` (`pkg/verify`-checked `DiscoverySweepMachine` & `RepoCrawlMachine`) + `apps/indexer` (always-on `flatline.runner` + `GitHubClient.Curl`).
- **Plan 4 (`M5`):** `apps/api` (full JSON-RPC 2.0 `POST /rpc` + SVG badges) + `apps/cli` (`ivkit` CLI + `.github/workflows/release.yml`).
- **Plan 5 (`M6`):** `apps/web` (Flatline visual system rip, all portal routes, hosted `/mcp`, `/llms.txt`, `install.sh`) + Railway 4-service topology & responsive/zero-JS QA.
