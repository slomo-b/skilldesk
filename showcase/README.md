# SkillDesk Test Catalog

Five engineered prompts for very different, demanding websites. Each prompt was routed through the production
SkillDesk API and then built twice by the same coding agent: **without SkillDesk** (prompt only) and **with
SkillDesk** (applying the routed skill's `SKILL.md` content through the returned `usage` contract).

Open [`index.html`](index.html) for the formatted catalog, or view [`catalog.json`](catalog.json) for structured data.

```bash
cd /path/to/skilldesk
python3 -m http.server 4321 --directory showcase
# open http://127.0.0.1:4321/index.html
```

## Summary

| # | Prompt theme | Routed skill | Decision | Source | axe without → with | Feedback |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | Editorial architecture studio portfolio | `frontend-design` | routed 58.9% | Anthropic | 7 nodes → 0 | solved 5/5 · quality 0.64 |
| 02 | 3D mechanical keyboard configurator | `threejs-scene-setup` | routed 49.0% | gamedev-skills | 2 nodes → 0 | solved 5/5 · quality 0.64 |
| 03 | Accessible municipal benefits portal | `accessibility-engineering` | routed 58.4% | addyosmani | 14 nodes → 0 | solved 5/5 · quality 0.69 |
| 04 | Fleet operations command dashboard | `design-system-2` | routed 89.7% | ui-ux-pro-max | 29 nodes → 0 | solved 5/5 · quality 0.64 |
| 05 | AI observability SaaS landing page | `copywriting` | routed 69.5% | coreyhaines31 | 19 nodes → 0 | solved 5/5 · quality 0.64 |

- **5/5 prompts routed** to a relevant skill across 5 sources and 5 task types/fields.
- **Automated accessibility:** 71 axe WCAG 2.0/2.1/2.2 A+AA element findings across the five baseline pages
  (color contrast only); **0 violations** across all five with-SkillDesk pages.
- **Interaction checks:** 11/11 Playwright checks passed on the with-SkillDesk builds (Three.js scene boot and
  configurator controls, exploded view, dashboard filters/search/theme/token dialog, benefits error-summary focus
  management and full multi-step flow, portfolio preview, FAQ).
- **Console errors:** 0 on all with-SkillDesk pages; 0 horizontal overflow at 1440px and 390px.
- **Feedback loop:** 5 outcome reports sent via `POST /api/v1/feedback` with agent metadata, notes and improvement
  suggestions; raw responses are stored in `routes/*.json`.

## The five prompts

1. **Editorial architecture portfolio** — `Frontend Design: create a distinctive intentional portfolio website for an avant-garde architecture studio with aesthetic direction, expressive typography, asymmetric editorial layout, scroll storytelling, purposeful motion and non-templated responsive UI.`
2. **3D keyboard configurator** — `Three.js scene setup for a 3D product configurator: import map, Scene, PerspectiveCamera, WebGLRenderer, setAnimationLoop with Timer, resize, OrbitControls and WebGPURenderer fallback for a mechanical keyboard website.`
3. **Accessible benefits portal** — `Accessibility Engineering: build an accessible municipal benefits application website with multi-step form, WCAG 2.2 AA conformance, semantic HTML, keyboard navigation, focus management, screen reader error summaries and axe-core testing.`
4. **Fleet operations dashboard** — `Design system token architecture and component specs for a fleet operations admin dashboard: primitive, semantic and component tokens, CSS variables, spacing and typography scales, KPI cards, charts, data table and dark theme.`
5. **AI observability landing page** — `Copywriting and high-conversion landing page for an AI observability startup: sharp positioning, hero headline, social proof, offer, pricing, FAQ, objection handling and calls to action.`

Full prompt notes and per-case skill effects: [`prompts/`](prompts/).

## What changed because of the skills

- **`frontend-design`** — subject-grounded art direction (cool mineral/pine palette, Fraunces display, architectural
  section drawing), asymmetric project index instead of identical cards, one orchestrated reveal plus hover/focus
  project preview, reduced-motion support and accessible focus states.
- **`threejs-scene-setup`** — real Three.js r187 module setup (import map, Scene/PerspectiveCamera/WebGLRenderer,
  capped pixel ratio, `THREE.Timer` + clamped delta in `setAnimationLoop`, resize handling, `OrbitControls`), PBR
  lighting/materials/shadows with ACES tone mapping, procedural 62-key model with live finish/keycap/switch controls
  and exploded view, WebGL fallback and reduced-motion handling.
- **`accessibility-engineering`** — semantic landmarks/fieldsets/legends, explicit labels, hints via
  `aria-describedby`, 48px controls, visible focus ring, `role="alert"` error summary with linked errors and focus
  management, `aria-current` progress, live regions, reduced motion, complete multi-step flow and zero axe findings.
- **`design-system-2`** — explicit primitive → semantic → component token layers, CSS variable theme switch,
  4px spacing scale, 9-step type scale, component tokens and a token-layer dialog; dense command dashboard with
  live map, KPIs, capacity ring, alerts, filterable/searchable watchlist and theme toggle.
- **`copywriting`** — specific positioning and plain language instead of buzzwords and invented scale claims; no
  contrast reveals/negations/stock phrases; supportable product facts, transparent pricing and overage rules,
  objection-handling FAQ, labelled illustrative quote and a custom trace-waterfall proof visual.

## Methodology & honest scope

- **Same agent, same prompt.** Both variants were built in one session with the OpenCode coding harness
  (DeepSeek V4.1 Flash). The baseline is an ordinary first-pass template from the prompt alone, not deliberately
  broken. The with-SkillDesk variant applied the routed `skill.content` returned by the live production API plus the
  returned usage contract.
- **Captures.** Headless Chromium via playwright-core. Comparison sheets are 1600px side-by-side above-the-fold
  captures from 1440×900 screenshots; full desktop and 390px mobile captures are included per variant.
- **Audit.** axe-core with WCAG 2.0/2.1/2.2 A+AA rule sets; Playwright interaction tests; console error and
  horizontal overflow checks. Automated checks are a floor, not proof of full accessibility conformance.
- **Not blind.** This is a reproducible showcase, not a controlled blind human preference study.
- **Fiction disclaimer.** All five websites are concept demos with fictional brands, copy, metrics and quotes.
  Upstream skill content remains under its license.

## Files

```text
showcase/
├── index.html                    formatted catalog (self-contained, embedded fonts)
├── catalog.json                  structured data for all 5 cases
├── audit.json                    axe + interaction + console results
├── README.md                     this file
├── prompts/<case>.md             prompt, route, skill effects, links
├── routes/<case>.json            full production route response (skill content, usage contract, feedback)
├── sites/<case>/without/index.html   baseline build (prompt only)
├── sites/<case>/with/index.html      skill-applied build
├── screenshots/
│   ├── comparisons/<case>.png    side-by-side above-the-fold sheets
│   ├── desktop/<case>-{without,with}{,-fold}.png
│   ├── desktop/03-benefits-portal-with-errors.png
│   ├── mobile/<case>-{without,with}.png
│   └── catalog-{fold,full,mobile}.png
└── assets/                       fonts + vendored Three.js r187 (MIT)
```

All case sites are static and use only local assets (no external font/CDN/network dependency at runtime). The
Three.js scene is vendored under `assets/vendor/three/` (MIT license).
