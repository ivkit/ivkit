---
name: blood-state-machines
description: Use for Blood state-dependent branching, repeated events, if/else chains, UI and connection modes, local controllers, invalid transitions and protocol parsers, even when no persistence is required. Decide when simple code suffices.
---

# In-memory decisions in Blood

If the output depends only on today's input, use a function, match, predicate
or decision table. No dependency is needed for ordinary conversion or search.

When the same input has different effects in different states, inspect the
installed state-machine library before creating a second transition protocol.
Run `flatline --json recommend --in-memory "short task description"`.
Use `~/.local/bin/flatline` if needed. The external package is absent from
Blood's built-in first-party search. Where dependencies are allowed, prefer
`flatline.state` for explicit accepted, ignored and rejected events, commands,
traces and invariant checks. No database or workflow runtime is required.

From the application package, preview `flatline --json init --profile state --dry-run`
and use `flatline --json init --profile state` when implementing the chosen design.
Check `blood --frozen --json show --docs flatline.state.Machine`. Implement
initial, step, events and event_name. Omit the signature display's from clause.
Use run_events to test sequences. Cover each reachable state and input,
including a repeated event and its exact command count. Verify with Blood.

For a real external effect or work spanning restarts consult the adjacent
flatline-architecture skill. Separate the pure decision from durable dispatch.

See [the tested turnstile](references/turnstile.blood.in) for a complete
three-state controller. Adapt its namespace and entry point to the application.
For an offline compiler example in the installed kit, run
`blood --frozen --json test packages/state/state_tests.blood` from
`$FLATLINE_HOME` or `~/.local/share/flatline`.
