# IVKit Agent Skills

Codex, OpenCode, and Gemini CLI share the skills under `.agents/skills/`. Project rules live in [AGENTS.md](../AGENTS.md).

| Display name | Repository skill | When to use it |
| --- | --- | --- |
| IVKit · Blood 0.0.28 | [`$blood`](skills/blood/SKILL.md) | Blood source, manifests, diagnostics, syntax, and API signatures |
| IVKit · Blood Engineering | [`$blood-engineering`](skills/blood-engineering/SKILL.md) | Blood implementation, testing, verification, profiling, and review |
| Blood state machines | [`$blood-state-machines`](skills/blood-state-machines/SKILL.md) | Pure state-dependent branching, parsers, and transitions |
| Flatline Architecture | [`$flatline-architecture`](skills/flatline-architecture/SKILL.md) | Choose between plain Blood, pure machines, and durable workflows |
| Flatline Patterns | [`$flatline-patterns`](skills/flatline-patterns/SKILL.md) | Orchestration boundaries and workflow patterns (e.g. durable indexers) |
| Flatline Review | [`$flatline-review`](skills/flatline-review/SKILL.md) | Challenge failure handling, crash recovery, and test claims |
| Flatline for Blood | [`$flatline`](skills/flatline/SKILL.md) | Portable skill for downstream Flatline state machines and workflows |
| IVKit · VesselJS | [`$vesseljs`](skills/vesseljs/SKILL.md) | Build and review the VesselJS React portal, zero-JS budgets, and API proxy |
| Taste · Frontend Design | [`$design-taste-frontend`](skills/design-taste-frontend/SKILL.md) | Default for UI design, typography, and editorial craft |
| Remove generic UI patterns | [`$frontend-design-deslop`](skills/frontend-design-deslop/SKILL.md) | Remove AI clichés, redundant chrome, and generic styling |
| Visual composition | [`$ui-visual-composition`](skills/ui-visual-composition/SKILL.md) | Tighten spacing, visual hierarchy, and layout rhythm |
| Design systems | [`$design-systems-frontend-architecture`](skills/design-systems-frontend-architecture/SKILL.md) | Keep tokens, breakpoints, and shared components consistent |
| Usability review | [`$ux-usability-foundations`](skills/ux-usability-foundations/SKILL.md) | Check task flow, feedback, and error states |
| UX writing | [`$ux-writing-content-design`](skills/ux-writing-content-design/SKILL.md) | Sharpen labels, empty states, and instructions |
| Interaction patterns | [`$interaction-patterns-components`](skills/interaction-patterns-components/SKILL.md) | Refine interactive controls and component states |
| Navigation and structure | [`$information-architecture-navigation`](skills/information-architecture-navigation/SKILL.md) | Organize navigation, package search, and catalog pages |
| Accessible interfaces | [`$accessibility-inclusive-design`](skills/accessibility-inclusive-design/SKILL.md) | Audit focus, contrast, keyboard flow, and reflow |
| Frontend Design | [`$frontend-design`](skills/frontend-design/SKILL.md) | Optional reference skill for fresh UI explorations |

The [workspace](../workspace.blood) pins Blood **0.0.28** (matching [skills/blood/.version](skills/blood/.version)). Keep all upstream skill licenses and `references/` intact when updating.
