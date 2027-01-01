# Blood `0.0.28` Testing, Fuzzing, Linting, Clones & Profiling Reference

All signatures and flags verified against Blood `0.0.28` (`std.sig`, `pkg.sig`, `blood test -h`, `blood lint -h`).

## 1. Fake, Capability & Simulation Layers (Never Mock With Traits)

Each `provide { ... }` starts with fresh isolated state. Remember `0.0.27` `service_wiring`: open stateful or cleanup-bearing `provide { ... }` **outside** any `scope { fork { ... } }` block that uses it.

| Service | Test / Simulation / Production Layer | Steering / Wiring Notes |
|---|---|---|
| `std.sys.Clock` | `std.sys.Clock.Fixed`, `std.sys.Clock.Test` | Read via `std.sys.Clock.now() -> u64`; steer via `std.sys.Clock.Test.advance(d: std.time.Duration)`, `set_step(d)`, `reset()`, `reading() -> u64` (bundles `Clock.TestControl`) |
| `std.sys.Clock` (VM fibers) | `std.tasks.SimClock` (with `std.tasks.Tasks.Deterministic`) | Read via `std.sys.Clock.now() -> u64`; advances automatically with `std.tasks.sleep(d: std.time.Duration)?` (`std.time.{seconds,millis,nanos}`) **only under `--engine vm`** |
| `std.sys.Fs` | `std.sys.MemFs`, `Fs.Empty`, `std.r#test.TempDir` | `std.sys.write_text(p, s)?`; `TempDir.with_prefix(p)` + `defer std.r#test.TempDir.close_quiet(move td)` |
| `std.sys.Stdio` | `std.sys.Stdio.Capture`, `Stdio.Null`, `Stdio.BrokenPipe` | `Stdio.CaptureControl.{feed_text, stdout_text, stderr_text}` |
| `std.sys.Env` | `std.sys.Env.Test`, `Env.Fixed`, `Env.Empty` | `Env.TestControl.{set, unset, push_arg, clear_args}` |
| `std.sys.Random` | `std.sys.Random.Fixed` | Deterministic bytes (required by `bsqlite` / `sql.sqlite` `0.0.27` seeding helpers) |
| `std.tasks.Tasks` | `std.tasks.Tasks.Deterministic` | Cooperative fibers on `--engine vm` (seeded per `verify.simulate` trial in `0.0.28` #12483); inline synchronous on native |
| `tls.Tls` (`0.0.27`/`0.0.28`) | `tls.Disabled` (plaintext tests), `tls.awslc.{Sys, Live}` (binaries), `tls.Unaudited` (pure-Blood TLS tests) | Provide **once at root/`test` scope** (never per-call helpers). Plaintext tests (e.g. `sslmode=disable`) use fail-closed `tls.Disabled` (`tls.Error.Disabled` if TLS is attempted). |
| `crypto.Crypto` (`0.0.27`/`0.0.28`) | `crypto.awslc.{Sys, Live}` (binaries / FFI packages), `crypto.Unaudited` (FFI-free library & VM tests) | In `0.0.28`, `service_wiring` rejects `provide { crypto.awslc.Sys }` inside a non-FFI package if `crypto.awslc` is only in `test_deps`, and VM tests cannot run C FFI. FFI-free library tests use `crypto.Unaudited` + `tls.Disabled`; binary-package tests exercise `crypto.awslc.{Sys, Live}`. |
| Full deterministic simulation (`std.sim`) | `std.sim.SimHost` + `{ SimTapeStore(), SimClockStore(), SimNetStore(), SimDisk(), SimEnvStore() }` | `SimHost` bundles `{ SimClock, SimRandom, std.sys.SimFs, SimNet, SimPoll, SimSysEnv, Stdio.Null, Process.Test }`. Steer via `std.sim.Env.{seed, advance, advance_ns, disk_crash, disk_faults, disk_faults_from_tape, set_net_faults, partition, partition_both, heal, heal_all}` or `std.sim.Disk.{crash, crash_from, faults, faults_from}`. |
| Exhaustive crash-cut sweep (`std.sim`) | `std.sim.SimDisk()` + `std.sys.SimFs` + `std.sim.CutSweepTarget` | Implement `CutSweepTarget` (`setup`, `run`, `verify`) and run `std.sim.sim_fs_cut_sweep() -> std.sim.CutSweep` (inspect `passed()`, `edges()`, `checks()`, `baseline()`, `first_bad()`). Replays crashes before/after every filesystem sync edge to prove crash-safe durability. |

## 2. `std.Tape` Property Fuzzing & Shrinking

```blood
@derive(Eq, Show, std.Draw)
priv struct KeyInput { wf: str, rev: u64, idx: u64, act: str }

test "idempotency keys are injective" (seed: u64, mut t: std.Tape) {
    let a = t.draw<KeyInput>()
    let b = t.draw<KeyInput>()
    if a == b || a.wf.is_empty() || a.act.is_empty() || b.wf.is_empty() || b.act.is_empty() {
        return
    }
    let k1 = new_idempotency_key(a.wf, a.rev, a.idx, a.act)?
    let k2 = new_idempotency_key(b.wf, b.rev, b.idx, b.act)?
    assert k1 != k2
}
```

- Useful `std.Tape` draws: `t.pick(n: u64) -> u64` (`n >= 1`, range `0..n`), `t.uint_span(lo: u64, hi: u64) -> u64` (inclusive `lo..=hi`), `t.int_span(lo: i64, hi: i64) -> i64` (inclusive), `t.bool() -> bool`, `t.draw<T: std.Draw>() -> T`, `t.ascii(max: u64) -> str`, `t.utf8(max: u64) -> str`, `t.bytes(max: u64) -> Vec<u8>`, `t.vec<T>(max: u64) { mut t => ... } -> Vec<T>`, `t.assume(cond: bool)`, `t.show<T: std.Show>(name: str, val: T)` (type arg inferred when concrete).
- Run sweeps (prefetch pinned packages & native archives once with `blood pkg fetch` before `--frozen`):
  - `BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --engine vm --seeds 0:100`
  - `BLOOD_NO_VERDICT_CACHE=1 blood --frozen test --engine vm --fuzz 15s`
  - Replay shrunk counterexample: `blood --frozen test --replay bt1_...`
  - Trace VM execution: `blood --frozen test --trace --replay bt1_...` (or `--trace TEST`)
- Note: `--seeds` skips tests without a `(seed: u64)` parameter.

## 3. VM vs Native Execution Differences

| Behavior | `--engine vm` (BIR VM) | Default / `--engine native` |
|---|---|---|
| `Tasks.Deterministic` | Cooperative virtual-time fibers (`carrier_limit = 64`), seeded per `verify.simulate` trial (`0.0.28` #12483) | Inline synchronous `fork`; first `race` arm can beat shorter `sleep` |
| `std.tasks.SimClock` | Moves with `std.tasks.sleep` | Frozen at `0`; skips sleeps |
| `PoolTasks` / real `Host` I/O | Refused (`test_engine_unavailable`) | OS threads / live syscalls |
| C FFI (`extern service`, e.g. `crypto.awslc.Sys`, `tls.awslc.Sys`) | Refused (`test_engine_unavailable`); use `crypto.Unaudited` + `tls.Disabled` for VM-runnable tests | Links pinned `Ffi.archives` static libs (`v1/pkgs/native/<sha256>/`) |
| `(seed: u64, mut t: std.Tape)` | Auto-routed to VM even on plain `blood test` | Refused if `--engine native` explicitly forced |
| `@budget(max_steps)` | Counts `std` internals too | Skips `std` runtime/sync/task internals |
| `std.perf.steps()` | Counts VM steps | Always `0` |

## 4. Silent-Clone & Ownership Trap Table (Climb: Borrow -> Move -> `.to_owned()` -> `.clone()`)

| Clones / Allocates | Zero-Copy / Move Replacement |
|---|---|
| `Vec.append_cloned(mut v, more)` | `Vec.append_move(mut v, move more)` / `append_copy` |
| `Vec.slice(v, a, b)` | `v.view_of()[a..b]` / `v.slice_mut(a, b)` |
| `v.get(i)` | `v.get_view(i)` (`Option<view T>`) or `v[i]` (traps OOB) |
| `v.find(p)` / `v.filter(p)` | `v.find_index(p)` / `v.retain(p)` or `for x in v` |
| `Map.get`, `lookup`, `get_str` | `m.get_view(k)` / `m.get_view_str(k)` (`std.SecureMap` has both; `std.BTreeMap` has `get_view`) |
| `Map.keys` / `values` / `entries` | `keys_view()`, `values_view()`, `for_each`, `into_entries()` |
| `OrderedMap.get` / `key_at` / `value_at` | `get_view(k)` / `key_view_at(i)` / `value_view_at(i)` |
| `Set.items()` | `s.items_view()` or `s.for_each` |
| `std.json.Value.get(k)` / `at(i)` | `Value.get_view(k)` / `Value.at_view(i)` or `std.json.Cursor` |
| `let tail = s[a..b]` | `let tail: view str = s[a..b]` (avoids owned `>23B` alloc) |
| `b.to_str()?.clone()` | `b.to_str()?` (already owns) or `Bytes.into_str(move b)?` |
| `v.remove(0)` in loop | `std.VecDeque.pop_front`, `for x in move v`, or `v.reverse()` + `pop()` |

- **Scalar view peeling (`0.0.26` #9371):** Scalar views (`u64`, `bool`, etc.) returned by `get_view` peel automatically in patterns, `??`, `?`, and string interpolation — do not call `.to_owned()` on them.
- **Repeat-fill constructors (`0.0.27`):** `Vec.filled`, `NonEmptyVec.filled`, `Arena.filled`, `buf.filled`, and `slice.new` now require `T: std.Clone` for all lengths (including `0` and `1`). Use `Vec.from_fn` or `Vec.with_capacity` + `push` for non-`Clone` types.
- **Mutated literal/constant locals (`0.0.27`):** Mutating any field or element of an owning local initialized from a literal/const promotes the whole local to owned. Reassigning an owned/interpolated string onto a local initialized from a borrowed `str` requires `let cur = s.clone()`.
- **Owned `@interior_mut` values (`0.0.27`):** Ownership rejects implicit copies or unverified transferring reads of buffer-owning/unknown-reach owned `@interior_mut` values — explicitly `move`, borrow directly, or wrap in `std.sync.Shared`.
- Borrowed keys: `contains`, `contains_str`, `remove`, `shift_remove`, `get`, `get_view` borrow their key — never pass `key.clone()`.
- Indexed slot extraction without `move v[i]` (`move_from_index`): `std.Vec.take(mut v, i)?`, `std.Vec.replace(mut v, i, move x)?`, or `std.mem.replace(mut v[i], move x)` (supports `linear` `?Discard`).
- `for x in vec` inside `defer` triggers `aliased_loop_source` if the enclosing scope mutates `vec` — use `for i in 0u64..vec.len()` or `while (try vec.pop()).ok() is .Some(x)`.

## 5. High-Signal `blood lint` Rules & `blood-lint.json` (`0.0.27`/`0.0.28`)

Place `blood-lint.json` at the manifest root (`{"lexicon": true}` is now required explicitly in `0.0.27`+ to enable naming rules, #11570):

```json
{
  "lexicon": true,
  "allow": ["lex_stutter_error"]
}
```

- **Bug-catching warnings:** `silent_catch`, `empty_catch_swallow`, `assertless_test` (prefix cross-file assertion helpers with `assert_`/`expect_`/`check_`/`verify_`), `conditional_assert`, `sleep_in_test` (fires on blocking/clock sleeps in tests — use `Clock.Test.advance` or VM `Tasks.Deterministic`), `unwired_export`, `wildcard_enum_match`, `duplicate_match_arm`, `blocking_sleep_in_task`, `bare_interp_access`, `clone_in_loop`, `needless_clone`, `lex_stutter_error`.
- **`unwired_export` (`0.0.27` #11570):** No longer skips `pkg/`, `docs/`, `std/`, `seed/`, or `libs/` by default (library packages without an `entry`/`main` stay skipped). In binary packages, test-only helpers must be marked `priv` or moved into `*_tests.blood`.
- **`banned_knob_name` (`0.0.28` #12433):** Under `{"lexicon": true}`, now flags `Ctx`, `Ctrl`, and `Err` suffixes alongside `Opts` and `Cfg` across **`struct`, `enum`, `service`, and `trait` declarations — including non-public (`priv`) definitions**. Spell out `Context`, `Control`, `Error`, `Options`, `Config` (e.g., `TxStoreError`, never `TxStoreErr`).
- **Autofixable (4 rules via `blood lint --fix --dry-run`):** `needless_clone`, `needless_get_cloned` (flags `.get_cloned()` where `.get_view()` suffices), `dead_provide_arena`, `redundant_self_copy`.
- **Dead code:** `blood --frozen lint --dead` (exit `1` on unreachable definitions).
- **Lexicon (`"lexicon": true`):** Avoid stutter (`Store.Error` / `StoreError` not `WorkflowStoreError` inside `store`), use `as_` (borrow) / `to_` (copy) / `into_` (consume) / `from_` (construct, never `try_from_`).

## 6. Benchmarks, Profiling, Budgets, Sanitizers & Offline Archives

- **Prefetch before `--frozen` (`0.0.28` #12067):** Packages using `Ffi.archives` (such as `crypto.awslc` and `tls.awslc`) download SHA-256-verified static archives into `~/.cache/blood/v1/pkgs/native/<sha256>/`. Run `blood pkg fetch` once (including in CI jobs) before invoking `blood --frozen check|build|test|bench|profile`. Note that `--read-only-store` allows on-demand archive downloads in `0.0.28`, while `--frozen`, `--offline`, and `BLOOD_OFFLINE=1` remain strictly offline.
- **Benchmarks:** `pub fn bench_step(mut b: std.perf.Bencher) -> u64` (no `needs`/`fails`/`requires`/generics), loop `while b.step() { ... }`, return `x.black_box()`. Run `blood --frozen bench [-k SUBSTR] [--compare REF]`.
- **Allocation budgets:** Put `@budget(max_heap_allocs: 0)` on a **private test wrapper**, not directly on a hot inner leaf (cross-unit calls emit TLS deadline save/restore frames and block auto-inlining). Arena allocations (`provide { std.mem.Arena }`) are uncounted.
- **Per-thread perf counters:** `std.perf.{heap_allocs, heap_bytes, buffer_copies}()` are monotonic cumulative counters — always compare deltas across a window.
- **Sanitizers & guards:** `blood --frozen test --release --guard=underflow` (catches unsigned wraparound), `--tsan` (native `PoolTasks` data races), `--asan` (FFI/native memory). Cannot combine `--guard` with `--fuzz` or sanitizers.
- **Profiling:** `blood --frozen profile ENTRY --alloc --heap-live --no-checksum` (`--save TAG` / `--compare TAG`).
