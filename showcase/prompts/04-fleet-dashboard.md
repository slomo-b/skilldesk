# 04 · Fleet operations command dashboard

## Prompt

> Design system token architecture and component specs for a fleet operations admin dashboard: primitive, semantic and component tokens, CSS variables, spacing and typography scales, KPI cards, charts, data table and dark theme.

## SkillDesk route

- Decision: **routed** at **89.7%** confidence
- Skill: **Design System** (`design-system-2`)
- Task type / field: Design & UX / Design & UX
- Source: ui-ux-pro-max · design-system-2
- Usage contract: `usage.next = apply_skill` (schema 2026-12, feedback v2)
- Model: `v20261219203930-2bda`
- Routed at: 2026-12-21T18:56:02.442Z

Route response including full `skill.content` and usage contract: [../routes/04-fleet-dashboard.json](../routes/04-fleet-dashboard.json).

## What the skill changed

- **Three-layer token architecture:** Explicit primitive → semantic → component tokens in CSS. Components only consume component tokens; switching data-theme swaps the semantic layer for dark/light without touching one component rule.
- **Systematic scales and component specs:** 4px spacing scale, 9-step type scale, semantic status tokens and dedicated component tokens for cards, KPIs, buttons, pills, navigation and table rows. A token-layers dialog documents the chain in the UI.
- **Dense operational layout:** Live corridor map with route legend, KPI row, capacity ring, priority alerts and a filterable/searchable vehicle watchlist replace the generic card template with placeholder gradient bars.
- **Working interactions:** Status filters and search combine, live clock updates, theme toggle flips semantic tokens, token dialog opens with focus trapping via native dialog, reduced-motion respected.
- **Craft floor verified:** Zero axe WCAG A/AA findings vs 29 contrast failures in the baseline; responsive rail-to-top-nav at small widths.

## Builds and captures

- Without SkillDesk: [../sites/04-fleet-dashboard/without/index.html](../sites/04-fleet-dashboard/without/index.html)
- With SkillDesk: [../sites/04-fleet-dashboard/with/index.html](../sites/04-fleet-dashboard/with/index.html)
- Comparison sheet: [../screenshots/comparisons/04-fleet-dashboard.png](../screenshots/comparisons/04-fleet-dashboard.png)
- Full desktop captures: [../screenshots/desktop/04-fleet-dashboard-without.png](../screenshots/desktop/04-fleet-dashboard-without.png), [../screenshots/desktop/04-fleet-dashboard-with.png](../screenshots/desktop/04-fleet-dashboard-with.png)
- Mobile captures: [../screenshots/mobile/04-fleet-dashboard-without.png](../screenshots/mobile/04-fleet-dashboard-without.png), [../screenshots/mobile/04-fleet-dashboard-with.png](../screenshots/mobile/04-fleet-dashboard-with.png)
- axe-core: without 1 violation type (29 nodes), with 0 violations.
- Feedback: solved, helpfulness 5/5, quality 0.640, corrected=false.
