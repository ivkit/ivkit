# IVKit

Package-first registry, capability inspector, and discovery indexer for the **Blood** programming language (`v0.1.0`), **Blood `0.0.28`** (`workspace.blood`, `package.lock`, Clang 16+), **Bun `1.5.0`** (zero Node/npm/Python), hosted on **Railway**.

- **Lint & configs:** `blood-lint.json` (`lexicon: true`, allow `lex_stutter_error`); `.opencode/opencode.jsonc`, `.gemini/settings.json`, `GEMINI.md`, `.geminiignore`.
- **Dual workspace:** Root `workspace.blood` owns Blood members (`packages/core`, `packages/store`, `apps/api`, `apps/indexer`); root `package.json` + single root `bun.lock` own Bun workspaces (`apps/web`, future TS packages under `packages/*`).

## Safety & invariants

- **Capability minimalism:** `packages/core` and `packages/store` stay `caps: []` and link zero Blood crypto, TLS, HTTP, or C FFI.
- **No silent production fallback:** When `IVKIT_API_URL` is configured on Railway, `apps/web` fails closed on API outage instead of silently showing hardcoded seed data.
- **Strict boundary validation:** Dotted Blood package names (`ivkit/flatline.state`) are valid; traversal segments (`..`, `%2e`, `%2f`, control chars) are rejected at both `ivkit.core` and `apps/web/src/server/apiProxy.server.ts`.
- **Pre-alpha TLS boundary:** Blood `0.0.28` crypto/TLS remains unaudited; terminate public HTTPS at Railway's edge proxy and keep internal service traffic on `*.railway.internal`.
- Keep `.swarm/`, `.swarm-worktrees/` untracked; never commit secrets or `package-lock.json`.

## Area guides

| Area | Guide |
| --- | --- |
| `packages/` | [packages/AGENTS.md](packages/AGENTS.md) |
| `apps/web/` | [apps/web/AGENTS.md](apps/web/AGENTS.md) |
| `apps/api/` | `ivkit.api` (`pkg/http` dual-stack Railway API: `/health`, `/v1/packages`, `/v1/packages/:owner/:name`) |
| `apps/indexer/` | `ivkit.indexer` (`@derive(cli.Command)` Railway Cron discovery & manifest sync worker) |
| Docs & specs | [docs/README.md](docs/README.md), [docs/architecture.md](docs/architecture.md), [docs/vessel.md](docs/vessel.md) |

## Skills

Under `.agents/skills/` (`blood/.version` == `workspace.blood`):

- Blood: [blood](.agents/skills/blood/SKILL.md), [blood-engineering](.agents/skills/blood-engineering/SKILL.md), [blood-state-machines](.agents/skills/blood-state-machines/SKILL.md), [flatline](.agents/skills/flatline/SKILL.md), [flatline-architecture](.agents/skills/flatline-architecture/SKILL.md), [flatline-patterns](.agents/skills/flatline-patterns/SKILL.md), [flatline-review](.agents/skills/flatline-review/SKILL.md)
- Web/UI: [vesseljs](.agents/skills/vesseljs/SKILL.md), [design-taste-frontend](.agents/skills/design-taste-frontend/SKILL.md), [frontend-design-deslop](.agents/skills/frontend-design-deslop/SKILL.md), [.agents/README.md](.agents/README.md)

## Verification commands

Run `blood pkg fetch` and `bun install --frozen-lockfile` first. CI: [ci.yml](.github/workflows/ci.yml).

```sh
bun scripts/check-workspace.ts
bun test ./scripts/ ./apps/web/scripts/
blood --frozen check && blood --frozen lint && blood --frozen lint --dead
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --engine vm --seeds 0:100
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --release --guard=underflow --skip-tag vm_only
bun --filter @ivkit/web check && bun --filter @ivkit/web build
```
