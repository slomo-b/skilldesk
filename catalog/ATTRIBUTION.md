# Katalog-Herkunft & Lizenzen

Stand: 2026-12-19 · 916 gespiegelte Skills aus 24 GitHub-Repositories.

Der Ordner `content/catalog/` wird von `npm run catalog:sync` erzeugt. Gespiegelt werden ausschliesslich die `SKILL.md`-Dateien; Skripte, Assets und Referenzen bleiben im jeweiligen Upstream-Repository (Link pro Skill in der UI und im Manifest). Jeder Skill nennt Quelle, Commit, Autor und Lizenz im Frontmatter.

| Quelle | Repository | Commit | Skills | Lizenz | Stars |
| --- | --- | --- | ---: | --- | ---: |
| Anthropic Skills | [anthropics/skills](https://github.com/anthropics/skills) | `c82f95bc9d` | 19 | Apache-2.0 | 209'793 |
| OpenAI Skills | [openai/skills](https://github.com/openai/skills) | `49f948faa9` | 35 | per-skill (see manifest) | 30'500 |
| Microsoft Skills | [microsoft/skills](https://github.com/microsoft/skills) | `a50fc3f32c` | 79 | MIT | 3'355 |
| Supabase Agent Skills | [supabase/agent-skills](https://github.com/supabase/agent-skills) | `c9be0e931b` | 2 | MIT | 3'256 |
| Cloudflare Skills | [cloudflare/skills](https://github.com/cloudflare/skills) | `632f781b4a` | 25 | Apache-2.0 | 3'739 |
| Cloudflare Security Audit Skill | [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) | `ff8913ca90` | 1 | MIT | 88'961 |
| Awesome Game Dev Agent Skills | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | `47ad654288` | 82 | Apache-2.0 | 16'567 |
| Claude Code Game Studios | [Donchitos/Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) | `abc0de79d6` | 78 | MIT | 43'741 |
| Epic Games Unreal Engine Skills | [EpicGames/unreal-engine-skills-for-claude-code-plugin](https://github.com/EpicGames/unreal-engine-skills-for-claude-code-plugin) | `0e27bde2b5` | 3 | MIT | 2'195 |
| Matt Pocock Skills | [mattpocock/skills](https://github.com/mattpocock/skills) | `6634aff341` | 39 | MIT | 352'844 |
| Addy Osmani Agent Skills | [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) | `57d90c8b28` | 26 | MIT | 125'747 |
| Superpowers | [obra/superpowers](https://github.com/obra/superpowers) | `522986dabe` | 15 | MIT | 340'801 |
| GoHypergiant Agent Skills | [gohypergiant/agent-skills](https://github.com/gohypergiant/agent-skills) | `b1ba4e6df2` | 26 | Apache-2.0 | 25 |
| UI UX Pro Max | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | `8e8e3f9322` | 7 | MIT | 165'631 |
| Marketing Skills | [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) | `90606af73c` | 53 | MIT | 67'209 |
| Flutter Agent Plugins | [flutter/agent-plugins](https://github.com/flutter/agent-plugins) | `4525385100` | 25 | BSD-3-Clause | 3'256 |
| Expo Skills | [expo/skills](https://github.com/expo/skills) | `759923e0f3` | 23 | MIT | 4'429 |
| Scientific Agent Skills | [K-Dense-AI/scientific-agent-skills](https://github.com/K-Dense-AI/scientific-agent-skills) | `157fc7be3a` | 177 | MIT | 61'015 |
| AlterLab Data & Databases Skills | [AlterLab-IEU/AlterLab-Academic-Skills](https://github.com/AlterLab-IEU/AlterLab-Academic-Skills) | `ef837de063` | 69 | MIT | 106 |
| Anthropic Cybersecurity Skills | [mukul975/Anthropic-Cybersecurity-Skills](https://github.com/mukul975/Anthropic-Cybersecurity-Skills) | `87435c9b13` | 74 | Apache-2.0 | 37'780 |
| Claude Skills by Alireza Rezvani | [alirezarezvani/claude-skills](https://github.com/alirezarezvani/claude-skills) | `40b19f35db` | 49 | MIT | 31'436 |
| Humanizer | [blader/humanizer](https://github.com/blader/humanizer) | `a7d8ee075f` | 1 | MIT | 82'458 |
| Obsidian Skills | [obsidianmd/obsidian-skills](https://github.com/obsidianmd/obsidian-skills) | `43d0e1faa2` | 7 | MIT | 59'319 |
| GoLive Skill | [mikehasa/golive-skill](https://github.com/mikehasa/golive-skill) | `8fd3d8e968` | 1 | MIT | 1'714 |

## Hinweise

- **Anthropic Skills** und **OpenAI Skills** haben pro Skill eine eigene `LICENSE.txt` (Apache-2.0, MIT oder andere). Die erkannte Lizenz steht in jedem Skill-Frontmatter; massgeblich ist die Datei im Upstream-Repository.
- **gamedev-skills**, **Cloudflare**, **mukul975/Anthropic-Cybersecurity-Skills** und **GoHypergiant** stehen unter Apache-2.0; die Lizenztexte liegen unter `catalog/licenses/`.
- **mukul975/Anthropic-Cybersecurity-Skills** ist eine Community-Sammlung und steht in keiner Verbindung zu Anthropic. Für SkillDesk wurde eine kuratierte Auswahl defensiver und Engineering-naher Skills übernommen.
- Die Kategorie-/Domänenzuordnung, Tags, Tools, Auslöser und Beispiele wurden beim Sync automatisch aus Repo, Pfad, Beschreibung und Inhalt abgeleitet.
- Die 30 handgeschriebenen Skills unter `content/skills/` sind eigenständige SkillDesk-Originale (MIT) und nicht Teil dieses Manifests.
