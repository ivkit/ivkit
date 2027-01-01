# Blood Packages (`packages/`)

Pure Blood `0.0.28` libraries shared across `apps/api` and `apps/indexer`.

## Packages

| Directory | Name | Caps | Owns |
| --- | --- | --- | --- |
| `packages/core` | `ivpkg.core` | `[]` | `PackageId`, `GitSource`, `PackageEntry`, validation, `package.blood`/`workspace.blood` parser, `render_dep_snippet` |
| `packages/store` | `ivpkg.store` | `[]` | `Store` service contract (`upsert`, `get`, `list`, `list_by_repo`, `search`, `count`), deterministic `Store.Memory` over `std.BTreeMap`, seed entries |

## Invariants

- Both packages stay **`caps: []`** with zero FFI, crypto, TLS, or HTTP dependencies.
- Never trap on untrusted string slices or array indexing; scan ASCII bytes safely and return typed errors (`ManifestError`, `StoreError`).
- Every top-level item must be explicitly `pub` or `priv`; test-only helpers stay `priv` (`unwired_export`).
- Never suffix types with `Ctx`, `Ctrl`, `Err`, `Opts`, or `Cfg` (`banned_knob_name`).
- Keep tests beside the code in `*_tests.blood` and always call `.assert_ok()` / `.assert_proved()` on `pkg/verify` drivers.
