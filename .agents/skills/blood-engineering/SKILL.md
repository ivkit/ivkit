---
name: blood-engineering
description: Use alongside the repository Blood skill to implement, test, verify, profile or review IVPkg Blood 0.0.28 code. Covers manifest parsing, stores, HTTP services, indexers, pkg/verify, pkg/schedule, linear types, service layers, crypto/TLS wiring and VM versus native execution.
---

# Blood 0.0.28 Engineering Playbook

Read the [repository Blood skill](../blood/SKILL.md) alongside this playbook. Use [IVPkg's project instructions](../../../AGENTS.md) and [packages guide](../../../packages/AGENTS.md) for package boundaries, capability rules, and frozen build and test commands.

**Authority rule:** Never guess Blood APIs from memory or other versions. When this guide and the installed `0.0.28` compiler disagree, the compiler, `.agents/skills/blood/{std,pkg}.sig`, `blood map --sig`, `blood show --docs`, and `blood guide <topic>` win.

## High-Impact `0.0.28` Traps (Read Before Coding or Reviewing)

| Trap | What Goes Wrong | Exact `0.0.28` Fix |
|---|---|---|
| **Silent `{ CONST }` pattern binding (`0.0.26` #7118)** | `{ CONST }` in struct/variant patterns (`match`, `is`, `let`, `catch`, `quote`) **always** binds a local variable named `CONST` instead of comparing a `const` or unit variant | Write `{ CONST: CONST }` explicitly whenever matching a `const` or unit variant inside a braced pattern |
| **Explicit `crypto.Crypto` & `tls.Tls` wiring (`0.0.27`/`0.0.28`)** | `pg`/`sql.pg`/`http`/`jwt`/`grpc`/`redis` require `crypto.Crypto` and/or `tls.Tls` when using TLS; wrapping per-call helpers in `provide { tls.* }` fails TLS handles at runtime | Keep core/store libraries FFI-free; thread `needs { crypto.Crypto, tls.Tls }` when needed; wire `crypto.awslc.{Sys, Live}` + `tls.awslc.{Sys, Live}` once at root `main()` for TLS binaries; plaintext tests provide fail-closed `tls.Disabled` |
| **Root `Grant.source` & `bsqlite` `.Random` (`0.0.27`)** | `Grant` without `source:` exits `rc=2`; `bsqlite`/`sql.sqlite` fail manifest checks without `.Random` | Add `source: .Blood` (or `.Git { url, path? }`) to every root `Grant`; grant `.Random` on `bsqlite`/`sql.sqlite` deps |
| **Owned `@interior_mut` & mutated literal locals (`0.0.27`)** | Mutating a borrowed string local fails ownership | Clone borrowed `str` before reassigning owned/interpolated strings (`let cur = s.clone()`) |
| **Dot-calls never supply `move`** | `t.join()`, `store.close()` fail `convention_mismatch` on `move` params | Call qualified with explicit `move` for local bindings (`std.tasks.Task.join(move t)`, `std.sync.Shared.release_mutex(move h)`) |
| **`.show()` returns `()`, not `str`** | `e.show()` fails | Use `std.text.show(e)` or string interpolation `"$e"` (`"${e.field}"`) |
| **`*_test.blood` is NOT auto-excluded** | Singular `*_test.blood` compiles into builds | Put tests in `*_tests.blood` (`*_spec.blood` / `tests.blood`) and keep production `pub fn` APIs in non-test files |
| **`priv fn Type.method` is file-scoped** | Sibling `*_tests.blood` fails to call `priv fn Type.helper` | Use a free `priv fn helper(...)` in the same package + exact `namespace` |
| **`str.clear()` taints `Pure` tests** | Demotes reachable tests to uncacheable `HostEffectful` | Reassign `s = ""` or reuse `std.bytes.Bytes` (`b.clear()` is pure) |
| **Unseeded `Map` / `Set` / `OrderedMap`** | HashDoS-vulnerable on untrusted keys | Use `std.SecureMap<K, V>` (`needs { std.sys.Random }` at construction) or `std.BTreeMap<K, V>` (`caps: []`, deterministic order) |
| **Unchecked numeric `to_*()` & string slices** | `(-1i64).to_u64()` wraps; `s[a..b]` traps on short/UTF-8 boundaries | Guard bounds explicitly; use `s.floor_char_boundary(...)` and `.byte(i)` / `std.bytes` when scanning ASCII syntax |
| **Cached verdicts hide unchanged runs** | `blood test` replays `cached=N` on pure tests | Pass `BLOOD_NO_VERDICT_CACHE=1`; exit code `2` means zero tests matched |
| **`banned_knob_name` & `unwired_export`** | `Ctx`/`Ctrl`/`Err`/`Opts`/`Cfg` suffixes fail lint; exported test-only helpers fail `unwired_export` | Use full words (`Context`, `Error`, `Options`, `Config`) and mark test-only helpers `priv` |

## Stateful `shareable service` + `layer` Pattern

- Mark services callable from concurrent handlers/tasks as `pub shareable service Store`.
- Never capture a `mut` borrow in a `layer` (`layer_captures_borrow`). Take `move handle: std.sync.Shared<std.sync.Mutex<State>>` and mutate inside `std.sync.Shared.with_mutex(handle) { mut st => ... }`.
- For `Shared<Mutex<T>>` where `T: Discard + Portable`, `provide` automatically releases untaken `move` params on exit. Outside a layer, pair creation with `defer std.sync.Shared.release_mutex(move h)`.
- Always open `provide { ... }` **outside** `scope { ... }` when using `fork { ... }`.

## Verification & PR Review Gate

1. Pure `pkg/verify` drivers return results silently — always call `.assert_proved()`, `.assert_ok()`, `.assert_caught()`, or `verify.assert_all_break(...)`.
2. Never swallow errors (`catch { _ => () }`) or trap on untrusted HTTP/manifest input.
3. Run `blood --frozen check`, `blood --frozen lint`, `blood --frozen lint --dead`, `BLOOD_NO_VERDICT_CACHE=1 blood --frozen test`, `--engine vm --seeds 0:100`, and `--release --guard=underflow --skip-tag vm_only`.

## Deep References

- **Exact `0.0.28` `pkg/verify` & `pkg/schedule` APIs:** [references/verify-and-schedule.md](references/verify-and-schedule.md)
- **Test/sim layers, `std.Tape` fuzzing, `0.0.28` lint rules, and VM-vs-native details:** [references/testing-lint-perf.md](references/testing-lint-perf.md)
