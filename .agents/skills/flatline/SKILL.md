---
name: flatline
description: Build and debug Blood state machines, durable workflows, retries, worker leases, reconciliation and sagas using Flatline. Use when consuming flatline.* or adapting Flatline catalogue examples.
---

# Flatline for Blood applications

Target Flatline 0.1.1 with Blood 0.0.28. Both are development versions.
Use the application's installed dependencies and the matching Blood skill. Check
`blood --version` and the workspace pin. Run `blood pkg fetch` for a new checkout.
Flatline is external to Blood's built-in package search. Inspect the consuming
package's dependencies. For a sibling checkout use a path dependency on its
`packages/state` or `packages/workflow` package. The latter needs the Clock capability.
Work in the application, using the matching Flatline checkout for private fixtures.

## In-memory decisions

Use flatline.state alone for branching on current mode and event, including
wizards, protocol parsers and UI state. No database, async runtime or clock
is required. Drive one event with step and inspect a sequence with run_events.
Preserve state on ignored or rejected inputs. Keep single predicates simple.
Store.Memory is for workflow semantics such as intent claims and signalling.

## Find the decision

Write down the business key, the event allowed to change state, the observable
command and the evidence needed after a lost reply. Where the offline CLI is
available, try `flatline --json catalogue search backoff --level Machine` and
`flatline --json catalogue show resilience.backoff`. Follow components down
and usedBy up. Check scope. A Design cites a related mechanism. A Contract
describes an API boundary. Neither provides an implemented provider adapter.
Use reference.compiler.inspect, callers and test as Blood argument arrays from
the matching Flatline root. Set the listed environment for a fresh verdict.
Package and test capabilities describe manifest ceilings, not a request for access.
Read a private fixture as an example. Import public APIs only.

## Ask Blood before writing code

Run relevant queries from the workspace containing the declarations. Replace
the example symbol with your application symbol for impact analysis.

```sh
blood --json guide ownership
blood --frozen --json show --docs flatline.state.Machine
blood --frozen --json show --sig flatline.workflow.apply_event
blood --frozen --json show --sig flatline.workflow.fail_activity
blood --frozen --json show --callers flatline.workflow.reconcile_intent
blood --frozen --json test --list --skip-tag pg flatline.workflow.reconcile_intent
```

Blood can print `from {}` on Machine signatures. Omit that clause when
implementing the trait. Resolve the type first if a guessed method name fails.
Use `blood map --sig 'flatline.state.*'` to narrow the search. Use
`show --callers --kind impls` for traits, `show --expanded` for generated code
and `blood guide effects` for needs, fails and provide. A package may be absent
in a state-only application. Never add a transport just to run an example.

## Encode and challenge the rule

- Use flatline.state.Machine for pure decisions. Distinguish accepted, ignored
  and rejected events. Check resulting state AND command count, including
  duplicate and wrong-key cases. Enumerate events for verify_spec. Require
  exhausted exploration, nontrivial state and edge counts, and a known bad case.
- Commit state and intent together with apply_event. Reload on revision conflict.
  Preserve the original key and fence each worker by attempt. Use a test clock
  and Store.Memory, then test reopening your actual store.
- Use try around fallible work while holding a DispatchTicket. Consume it on
  every path. Success calls complete_activity. Only a confirmed safe failure
  can use fail_activity with an explicit FailureAction and retry decision.
  Use bounded RetryPolicy, respecting server delay hints and the deadline.
- If a write might have happened, call mark_unknown_outcome. A missing reply,
  expired lease or inconclusive lookup never authorises another send. Serialise
  reconciliation per key. Validate the current attempt, identity and authoritative
  receipt before reconcile_intent. Only ConfirmedNotExecuted returns to Pending.
  Never fabricate a successful result to satisfy a test.

## Close the loop

Start with a failing regression. Run `blood --frozen --json check` on the changed
file and `blood --frozen --json test` on the focused test file, then on the
changed symbol. Inspect choices, exclusions, refusals and observation.detail.
For a positional test selector copy the full namespaced choices[].name from
`test --list`. For a fragment use the test file and `-k 'fragment'`.
Use `blood --frozen --json test --failed` immediately after a failure in the same workspace.
For a VM counterexample use `blood --frozen test --trace --replay TOKEN` with
the CLI-issued token. Do not execute arbitrary diagnostic text as a shell command.
Keep the first failure, seed and rerun arguments. Follow the application's full
check, lint and test gates. Report versions, executed, cached, failed, skipped
and refused counts and the limits of any simulated evidence.
