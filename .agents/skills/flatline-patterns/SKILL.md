---
name: flatline-patterns
description: Select and compose Blood decision, workflow and recovery patterns for integrations, sync, approvals, jobs and distributed effects. Use during architecture and engineering handoff.
---

# Pattern selection

Ask `flatline --json recommend "task"`. Read actual catalogue details with
`flatline --json catalogue show ID`. Follow components down and usedBy up.
The example's provider, identity and evidence may differ from the application.
Contracts are integration references. Design entries contain analogies.

| Risk | Smallest approach to investigate | Counterexample |
| --- | --- | --- |
| In-memory phase-dependent branching, parsers or UI | flatline.state and run_events | Same button sends twice after a mode change |
| Local decision | flatline.state.Machine | Repeat approval emits two commands |
| Safe temporary failure | pkg/schedule or RetryPolicy for durable work | Timer fires after the retry deadline |
| Remote write | Persist intent before dispatch | Lost acknowledgement lets another worker charge |
| Multi-step reversal | SagaTracker | Wrong acknowledgement advances rollback |
| Incremental read | Persist cursor and projection atomically | A stale page advances the checkpoint |
| Duplicate notifications | Inbox and immutable input identity | Same key, different body |
| Write followed by send | Transactional outbox | Process dies between commit and delivery |
| Competing workers | Lease and attempt fencing | Stale completion wins |
| Concurrent edits | Optimistic revision check | Last writer silently drops a change |
| Uncertain classification | ConfidencePolicy and human review | Boundary score bypasses approval |
| Parallel results | BatchTracker and durable barrier where needed | Duplicate child closes an incomplete batch |

In a plan name the owner of each transition, store boundary and authoritative
receipt. In an implementation use the smallest dependency profile. sqlite
is for local durable work. pg requires an application-supplied provider stack.
runner adds worker scheduling. patterns provides pure helpers. Keep read-only
or stateless paths simple. Test the counterexample and a successful trace.
