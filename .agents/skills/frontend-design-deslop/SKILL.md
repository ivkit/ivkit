---
name: frontend-design-deslop
description: Remove AI slop from an existing UI or UX. Use when a page feels templated, cluttered or inconsistent, has repetitive cards, filler copy, decorative labels, duplicate actions or unclear hierarchy.
license: MIT
metadata:
  author: samber
  upstream-version: "1.2.2"
---

# Remove generic interface patterns

Start with a rendered screen. Name the task, the fact the reader needs, and the next useful action. Keep the identity, working interactions, domain language and evidence that make the product recognisable. Use the existing brief and design system.

1. **Look at the whole page first.** At thumbnail size, locate the dominant subject. If every section shouts equally, reduce competition. Compare neighbouring routes before changing typography or spacing.
2. **Test each element by subtraction.** For each eyebrow, badge, rule, numbered marker, icon, nested panel or repeated CTA, identify the information it adds. Remove redundant ones. Let real status, sequence, warnings and provenance stay visible. A separate surface should communicate a boundary or a state.
3. **Group by task.** Put a label beside its value, a recovery action beside its error and a caption beside its diagram. Prefer a table for comparisons and a list for navigation. Use the existing type roles, gutters and control styles. Check [layout](references/layout.md) or [typography](references/typography.md) when the relationships still look unclear.
4. **Walk through the interaction.** Check what happens before input, while waiting, after success, on interruption and when returning. Give the same action the same name. Distinguish a link, a command and a passive label. Replace generic promises with the actual outcome. See [components](references/components.md), [motion](references/motion.md) or [accessibility](references/accessibility.md) as needed.
5. **Check the result in context.** Use the [visual checklist](references/slop-checklist.md) as prompts. Treat numbers, typefaces, motifs and library choices there as examples subject to the project brief. A live graph, red pulse or fitted counter earns its place when it conveys real information. Compare the same viewport and state before and after. Test the main action and check for regressions on adjacent routes.

For an audit, give evidence and recommended fixes in order of impact. When asked to implement, make the smallest coherent changes that solve the observed problems. Leave unrelated layouts and workflows intact.
