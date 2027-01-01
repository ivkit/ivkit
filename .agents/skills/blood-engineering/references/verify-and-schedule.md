# Blood `0.0.28` `pkg/verify` and `pkg/schedule` Reference

All signatures verified directly against `.agents/skills/blood/pkg.sig` (`v0.0.28`).

## 1. `pkg/verify` (`source: .Blood`, `caps: []`)

### Choosing the Right Tool (Strongest First)

| Goal | Tool | What a Pass Proves |
|---|---|---|
| Illegal single state | Closed `enum` / refined type | Proved at compile time |
| Finite protocol / state machine safety | `verify.spec` -> `explore` / `try_explore` | Proved for the **model** at explored bounds (`Proof.Proved`) |
| Real implementation matches model | `Spec.conform` / `Spec.refine` / `Spec.refine_out` | Real `Sut<S, A>` agrees on every reachable transition + illegal step |
| "Good thing eventually happens" | `verify.Temporal` + `Spec.liveness` / `liveness_of` | Proved under stated `Weak` / `Strong` fairness (exact space only) |
| Concurrent multi-thread history | `Spec.linearizable(calls, opts)` | **This** recorded `Call` history is linearizable |
| Fast impl vs simple oracle | `verify.compare` | No diverging input found in N trials |
| Round-trip / algebraic law | `verify.property` / `verify.check` | No counterexample found in N trials (`.Sampled`, not `.Proved`) |
| Seeded concurrent/fault simulation | `verify.simulate` / `verify.simulate_with` + `std.sim` | Reproducible multi-trial VM simulation (`0.0.28` #12483 seeds VM fiber scheduler per trial) |
| Prove your checks actually catch bugs | `verify.breaks` + `assert_caught()` / `assert_all_break` | Planted mutant fails with the **exact** expected `FailureKind` / `op` |

### Exact `0.0.28` Signatures That Commonly Trip Agents

```blood
// 1. Model & Named traits
trait verify.Model<S, A> {
    fn init(m: Self, mut out: Vec<S>);
    fn actions(m: Self, s: S, mut out: Vec<A>);
    fn step(m: Self, s: S, a: A) -> Option<S> from {};
    fn check(_m: Self, _s: S, mut _broken: Vec<verify.FailureId>);
}
trait verify.Named<A> { fn action_name(m: Self, a: A) -> str; }

// Note (0.0.26 unconstrained-impl & std.Storable rule):
// Wrapper structs implementing `verify.Model<S, E>` and `verify.Named<E>` must carry `S`
// in `Self` (e.g., `flatline.state.MachineModel<M, S, Cmd>`, NOT `MachineModel<M, Cmd>`)
// and bound `S: std.Clone + std.Storable` whenever `init` pushes owned `S` into `Vec<S>`.

// 2. Binding, exploring, spaces, proofs, witnesses, and failures
// Note: `@derive(Copy)` automatically satisfies `std.Clone` in Blood 0.0.28.
struct verify.Spec<M, S, A, C> { model: M, .. }
struct verify.Explored<S, A, C> { space: verify.Space<S, A, C>, verdict: verify.Proof<A> }
fn verify.Space.states_len<S, A, C>(g: verify.Space<S, A, C>) -> u64
fn verify.Space.generated_edges<S, A, C>(g: verify.Space<S, A, C>) -> u64
fn verify.Space.is_exhausted<S, A, C>(g: verify.Space<S, A, C>) -> bool
fn verify.Proof.assert_proved<A>(proof: verify.Proof<A>) needs { std.test.Asserts }
fn verify.Proof.assert_ok<A>(proof: verify.Proof<A>) needs { std.test.Asserts }

// WitnessOrigin (0.0.27: `campaign_seed` is `Option<u64>`: `.Some` on fresh runs, `.None` on strict `bt1_` replays)
enum verify.WitnessOrigin {
    Trial {
        attempt: u64, trial_seed: u64, campaign_seed: Option<u64>,
        rejected_before: u64, draws: Vec<u64>, token: Option<str>, steps: Option<u64> = .None,
    },
    CampaignEnd { seed: u64, attempted: u64 },
}

// FailureId & key FailureKind variants (construct inside Model.check via FailureId.invariant)
struct verify.FailureId { op: str, kind: verify.FailureKind, .. }
fn verify.FailureId.invariant(op: str, move kind: verify.FailureKind) -> verify.FailureId
enum verify.FailureKind {
    DiffDiverge, ConformRefused, ConformAccepted, ConformDrift, ConformOutput,
    ConformReset, ConformRestore, HistoryMalformed, Linearizability,
    InitNone, StepNone, Deadlock, Liveness, DuplicateLawBit,
    SymmetryNonIdempotent, SymmetryUnsound, Custom(str), /* + Reach* */
}

fn verify.spec<M, S, A>(move m: M) -> verify.Spec<M, S, A, verify.Exact<M, S>>
struct verify.ExploreOptions {
    name: str = "",
    max_states: Option<u64> = Option.None,
    max_depth: Option<u64> = Option.None,
    deadlock: bool = false,
}
// explore() asserts Proof.Proved and returns Space; try_explore() returns Explored { space, verdict }
fn verify.Spec.explore<M: Model<S, A>, S: std.Clone + std.Eq + std.Hash, A: std.Clone, C: SymmetryMode<M, S>>(
    s: Spec<M, S, A, C>, options: ExploreOptions,
) -> verify.Space<S, A, C> needs { std.test.Asserts }
fn verify.Spec.try_explore<M: Model<S, A>, S: std.Clone + std.Eq + std.Hash, A: std.Clone, C: SymmetryMode<M, S>>(
    s: Spec<M, S, A, C>, options: ExploreOptions,
) -> verify.Explored<S, A, C>

// Campaign / random walk / simulation (VM fiber scheduler is seeded per `simulate` trial in 0.0.28 #12483)
struct verify.CampaignOptions { seed: u64 = 1u64, trials: u64 = 128u64, max_steps: u64 = 64u64, shrink_replays: u64 = 256u64, name: str = "" }
struct verify.WalkOptions { max_steps: u64 = 64u64, deadlock: bool = false, name: str = "" }
fn verify.Spec.try_campaign<M: Model<S, A> + Named<A>, S: std.Clone, A: std.Clone>(
    move s: Spec<M, S, A, Exact<M, S>>, options: CampaignOptions,
) -> verify.Proof<verify.StepFrame>
fn verify.Spec.walk<M: Model<S, A> + Named<A>, S: std.Clone, A: std.Clone>(
    s: Spec<M, S, A, Exact<M, S>>, options: WalkOptions,
) needs { std.Gen, std.test.Asserts }
fn verify.simulate(
    name: str, options: CampaignOptions, body: (mut std.Tape, mut ReachTracker) -> Check from {},
) -> verify.Proof<verify.StepFrame>
fn verify.simulate_with(
    name: str, options: CampaignOptions, mut reach: ReachTracker, body: (mut std.Tape, mut ReachTracker) -> Check from {},
) -> verify.Proof<verify.StepFrame>

// 3. Mermaid Statechart rendering (QUALIFIED call taking sp.model + Explored, NOT Space!)
// @derive(verify.Statechart) with @verify.Statechart(label, initial, terminal, phase, to, via)
fn verify.Spec.render_statechart<M: Model<S, A> + Named<A>, S: Clone + Eq + Hash + Statechart, A: Clone, C>(
    m: M, suite: str, found: verify.Explored<S, A, C>,
) -> str
fn verify.render_enum_statechart<S: verify.Statechart>(title: str) -> str

// 4. Mutation gates (`op` checks exact equality against `FailureId.op` — invariant name, `Named.action_name`, or built-in op label; `kind` checks `FailureId.kind`)
struct verify.BreakOptions { op: Option<str> = .None, kind: Option<verify.FailureKind> = .None }
fn verify.breaks<A>(mutant: str, proof: verify.Proof<A>, options: verify.BreakOptions) -> verify.BreakVerdict
fn verify.BreakVerdict.assert_caught(v: verify.BreakVerdict) needs { std.test.Asserts }
fn verify.assert_all_break(checks: Vec<verify.BreakVerdict>) needs { std.test.Asserts }

// 5. Temporal liveness (requires Exact space; Folded returns Unknown(.FoldedLiveness))
enum verify.Property<P> {
    Eventually { pred: P },
    AlwaysEventually { pred: P },
    EventuallyAlways { pred: P },
    LeadsTo { trigger: P, response: P },
}
enum verify.Fairness<K> { Weak { law: K }, Strong { law: K } }
trait verify.Temporal<S, A, P, K> {
    fn holds(m: Self, p: P, s: S) -> bool;
    fn law(_m: Self, _a: A) -> Option<K> from {};
    fn law_bit(_m: Self, _law: K) -> u8;
    fn properties(_m: Self, mut _props: Vec<Property<P>>, mut _fair: Vec<Fairness<K>>);
}
fn verify.Spec.liveness(...)(s, g: Space<S, A, Exact<M, S>>, options: LivenessOptions) needs { std.test.Asserts }
fn verify.Spec.liveness_of(...)(s, g: Space<S, A, Exact<M, S>>, props, fair, options: LivenessOptions) needs { std.test.Asserts }

// 6. Conformance & refinement against real implementation
// Note (0.0.26): `Spec.{try_refine, refine, try_refine_out, refine_out}` require `std.Storable`
// on `A`, `I`, and `Snap`: `A: std.Clone + std.Eq + std.Storable`, `I: std.Clone + std.Eq + std.Storable`,
// `Snap: std.Clone + std.Eq + std.Storable`.
trait verify.Sut<S, A> {
    fn reset(mut sut: Self);
    fn apply(mut sut: Self, a: A) fails { verify.Refused };
    fn observe(sut: Self) -> S from {};
}
fn verify.Spec.conform(...)(s, g: Space<S, A, Exact<M, S>>, mut sut: T, options: ConformOptions) needs { std.test.Asserts }
fn verify.Spec.refine<
    M: Model<S, A> + Named<A>, T: Sut<I, A> + Snapshot<Snap>,
    S: std.Clone + std.Eq + std.Hash,
    A: std.Clone + std.Eq + std.Storable,
    I: std.Clone + std.Eq + std.Storable,
    Snap: std.Clone + std.Eq + std.Storable,
>(s: Spec<M, S, A, Exact<M, S>>, g: Space<S, A, Exact<M, S>>, mut sut: T, options: RefineOptions, project: I -> S from {}) needs { std.test.Asserts }

// 7. Property & differential tests (body is `(mut std.Tape) -> bool` with NO `fails` row)
struct verify.TrialOptions {
    seed: u64 = 0u64, trials: u64 = 100u64, shrink_replays: u64 = 256u64,
    replay: str = "", regress: Vec<str> = [], name: str = "",
}
fn verify.property(options: verify.TrialOptions, body: (mut std.Tape) -> bool) needs { std.test.Asserts }
fn verify.compare<I: std.Show, O: std.Eq + std.Show>(
    options: verify.TrialOptions, gen: (mut std.Tape) -> I from {}, fast: I -> O from {}, full: I -> O from {},
) needs { std.test.Asserts }
```

### Canonical `0.0.28` Verification Recipes

```blood
// Exhaustive exploration + Mermaid statechart (using Flatline's `flatline.state.verify_spec`)
test "explores pipeline and renders statechart" {
    let sp = flatline.state.verify_spec<DocMachine, DocState, DocEvent, DocCmd>(DocMachine {})
    let found = sp.try_explore(.{ name: "doc_pipeline", deadlock: false })
    found.verdict.assert_proved()
    assert found.space.is_exhausted()
    assert found.space.states_len() == 6
    assert found.space.generated_edges() > 0

    let diagram = verify.Spec.render_statechart(sp.model, "doc_pipeline", found)
    assert diagram.starts_with("stateDiagram-v2\n")
    assert !diagram.contains("NOT A PROOF")
}

// Fail-first mutation gate (pin `kind` so unrelated failures cannot pass as Caught)
test "mutation gate catches invariant violation" {
    let proof = verify.spec<BadMachine, DocState, DocEvent>(BadMachine {})
        .try_explore(.{ name: "mutant" }).verdict
    verify.breaks("bypass_cap", proof, .{
        kind: .Some(verify.FailureKind.Custom("attempt_bound")),
    }).assert_caught()
}

// Detecting `step == .None` offered by `actions()` — use `Spec.try_campaign(move sp, ...)` (ModelJudge), NOT `try_explore`!
test "mutation gate catches illegal action offered by actions()" {
    let sp = verify.spec<BadActionsMachine, DocState, DocEvent>(BadActionsMachine {})
    let proof = verify.Spec.try_campaign(move sp, .{ name: "bad_actions", seed: 1, trials: 32, max_steps: 16 })
    verify.breaks("offers_rejected_action", proof, .{
        kind: .Some(verify.FailureKind.StepNone),
    }).assert_caught()
}

// Property round-trip (catch fallible decode inside the bool closure)
test "json round-trip" {
    verify.property(.{ name: "rt", seed: 42, trials: 200 }) { mut t =>
        let s = draw_state(mut t)
        t.show<DocState>("state", s)
        try {
            std.json.decode<DocState>(std.json.encode<DocState>(s))? == s
        } catch {
            std.json.Bad { .. } => false,
        }
    }
}
```

### All 8 `pkg/verify` Silent-Pass Traps

1. **Pure `try_*` / `check` / `simulate` / `breaks` never assert:** Dropping their return value passes silently even on `.Violated` or `.Survived`, and `assertless_test` lint ignores it because `verify.*` is an allowed prefix.
2. **`Spec.explore` drops `step == .None` + defaults `deadlock: false`:** Use `try_campaign` / `walk` to fail with `FailureKind.StepNone`; always assert `states_len()` and `generated_edges()`.
3. **Unpinned `verify.breaks(..., .{})`:** Any violation (`InitNone`, `Deadlock`, wrong invariant) counts as `Caught`. Always pin `kind: .Some(...)` (and `op` when relevant).
4. **Leftover `replay: tok` in `TrialOptions`:** Ignores `trials` and `regress` completely and runs only that single token (`Sampled { accepted: 1 }`).
5. **`seed: 0` is deterministic:** Hashes `name` with FNV-1a; same inputs every run unless seeded externally. In-process `pkg/verify` `bt1_` tokens are replayed via `TrialOptions { replay: tok }`, NOT `blood test --replay` (which only replays `(seed: u64)` / `(seed: u64, mut t: std.Tape)` test roots). Note `WitnessOrigin.Trial.campaign_seed` is `.None` on strict `bt1_` replays (`0.0.27`).
6. **99% rejected trials still pass `verify.property`:** `AllRejected` fires only when **0** trials are accepted. Build valid inputs instead of heavy `t.assume(...)` filtering.
7. **Unregistered `ReachTracker` sites in dead branches:** Pre-register expected sites with `rt.expect(.Always | .Sometimes | .Reachable, name)` before `simulate_with` or dead branches pass `check_all()` vacuously.
8. **`Spec.refine` ignores step outputs; `render_statechart` never asserts:** Use `Spec.refine_out` to check outputs; assert `found.verdict.assert_proved()` before rendering Mermaid charts.

---

## 2. `pkg/schedule` (`source: .Blood`, `caps: [.Clock]`)

Only `run.blood` (`retry*` / `repeat*`) needs `std.sys.Clock`. `Schedule`, `Driver`, and `RetryBudget` are pure and deterministic.

### Exact `0.0.28` Signatures

```blood
// Duration helpers (nanoseconds)
fn schedule.ms(n: u64) -> u64
fn schedule.secs(n: u64) -> u64
fn schedule.mins(n: u64) -> u64
fn schedule.hours(n: u64) -> u64

// Schedule builders & combinators (immutable fluent builders)
enum schedule.Jitter { Full, Equal, Decorrelated, Range { min_bps: u16, max_bps: u16 } }
enum schedule.Step { Continue { delay_ns: u64, next_at_ns: u64, step: u64 }, Done }
struct schedule.Error { kind: schedule.ErrorKind, nodes: u16 = 0, slots: u16 = 0 }

fn schedule.exponential(base_ns: u64) -> schedule.Schedule
fn schedule.Schedule.capped(s: Schedule, max_ns: u64) -> Schedule fails { Error }
fn schedule.Schedule.with_recurs(s: Schedule, n: u64) -> Schedule fails { Error }
fn schedule.Schedule.jittered(s: Schedule, kind: Jitter) -> Schedule fails { Error }
fn schedule.Schedule.min_delay(s: Schedule, min_ns: u64) -> Schedule fails { Error }
fn schedule.Schedule.max_elapsed(s: Schedule, limit_ns: u64) -> Schedule fails { Error }

// Deterministic pure stepping (no Clock needed!)
fn schedule.Driver.new_at(move s: Schedule, now_ns: u64) -> schedule.Driver
fn schedule.Driver.step(mut d: Driver, now_ns: u64, entropy: u64, delay_hint_ns: Option<u64>) -> schedule.Step
fn schedule.Driver.steps(d: Driver) -> u64
fn schedule.dry_run(s: Schedule, start_ns: u64, max_steps: u64, seed: u64) -> Vec<Step>

// Retry-storm protection (contains linear atomic/shared state -> MUST close by move!)
// `new(cap, reward)` starts full (`available == cap`); `with_initial` sets explicit starting tokens.
// `record_success()` deposits `reward` capped at `capacity`.
fn schedule.RetryBudget.new(capacity: u64, reward: u64) -> schedule.RetryBudget
fn schedule.RetryBudget.with_initial(capacity: u64, initial: u64, reward: u64) -> schedule.RetryBudget
fn schedule.RetryBudget.try_spend(b: RetryBudget, cost: u64) -> bool
fn schedule.RetryBudget.record_success(b: RetryBudget) -> u64
fn schedule.RetryBudget.available(b: RetryBudget) -> u64
fn schedule.RetryBudget.close(move b: RetryBudget)
```

### Canonical `RetryPolicy` + `RetryBudget` Pattern

```blood
// Build a deterministic schedule (Range { min_bps: 10000, max_bps: 10000 } = exact, no jitter)
let sched = schedule.exponential(schedule.ms(100))
    .capped(schedule.ms(250))?
    .with_recurs(3)?
    .jittered(.Range { min_bps: 10000, max_bps: 10000 })?

// Step deterministically without persisting Driver internals:
let drv = schedule.Driver.new_at(sched.clone(), now_ns)
let step = drv.step(now_ns, entropy, delay_hint_ns) // dot-call auto-supplies `mut drv`

// Always clean up RetryBudget via qualified `move` call (NOT `defer budget.close()`!):
let budget = schedule.RetryBudget.with_initial(2, 1, 1)
defer schedule.RetryBudget.close(move budget)
// Only call `budget.try_spend(cost)` when `Driver.step` returned `Step.Continue`!
```

### Saturating `u64` Timestamps
Blood `+` traps on `integer_overflow` even in `--release`. Always compute lease deadlines and `next_at_ns` using `std.u64.saturating_add(now_ns, delay_ns)` (and `std.u64.saturating_sub` for deltas).
