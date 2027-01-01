---
name: flatline-review
description: Review and test Blood business workflows for invalid transitions, duplicate effects, lease loss, failed compensation, crash recovery and unnecessary orchestration.
---

# Review a change

1. For local branch logic check whether an enum and pure transition replace nested flags. Keep the state package free of host capabilities. Verify the simplest sufficient design. Challenge every added service, capability,
   retry owner and transaction boundary. Trace the business key to the external receipt.
2. Read the actual contract with `blood --frozen --json show --docs SYMBOL`.
   Inspect callers and `blood --frozen --json test --list SYMBOL`. Include store
   and adapter tests outside the static call graph. Use a file plus -k for a fragment.
3. Test both the state and emitted commands. Duplicate, reorder and corrupt an event.
   Preserve the original key across recovery. Simulate a cut before dispatch,
   after the effect and before the receipt is recorded. Require stale workers to lose.
4. An uncertain write must stay in UnknownOutcome until explicit reconciliation.
   Check the key, immutable payload, attempt and authority under serialised ownership.
   A missing receipt cannot authorise a retry. Never run real provider calls for review.
5. Require a failing regression before a repair and rerun it. Record uncached
   counts, refusals, skipped surfaces and the limits of simulation. A sampled
   run cannot establish exhaustive coverage. Report failures with file and line.
