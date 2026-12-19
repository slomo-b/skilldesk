# GitHub-Katalog & Domänen

Stand: 19. Dezember 2026 · Registry: [`catalog/sources.json`](../catalog/sources.json) · Manifest: [`catalog/manifest.json`](../catalog/manifest.json) · Lizenzübersicht: [`catalog/ATTRIBUTION.md`](../catalog/ATTRIBUTION.md)

## 1. Prinzip

Die Bibliothek wird nicht für jeden Skill von Hand geschrieben. `npm run catalog:sync` durchsucht die in `catalog/sources.json` hinterlegten GitHub-Repositories, spiegelt deren `SKILL.md`-Dateien, reichert sie mit Such- und Modell-Metadaten an und legt sie **nach Domänen sortiert** unter `content/catalog/<domain>/<slug>/SKILL.md` ab.

- **Stand:** 916 gespiegelte Skills aus 24 Repositories + 36 SkillDesk-Originale unter `content/skills/` = **952 Skills** in 14 Domänen.
- **Commit-Pin:** Jede Quelle wird auf einen Commit-SHA gepinnt; jeder Skill nennt `sourceRepo`, `sourcePath`, `sourceCommit` und `sourceUrl` im Frontmatter.
- **Nur `SKILL.md`:** Skripte, Assets und Referenzdateien bleiben im Upstream-Repo. Der `sourceUrl` zeigt exakt auf die Datei beim gepinnten Commit.
- **Lizenzen:** Werden pro Skill (falls eine `LICENSE.txt` im Skill-Ordner liegt) oder pro Repository erkannt und gespeichert. Skills ohne erkennbare Lizenz werden übersprungen. Die vollständigen Quelle-Lizenztexte liegen unter `catalog/licenses/`.

## 2. Quellen und Auswahl

| Key | Repository | Lizenz | Übernommen | Auswahl / Domänen |
| --- | --- | --- | ---: | --- |
| `anthropics` | [anthropics/skills](https://github.com/anthropics/skills) | Apache-2.0 (pro Skill) | 19 | Alle `skills/*`; Design, Office, Web, Content, AI & Agents |
| `openai` | [openai/skills](https://github.com/openai/skills) | pro Skill (Apache-2.0/MIT) | 35 | `.curated` + `.system`; 9 Figma-Skills ohne per-Skill-Lizenz übersprungen |
| `microsoft` | [microsoft/skills](https://github.com/microsoft/skills) | MIT | 79 | `.github/skills` + Plugins ohne `azure-sdk-*`-Sprach-SDKs; Azure/DevOps, AI, Design, Engineering; 1 Duplikat (entra-agent-id) übersprungen |
| `supabase` | [supabase/agent-skills](https://github.com/supabase/agent-skills) | MIT | 2 | Postgres Best Practices, Supabase |
| `cloudflare` | [cloudflare/skills](https://github.com/cloudflare/skills) | Apache-2.0 | 25 | Workers, Wrangler, Cloudflare One, Sandbox, Next.js on Cloudflare … |
| `cloudflare-security-audit` | [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) | MIT | 1 | Kanonischer Security-Audit-Skill |
| `gamedev-skills` | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Apache-2.0 | 82 | Alle Engine- und Disziplin-Skills (Godot, Unity, Unreal, Three.js, Phaser, Roblox, Bevy, Defold, Ebitengine, LÖVE, Pygame, PixiJS, Genres, Workflows) |
| `game-studios` | [Donchitos/Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) | MIT | 78 | Game-Studio-Rollen: Architektur, Produktion, QA, Audio, Level, Narrative, Live-Ops, Release |
| `epic-unreal` | [EpicGames/unreal-engine-skills-for-claude-code-plugin](https://github.com/EpicGames/unreal-engine-skills-for-claude-code-plugin) | MIT | 3 | Unreal Engine Skill, MCP, Toolset |
| `mattpocock` | [mattpocock/skills](https://github.com/mattpocock/skills) | MIT | 39 | Engineering-Workflows; Schreib-Skills unter Content & Communication |
| `addyosmani` | [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) | MIT | 26 | Production-Engineering, Accessibility/Frontend/Browser-Testing, Code-Qualität, Security |
| `superpowers` | [obra/superpowers](https://github.com/obra/superpowers) | MIT | 15 | Brainstorming, TDD, Debugging, Planung, Git-Worktrees, Code-Review-Methodik |
| `gohypergiant` | [gohypergiant/agent-skills](https://github.com/gohypergiant/agent-skills) | Apache-2.0 | 26 | Accelint-Skills für React/Next.js/TS, Architektur, Security, Prompt/Eval, Dokumentation |
| `ui-ux-pro-max` | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | MIT | 7 | Design, Design-System, Brand, UI-Styling, Slides, Banner |
| `marketingskills` | [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) | MIT | 53 | SEO, Copywriting, CRO, Ads, Analytics, E-Mail, Wachstum |
| `flutter` | [flutter/agent-plugins](https://github.com/flutter/agent-plugins) | BSD-3-Clause | 25 | Flutter/Dart: Architektur, Layout, Tests, FFI, Routing, Lokalisierung |
| `expo` | [expo/skills](https://github.com/expo/skills) | MIT | 23 | Expo Router, UI, Data Fetching, EAS Build/Hosting/Update/Observe, Module |
| `scientific-skills` | [K-Dense-AI/scientific-agent-skills](https://github.com/K-Dense-AI/scientific-agent-skills) | MIT | 177 | Bioinformatik, Chemie, Data Science, Statistik, ML, Research-Tools |
| `alterlab-data` | [AlterLab-IEU/AlterLab-Academic-Skills](https://github.com/AlterLab-IEU/AlterLab-Academic-Skills) | MIT | 69 | Nur `data-science`, `databases`, `visualization` → Backend & Data |
| `cybersecurity` | [mukul975/Anthropic-Cybersecurity-Skills](https://github.com/mukul975/Anthropic-Cybersecurity-Skills) | Apache-2.0 | 74 | Kuratierte defensive/Engineering-Auswahl (Hardening, Cloud-Security, AppSec, DevSecOps, Forensik, Incident Response, Privacy/Compliance, Zero Trust) |
| `alirezarezvani` | [alirezarezvani/claude-skills](https://github.com/alirezarezvani/claude-skills) | MIT | 49 | Product, Projektmanagement, Business Operations, Finance, Commercial |
| `humanizer` | [blader/humanizer](https://github.com/blader/humanizer) | MIT | 1 | Natürlichere Texte |
| `obsidian` | [obsidianmd/obsidian-skills](https://github.com/obsidianmd/obsidian-skills) | MIT | 7 | Obsidian, Bases, JSON Canvas, CLI, Defuddle … |
| `golive` | [mikehasa/golive-skill](https://github.com/mikehasa/golive-skill) | MIT | 1 | Produkt-Launch: Hosting, DB, Domain, E-Mail, Payments |

> **Hinweis zur Cybersecurity-Sammlung:** `mukul975/Anthropic-Cybersecurity-Skills` ist eine Community-Sammlung und steht in keiner Verbindung zu Anthropic. Für SkillDesk wurden 74 defensive und Engineering-nahe Skills ausgewählt; offensive Werkzeuge (C2, Credential Dumping, Exploit-Ketten) sind nicht Teil des Katalogs.

**Bewusst nicht aufgenommen:** riesige, gemischte Mega-Sammlungen (z. B. `sickn33/agentic-awesome-skills`, > 12 000 `SKILL.md`-Dateien) wegen uneinheitlicher Qualität und Redundanz; Repositories ohne klare Lizenz (z. B. `remotion-dev/skills`); SDK-Sprachkurse von Microsoft (Azure SDK Python/.NET/Java/TypeScript/Rust), weil sie den Cloud-Bereich mit generischen API-Referenzen überfluten würden.

**Domänenverteilung (inkl. 36 SkillDesk-Originale):**

| Domäne | Skills |
| --- | ---: |
| Web Development | 24 |
| Game Development | 163 |
| Software Engineering | 115 |
| Backend & Data | 77 |
| DevOps & Cloud | 80 |
| AI & Agents | 36 |
| Security & Compliance | 85 |
| Design & UX | 14 |
| Mobile & App Development | 48 |
| Product & Business | 55 |
| Marketing & Growth | 53 |
| Content & Communication | 12 |
| Office & Productivity | 13 |
| Science & Research | 177 |

## 3. Sync-Pipeline

```sh
npm run catalog:sync                         # alle Quellen aktualisieren, content/catalog neu schreiben
npm run catalog:sync -- --refresh            # Quellen vorher von origin/<branch> fetchen
npm run catalog:sync -- --dry-run            # nur zählen, nichts schreiben
npm run catalog:sync -- --only=microsoft --refresh
```

Implementierung: [`scripts/sync-catalog.ts`](../scripts/sync-catalog.ts). Ablauf pro Quelle:

1. **Bloblesser Clone:** `git clone --depth 1 --filter=blob:none --no-checkout --branch <branch>` in den Cache (`SKILLDESK_CATALOG_CACHE`, Default `/tmp/opencode/skilldesk-catalog-cache`). Es werden nur Trees geladen, keine Assets grosser Repositories.
2. **Pfadauswahl:** `include`/`exclude`-Regexe aus `sources.json`; optional `priority`-Regexe (z. B. `.github/skills/` vor Plugin-Kopien bei Microsoft). Nur Dateien namens `SKILL.md` werden berücksichtigt.
3. **Hydrierung:** Ausgewählte `SKILL.md` (und bei `licensePerSkill` die Geschwister-`LICENSE*`) werden per `git checkout HEAD -- <pfade>` in Blöcken von 80 Dateien geladen.
4. **Parsen & Normalisieren:** YAML-Frontmatter muss vorhanden sein. Standard-Agent-Skills mit nur `name` + `description` werden unterstützt; `description` wird zu `summary` (≤ 500 Zeichen) und bleibt als `description` erhalten.
5. **Lizenz:** Bei `licensePerSkill` wird die Geschwister-Lizenzdatei gelesen und als Apache-2.0/MIT/BSD-3-Clause erkannt; sonst gilt die Quell-Lizenz. `skipMissingLicense` überspringt Skills ohne erkennbare Lizenz (OpenAI).
6. **Domäne:** erste passende `domainRules`-Regex auf den Skill-Pfad, sonst `defaultDomain`.
7. **Anreicherung:**
   - **Tags:** Domäne, Quellen-Key, Tools, extrahierte Schlüsselwörter (contentTokens ohne Stopwörter, Top 5), vorhandene Frontmatter-Tags – max. 9.
   - **Tools:** Regex-Erkennung aus 55 Technologien (React, Next.js, TypeScript, Python, Postgres, Docker, Kubernetes, Cloudflare, Godot, Unity, Unreal, Roblox, Three.js, Flutter, Expo, PyTorch, …).
   - **Auslöser:** Sätze aus der Beschreibung mit Signalwörtern („Use when“, „when the user“, „trigger“, „geeignet“, …), negative Sätze („Not for“, „Do not use“) werden gefiltert; danach synthetische Auslöser („Hilfe bei …“, „… für mein Projekt“) bis max. 6.
   - **Beispiele:** vorhandene Beispiele plus drei aus Name/Summary/Domäne generierte Aufgaben.
   - **Risiko:** Security-Skills standardmässig `medium`, offensive Schlüsselwörter `high`; sonst `low` (bzw. `medium` bei Hinweisen auf destruktive Produktionsaktionen).
   - **whenToUse:** die extrahierten Einsatzsätze, sonst die Beschreibung (≤ 1 400 Zeichen).
   - **Slug:** `<sourceKey>-<slugify(name|slug)>`, auf 80 Zeichen begrenzt.
8. **Deduplizierung:** Innerhalb einer Quelle werden identische Basis-Slugs und identische Content-Hashes übersprungen (z. B. Microsoft `entra-agent-id` doppelt, Alireza Rezvani `design-qa` und `month-end-close` doppelt). Über Quellen hinweg sind Kollisionen durch das Quellen-Präfix ausgeschlossen.
9. **Schreiben:** `content/catalog/<domain>/<slug>/SKILL.md` mit angereichertem Frontmatter und unverändertem Markdown-Body; `catalog/manifest.json`, `catalog/ATTRIBUTION.md`, `catalog/licenses/<key>.txt`.
10. **Import in die App:** `importCuratedCatalog()` liest `content/` rekursiv, überspringt unveränderte Skills per Content-Hash und schreibt neue/geänderte in die DB. Das passiert beim Seed oder per Knopf „Katalog aktualisieren“ in der Konsole. Danach Bibliothek-Revision → Decision-Modell als „veraltet“ markieren und neu trainieren.

## 4. Enrichment-Frontmatter

Beispiel (`gamedev-skills-godot-gdscript`):

```yaml
---
name: Godot GDScript
slug: gamedev-skills-godot-gdscript
category: Game Development
summary: "GDScript 2.0 for Godot 4: static typing, @export and @onready, await and coroutines …"
description: "…"
whenToUse: "Use for .gd parse errors …"
whenNotToUse: ""
tags: [game-development, gamedev-skills, godot, gdscript, onready, scenes, signals]
tools: [C#, Godot]
triggers:
  - "Use for .gd parse errors (\"Cannot infer the type\"), a coroutine that never resumes …"
  - "GDScript 2.0 for Godot 4: static typing, @export and @onready, await and coroutines …"
  - "Hilfe bei Godot GDScript"
examples:
  - task: "Unterstütze mich bei Godot GDScript: …"
    context: "Domäne: Game Development"
riskLevel: low
version: 1.0.0
author: gamedev-skills
license: Apache-2.0
sourceUrl: https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/<commit>/skills/godot/godot-gdscript/SKILL.md
sourceRepo: gamedev-skills/awesome-gamedev-agent-skills
sourcePath: skills/godot/godot-gdscript/SKILL.md
sourceCommit: <commit>
source: github
extra:
  github:
    repo: gamedev-skills/awesome-gamedev-agent-skills
    path: skills/godot/godot-gdscript/SKILL.md
    commit: <commit>
    stars: 16567
    originalName: godot-gdscript
    sourceKey: gamedev-skills
---
```

Der Body nach dem zweiten `---` bleibt unverändert. Die UI zeigt Herkunft, Commit, Pfad und Lizenz auf der Skill-Detailseite; die API liefert dieselben Felder.

## 5. Eigene Quelle hinzufügen

1. Eintrag in `catalog/sources.json` unter `sources` ergänzen:

```json
{
  "key": "mein-repo",
  "name": "Mein Skill-Repo",
  "repo": "owner/repo",
  "branch": "main",
  "stars": 123,
  "attribution": "Owner",
  "license": "MIT",
  "defaultDomain": "Software Engineering",
  "include": ["^skills/[^/]+/SKILL\\.md$"],
  "exclude": ["template"],
  "domainRules": [{ "pattern": "^skills/game/", "domain": "Game Development" }]
}
```

   Für Repositories mit per-Skill-Lizenz: `"license": null, "licensePerSkill": true, "skipMissingLicense": true`. Für Repos mit Präfix-Priorität: `"priority": ["^skills/"]`.
2. Domäne muss in `domains` existieren (Name = `category` im Skill).
3. `npm run catalog:sync -- --only=mein-repo --refresh --dry-run` prüfen, dann ohne `--dry-run` ausführen.
4. In der Konsole „Katalog aktualisieren“ klicken (oder `npm run db:seed` bzw. Import-Action), danach Decision-Modell neu trainieren.

## 6. Einzelne Skills & eigene Originale

- **Einzelimport:** Konsole → Bibliothek → „Skill importieren“ (Markdown/JSON), CLI `skilldesk ingest ./pfad`, API `POST /api/v1/skills`. Quelle wird `import` bzw. `api`.
- **SkillDesk-Originale:** 36 handgeschriebene Skills unter `content/skills/` (Software Engineering, Web Development, Backend & Data, AI & Agents, DevOps & Cloud, Security & Compliance), Lizenz MIT, Quelle `curated`. Sie decken deutsche Formulierungen und Themen ab, die in den GitHub-Quellen seltener vorkommen (z. B. Coolify-Deployment, DSFA, Postgres-Migrationsplan).
- **Aktualisierung:** `catalog:sync` schreibt `content/catalog` komplett neu; eigene Importe in der DB bleiben unberührt. Ein erneuter Katalog-Import aktualisiert nur geänderte GitHub-Skills.

## 7. Qualitätssicherung

- `npm run catalog:sync -- --dry-run` zeigt Übersprunggründe (fehlende Lizenz, Duplikate, ungültiges Frontmatter).
- `npm run db:seed` bricht bei ungültigen Skill-Dateien mit Fehlerliste ab.
- Jeder Skill wird beim Import validiert: Slug-Format, Pflichtfelder, Längen, Beispiele (Task ≥ 4 Zeichen), Risikostufe, Status.
- `catalog/manifest.json` enthält pro Skill `contentHash`; Änderungen an derselben Quelle sind dadurch nachvollziehbar.
- Vor dem Commit neuer Katalogstände: `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:smoke`.

## 8. Bekannte Einschränkungen

- **Referenzierte Dateien:** Viele Upstream-Skills verweisen auf `references/`, `scripts/` oder Assets. Diese werden nicht gespiegelt; der Skill-Inhalt bleibt als `SKILL.md` nutzbar, für tiefergehende Ausführung ist das Upstream-Repo zu verwenden.
- **Sprache:** Die meisten GitHub-Skills sind englisch; deutsche Aufgaben werden über Konzept-Expansion, Fuzzy-Matching und die deutschen Originale abgedeckt.
- **Auto-generierte Auslöser/Beispiele:** Die synthetischen Formulierungen („Hilfe bei …“, „… für mein Projekt“) sind bewusst generisch; die Original-Trigger und Beispiele der Quellen sind aussagekräftiger.
- **Lizenzprüfung:** Die Erkennung basiert auf Dateinamen/Textmustern. Vor einer kommerziellen Weiterverbreitung des Katalogs die Upstream-Lizenzen im Detail prüfen; massgeblich sind die Dateien in den Quell-Repositories.
