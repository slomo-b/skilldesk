# 02 · 3D mechanical keyboard configurator

## Prompt

> Three.js scene setup for a 3D product configurator: import map, Scene, PerspectiveCamera, WebGLRenderer, setAnimationLoop with Timer, resize, OrbitControls and WebGPURenderer fallback for a mechanical keyboard website.

## SkillDesk route

- Decision: **routed** at **49.0%** confidence
- Skill: **Threejs Scene Setup** (`threejs-scene-setup`)
- Task type / field: Build & Implement / Game Development
- Source: gamedev-skills · threejs-scene-setup
- Usage contract: `usage.next = apply_skill` (schema 2026-12, feedback v2)
- Model: `v20261219203930-2bda`
- Routed at: 2026-12-21T18:56:20.333Z

Route response including full `skill.content` and usage contract: [../routes/02-keyboard-configurator.json](../routes/02-keyboard-configurator.json).

## What the skill changed

- **Real Three.js r187 scene pipeline:** Import map, Scene, PerspectiveCamera, WebGLRenderer, capped pixel ratio, a THREE.Timer with clamped delta inside renderer.setAnimationLoop, resize handling and OrbitControls with damping.
- **PBR materials, light rig and shadows:** The skill's material pattern: room environment for IBL, hemisphere fill, a 3.1-intensity key light with a fitted 2048² shadow camera, cool rim light and ACES tone mapping. A 62-key gasket-mounted model replaces the flat unlit box grid.
- **Product UI wired to the scene:** Finish, keycap and switch controls update materials and copy live, the price and build summary stay in sync, and an exploded-view toggle lifts keycaps to expose switches.
- **Resilience and accessibility:** WebGL fallback message, reduced-motion stops auto-rotation, keyboard-operable controls with aria-pressed and live status, responsive stage. Verified in Chromium with a real WebGL canvas.
- **Craft floor verified:** Zero axe WCAG A/AA findings and a complete interaction pass (scene boot, controls, exploded view, save state). The baseline has fixed-size canvas, no controls and contrast failures.

## Builds and captures

- Without SkillDesk: [../sites/02-keyboard-configurator/without/index.html](../sites/02-keyboard-configurator/without/index.html)
- With SkillDesk: [../sites/02-keyboard-configurator/with/index.html](../sites/02-keyboard-configurator/with/index.html)
- Comparison sheet: [../screenshots/comparisons/02-keyboard-configurator.png](../screenshots/comparisons/02-keyboard-configurator.png)
- Full desktop captures: [../screenshots/desktop/02-keyboard-configurator-without.png](../screenshots/desktop/02-keyboard-configurator-without.png), [../screenshots/desktop/02-keyboard-configurator-with.png](../screenshots/desktop/02-keyboard-configurator-with.png)
- Mobile captures: [../screenshots/mobile/02-keyboard-configurator-without.png](../screenshots/mobile/02-keyboard-configurator-without.png), [../screenshots/mobile/02-keyboard-configurator-with.png](../screenshots/mobile/02-keyboard-configurator-with.png)
- axe-core: without 1 violation type (2 nodes), with 0 violations.
- Feedback: solved, helpfulness 5/5, quality 0.640, corrected=false.
