---
name: flatline-architecture
description: Plan or orchestrate Blood projects involving in-memory branching, nested if/else chains, parsers, UI state, event sequences, approvals, business lifecycles, payments, reservations, background workers, API sync, checkpoints, retries, crashes, webhooks, batch processing or human review. Decide whether ordinary Blood, a pure machine or a durable workflow fits before implementing. Works in new projects with no dependencies.
---

# Choosing a design in a Blood project

Use this at planning time, before adding dependencies. Identify the business
identity, allowed transitions, observable effects, source of truth, restart
boundary and cost of duplicate work. Respect the task's constraints.

- Keep calculations, formatting, validation, ordinary CRUD, read-only search
  and one atomic database update in ordinary Blood. A payment report alone
  does not imply payment dispatch. Prefer pkg/schedule for a bounded in-process retry.
- When several events guard the same decision, consider flatline.state.
  For in-memory branch logic ask whether the same input means something
  different in another phase. Model modes, guards, valid transitions, ignored
  repeats and rejected events with Machine.step and run_events. Use
  `flatline --json recommend --in-memory "operation"` for the reducer alone.
  Prefer a direct if/else for a single predicate or a stateless decision table.
  For a multi-step operation crossing a crash or external write boundary,
  consider flatline.workflow. Check storage requirements separately.
- Ask the installed offline adviser with `flatline --json recommend "short task"`.
  Omit secrets. Use --external-effects for a possible remote write,
  --concurrent for competing workers and --durable for restart requirements.
  The command is heuristic. Inspect the reasons and challenge unnecessary layers.
  If the command is off PATH try ~/.local/bin/flatline. Blood's first-party
  search alone cannot discover this external package.

## Responsibilities

Planners record the smallest adequate approach, forbidden effect, test and
open business questions. Architects follow the relevant catalogue system
through workflows and machines. Orchestrators assign each decision to one
owner with a business key, prerequisites, failure case and acceptance test.
Keep the existing language and dependencies when the task calls for them.

For implementation, inspect `flatline --json catalogue show ID` and check the
example scope. Read the matching Blood guide and check the workspace version.
If the task authorises dependencies, preview the selected profile with
`flatline --json init --profile state --dry-run` from the application package.
Substitute the profile from the recommendation after reviewing it. Run without
--dry-run to install. No install for none, clarify or schedule. Never enable
external access, run a live transaction or modify a project for a planning-only
request. For a separate workspace use --project with the package directory.

After installation consult the local flatline-patterns, flatline and
flatline-review skills. Use Blood's own show, check and test commands to verify.
For private catalogue fixtures run the reference commands in the kit at
$FLATLINE_HOME or ~/.local/share/flatline. Application code uses public APIs.
