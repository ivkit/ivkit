# Contributing to IVKit

IVKit 0.1.0 targets **Blood `0.0.28`**, **Clang 16+**, and **Bun `1.5.0+`**.
Run the baseline checks from the repository root:

```sh
blood pkg fetch
bun install --frozen-lockfile
bun scripts/check-workspace.ts
bun test ./scripts/ ./apps/web/scripts/
blood --frozen check && blood --frozen lint && blood --frozen lint --dead
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test
```

## Where Changes Belong

| Location | Purpose |
| --- | --- |
| [packages/](packages/) | Pure, reusable Blood libraries (`ivkit.core`, `ivkit.store`) with `caps: []`. |
| [apps/api/](apps/api/) | Native Blood HTTP API (`ivkit.api`) serving `/health` and `/v1/packages*` on Railway. |
| [apps/indexer/](apps/indexer/) | Native Blood discovery & manifest-sync CLI (`ivkit.indexer`) for Railway Cron. |
| [apps/web/](apps/web/) | Zero-JS-budgeted VesselJS portal (`@ivkit/web`) hosted at `https://ivkit.sh`. |
| [scripts/](scripts/) | Bun TypeScript workspace/architecture validators and POSIX shell helpers. |
| [docs/](docs/) | Pure Markdown documentation only — see [docs/README.md](docs/README.md). |

## Conventions

- Declare every Blood member in [workspace.blood](workspace.blood) with the smallest required `caps` set.
- Keep `packages/core` and `packages/store` free of capabilities (`caps: []`), crypto, TLS, and FFI.
- Keep tests beside the code in `*_tests.blood` files; verify pure properties with `pkg/verify` and always call `.assert_ok()` or `.assert_proved()`.
- Use the single root `bun.lock` (`package.json` workspaces) — never commit `package-lock.json` or Python scripts.
- Use the repository root as the Docker build context for both `Dockerfile` and `Dockerfile.blood`.

## Before Opening a Pull Request

```sh
bun scripts/check-workspace.ts
bun test ./scripts/ ./apps/web/scripts/
blood --frozen check && blood --frozen lint && blood --frozen lint --dead
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --engine vm --seeds 0:100
BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --release --guard=underflow --skip-tag vm_only
bun --filter @ivkit/web check && bun --filter @ivkit/web build
```

See [SECURITY.md](SECURITY.md) for private security disclosures. Contributions are dual-licensed under [MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE).
