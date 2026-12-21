# 03 · Accessible municipal benefits portal

## Prompt

> Accessibility Engineering: build an accessible municipal benefits application website with multi-step form, WCAG 2.2 AA conformance, semantic HTML, keyboard navigation, focus management, screen reader error summaries and axe-core testing.

## SkillDesk route

- Decision: **routed** at **58.4%** confidence
- Skill: **Accessibility Engineering** (`accessibility-engineering`)
- Task type / field: Build & Implement / Web Development
- Source: addyosmani/agent-skills · accessibility-engineering
- Usage contract: `usage.next = apply_skill` (schema 2026-12, feedback v2)
- Model: `v20261219203930-2bda`
- Routed at: 2026-12-21T18:56:01.948Z

Route response including full `skill.content` and usage contract: [../routes/03-benefits-portal.json](../routes/03-benefits-portal.json).

## What the skill changed

- **Accessible form architecture:** Skip link, landmarks, breadcrumbs, semantic fieldset/legend groups, explicit labels for every input, hints wired with aria-describedby, 48px controls, 16px base type and a 3px visible focus ring.
- **Error summary with focus management:** Submitting empty step 1 produces a role='alert' error summary with 8 linked errors, moves focus to the summary, marks fields aria-invalid and reveals inline errors tied to the inputs.
- **Complete, testable flow:** Step 2, review summary, declaration and success panel work end to end. Progress uses aria-current plus text, not colour alone; draft-save and step changes announce through aria-live.
- **Automated audit evidence:** axe-core WCAG 2.0/2.1/2.2 A/AA: baseline 14 contrast failures vs 0 violations across 29 passing rules in the with-skill version. The error-state screenshot is included.
- **Civic visual hierarchy:** Official service bar, Newsreader/Instrument Sans pairing, help and preparation aside, plain-language content and a layout that stacks cleanly at 390px.

## Builds and captures

- Without SkillDesk: [../sites/03-benefits-portal/without/index.html](../sites/03-benefits-portal/without/index.html)
- With SkillDesk: [../sites/03-benefits-portal/with/index.html](../sites/03-benefits-portal/with/index.html)
- Comparison sheet: [../screenshots/comparisons/03-benefits-portal.png](../screenshots/comparisons/03-benefits-portal.png)
- Full desktop captures: [../screenshots/desktop/03-benefits-portal-without.png](../screenshots/desktop/03-benefits-portal-without.png), [../screenshots/desktop/03-benefits-portal-with.png](../screenshots/desktop/03-benefits-portal-with.png)
- Mobile captures: [../screenshots/mobile/03-benefits-portal-without.png](../screenshots/mobile/03-benefits-portal-without.png), [../screenshots/mobile/03-benefits-portal-with.png](../screenshots/mobile/03-benefits-portal-with.png)
- axe-core: without 1 violation type (14 nodes), with 0 violations.
- Feedback: solved, helpfulness 5/5, quality 0.692, corrected=false.
