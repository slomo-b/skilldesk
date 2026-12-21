# 01 · Editorial architecture portfolio

## Prompt

> Frontend Design: create a distinctive intentional portfolio website for an avant-garde architecture studio with aesthetic direction, expressive typography, asymmetric editorial layout, scroll storytelling, purposeful motion and non-templated responsive UI.

## SkillDesk route

- Decision: **routed** at **58.9%** confidence
- Skill: **Frontend Design** (`frontend-design`)
- Task type / field: Design & UX / Design & UX
- Source: Anthropic · frontend-design
- Usage contract: `usage.next = apply_skill` (schema 2026-12, feedback v2)
- Model: `v20261219203930-2bda`
- Routed at: 2026-12-21T18:56:00.929Z

Route response including full `skill.content` and usage contract: [../routes/01-architecture-portfolio.json](../routes/01-architecture-portfolio.json).

## What the skill changed

- **Art direction rooted in the subject:** Replaced the warm cream + terracotta template and serif-with-one-italic-word headline with a cool mineral, basalt and pine palette, huge Fraunces display type and an architectural section drawing as the hero.
- **One bold idea instead of a uniform card grid:** The portfolio index uses asymmetric rows driven by year, project and place rather than three identical rounded cards with gradient placeholders.
- **Purposeful motion:** A single orchestrated headline reveal, a drawn-line SVG section and a hover/focus preview panel that swaps elevations for each project. Reduced-motion turns every animation off.
- **Better writing and structure:** Plain project descriptions instead of 'Building tomorrow's spaces, today.'; the studio ethos, approach and contact block each make one argument.
- **Craft floor verified:** Skip link, visible focus rings, 44px+ targets, responsive down to 390px and zero axe WCAG A/AA findings. The baseline had 7 contrast failures.

## Builds and captures

- Without SkillDesk: [../sites/01-architecture-portfolio/without/index.html](../sites/01-architecture-portfolio/without/index.html)
- With SkillDesk: [../sites/01-architecture-portfolio/with/index.html](../sites/01-architecture-portfolio/with/index.html)
- Comparison sheet: [../screenshots/comparisons/01-architecture-portfolio.png](../screenshots/comparisons/01-architecture-portfolio.png)
- Full desktop captures: [../screenshots/desktop/01-architecture-portfolio-without.png](../screenshots/desktop/01-architecture-portfolio-without.png), [../screenshots/desktop/01-architecture-portfolio-with.png](../screenshots/desktop/01-architecture-portfolio-with.png)
- Mobile captures: [../screenshots/mobile/01-architecture-portfolio-without.png](../screenshots/mobile/01-architecture-portfolio-without.png), [../screenshots/mobile/01-architecture-portfolio-with.png](../screenshots/mobile/01-architecture-portfolio-with.png)
- axe-core: without 1 violation type (7 nodes), with 0 violations.
- Feedback: solved, helpfulness 5/5, quality 0.640, corrected=false.
