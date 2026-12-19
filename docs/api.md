# SkillDesk API & CLI

Stand: Dezember 2026 · Basis-URL: `$APP_URL` (z. B. `https://skilldesk.example.ch`)

Alle API-Antworten sind JSON mit `Cache-Control: no-store`. Fehler haben die Form:

```json
{
  "error": {
    "code": "validation_error",
    "message": "Ungültige Eingabe für /api/v1/route.",
    "details": [{ "path": "task", "message": "task muss mindestens 3 Zeichen haben." }]
  }
}
```

## Authentifizierung & Scopes

- Header: `Authorization: Bearer sd_live_…` oder `X-API-Key: sd_live_…`.
- Keys werden in der Konsole (Admin) oder per `npm run key:create` erzeugt und **nur einmal** im Klartext angezeigt. Gespeichert wird ausschliesslich der SHA-256-Hash.
- Scopes:

| Scope | Erlaubt |
| --- | --- |
| `route` | `POST /api/v1/route`, `POST /api/v1/feedback` |
| `search` | `GET /api/v1/search` |
| `read` | `GET /api/v1/skills`, `GET /api/v1/skills/:slug`, `GET /api/v1/models` |
| `ingest` | `POST /api/v1/skills`, `PUT/DELETE /api/v1/skills/:slug` |
| `manage` | `POST /api/v1/models/train` |

- Jeder Key hat ein Rate-Limit pro Minute (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`). Bei Überschreitung: `429` mit `retryAfterSeconds`.
- Empfehlung: Agenten-Keys nur mit `route,search,read`; Ingest/Manage nur für Admin-Tools.
- Request-Body-Limit: 64 KB (Skills-Ingest bis 512 KB). `Content-Type: application/json` ist Pflicht.

Fehlercodes: `400 invalid_json`, `401 missing_api_key|invalid_api_key`, `403 insufficient_scope`, `404 …_not_found`, `409 duplicate|training_in_progress`, `413 payload_too_large`, `415 unsupported_media_type`, `422 validation_error|invalid_skill`, `429 rate_limited`, `500 …_failed`, `503` (Health).

---

## `POST /api/v1/route`

Findet den besten Skill für eine Aufgabe.

**Body**

| Feld | Typ | Pflicht | Beschreibung |
| --- | --- | --- | --- |
| `task` | string (3–2000) | ja | Aufgabenbeschreibung, Deutsch oder Englisch |
| `context` | string (≤ 4000) | nein | Zusatzinfos (Stack, Rahmenbedingungen); werden für Klassifikator und Suche angehängt |
| `topK` | int 1–10 | nein | Anzahl Kandidaten inkl. Top-Skill (Default 3 → 2 Alternativen) |
| `includeContent` | boolean | nein | `true` (Default) liefert die vollständige Skill-Anleitung mit; `false` für schnellere/schlankere Antworten |
| `filters` | object | nein | `{ category?: string, tags?: string[], tools?: string[], risks?: ("low"\|"medium"\|"high")[] }` |

**Antwortfelder**

| Feld | Beschreibung |
| --- | --- |
| `requestId` | UUID des Requests |
| `decision` | `routed` (Konfidenz ≥ Route-Schwelle), `review` (zwischen Review- und Route-Schwelle), `no_match` (< Review-Schwelle) |
| `routed` | `true` nur bei `decision = "routed"` |
| `confidence` | 0..1; im Modellmodus die kalibrierte Wahrscheinlichkeit, im Retrieval-Modus die transparente Heuristik `min(0.97, 0.12 + 0.86 × retrievalScore)` |
| `margin` | Abstand zum nächsten Kandidaten |
| `skill` | Vollständiger Skill (`slug`, `name`, `summary`, `description`, `whenToUse`, `whenNotToUse`, `category`, `tags`, `tools`, `triggers`, `examples`, `riskLevel`, `version`, `author`, `license`, `sourceUrl`, `content`). Bei `no_match` ist `skill = null`. |
| `alternatives` | Bis zu `topK − 1` weitere Kandidaten mit `slug`, `name`, `category`, `confidence`, `classifierProbability`, `retrievalScore`, `source` (`decision_model` oder `retrieval`) |
| `reason` | Deutsche Begründung inkl. Modus, Konfidenz und Trefferfeldern |
| `signals` | `mode` (`decision_model` oder `retrieval`), `modelClassProbability`, `retrievalScore`, `matchedTerms`, `matchedConcepts`, `matchedFields`, `candidatesEvaluated` |
| `model` | `id`, `version`, `kind`, `trainedAt`, `feedbackExamples`, `validationTop1`, `validationMrr`, `stale` – oder `null`, wenn kein Modell aktiv ist |
| `timings` | `retrievalMs`, `decisionMs`, `totalMs` (Modell-Cache verfälscht die Werte nicht) |
| `feedbackToken` | Gleich `requestId`; für `/api/v1/feedback` |
| `warnings` | z. B. veraltetes Modell (Bibliothek seit Training geändert) oder aktiver Retrieval-Fallback |

**Entscheidungslogik (Kurzfassung)**

1. Hybridsuche liefert Kandidaten (Postgres-FTS `ts_rank`, Trigramm-Namen, Popularitäts-Fallback), optional gefiltert.
2. Bei aktivem Modell kommen die Top-8-Klassen des Intent-Klassifikators hinzu.
3. Das MLP bewertet Kandidaten mit 12 Features; die Softmax-Verteilung ist die Modellkonfidenz.
4. **Gated Ensemble:** `α = clamp((maxKlassenwahrscheinlichkeit − 0.03) / 0.15, 0, 1)`. Endwahrscheinlichkeit = `α × Modell + (1 − α) × Retrieval-Verteilung` (Temperatur 0.07). Bei `α < 0.25` gilt der Modus als `retrieval`; die Konfidenz des Top-Kandidaten kommt dann aus der Retrieval-Heuristik.
5. Schwellen aus dem Modell-Artefakt: `route = 0.45`, `review = 0.22` (Fallback ohne Modell identisch).

**Beispiel**

```sh
curl -sS "$SKILLDESK_URL/api/v1/route" \
  -H "Authorization: Bearer $SKILLDESK_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "task": "Zero downtime Postgres migration for a 5 million row table",
    "topK": 3,
    "includeContent": false
  }'
```

Beispielantwort (illustrativ – Konfidenz und Modellversion hängen vom Trainingsstand ab):

```json
{
  "requestId": "0b6e5d2e-6b8e-4f0e-9d7a-2f6f2a2f1c11",
  "decision": "routed",
  "routed": true,
  "confidence": 0.9776,
  "margin": 0.9726,
  "skill": { "slug": "postgres-migration-plan", "name": "Postgres Migration Plan", "category": "Backend & Data" },
  "alternatives": [
    { "slug": "addyosmani-deprecation-and-migration", "confidence": 0.005, "source": "decision_model" }
  ],
  "reason": "SkillRank hat «Postgres Migration Plan» mit 98% Konfidenz gewählt (Intent-Klasse 18%, Treffer: …).",
  "signals": { "mode": "decision_model", "modelClassProbability": 0.1837, "retrievalScore": 0.4987 },
  "model": { "version": "v20261219184344-42d6", "stale": false },
  "timings": { "retrievalMs": 87.2, "decisionMs": 11.4, "totalMs": 104.8 },
  "feedbackToken": "0b6e5d2e-6b8e-4f0e-9d7a-2f6f2a2f1c11",
  "warnings": []
}
```

**Filterbeispiel**

```json
{
  "task": "Bereite einen Spielstand für einen Bosskampf vor",
  "filters": { "category": "Game Development", "tags": ["godot"], "risks": ["low", "medium"] },
  "topK": 5
}
```

**Antwort-Header:** `X-SkillDesk-Model` (Modellversion oder `retrieval`), `X-SkillDesk-Skill` (gewählter Slug oder leer), Rate-Limit-Header.

---

## `GET /api/v1/search`

Query-Parameter:

| Parameter | Beschreibung |
| --- | --- |
| `q` | Suchtext (2–600 Zeichen), Pflicht |
| `mode` | `hybrid` (Default), `keyword`, `semantic` (konzept-/fuzzy-lastig) |
| `limit` | 1–30 (Default 8) |
| `offset` | ≥ 0 (Default 0) |
| `category` | exakter Domänenname |
| `tag`, `tool` | einzelner Tag/Tool-Filter |
| `risk` | `low`, `medium`, `high` (kommagetrennt) |

Antwort:

```json
{
  "query": "docker hardening",
  "mode": "hybrid",
  "tookMs": 143.2,
  "total": 41,
  "candidatesScored": 84,
  "interpreted": { "language": "unknown", "tokens": ["docker", "hardening"], "concepts": ["security", "deploy"] },
  "results": [
    {
      "rank": 1,
      "slug": "container-hardening",
      "name": "Container Hardening",
      "summary": "…",
      "category": "DevOps & Cloud",
      "tags": ["docker", "container", "hardening", "security", "compose"],
      "tools": ["Docker"],
      "riskLevel": "medium",
      "source": "curated",
      "sourceRepo": null,
      "sourceUrl": null,
      "license": "MIT",
      "score": 0.6123,
      "scores": { "retrieval": 0.6123, "lexical": 0.71, "trigger": 0.42, "concept": 0.55, "fuzzy": 0.8, "name": 0.5, "tagTool": 0.3 },
      "matchedFields": ["Name", "Auslöser & Beispiele", "Beschreibung"],
      "matchedTerms": ["docker", "hardening"]
    }
  ]
}
```

**Suchmechanismen**

- **Query-Analyse:** Unicode-Normalisierung (Umlaute), Stopwörter DE/EN, konservatives Stemming, Spracherkennung, 23 Konzeptgruppen (u. a. Debugging, Security, Auth, Deploy, Database, Performance, Code-Qualität, Frontend, API, Doku, AI, Ops, Product, Research, Game AI, Gameplay, Game Art, Game Production, Business, Design).
- **Postgres-FTS:** gewichtetes `tsvector` (Name A, Summary/When-to-Use/Description B, Tags/Trigger/Tools/Category C, Content D), `ts_rank`, GIN-Index; Trigger `skills_search_vector` hält den Vektor aktuell.
- **Trigramme:** `pg_trgm`-GIN-Indizes; `word_similarity` gegen den Namen für Tippfehler-Kandidaten; Zeichen-Trigramm-Dice im Reranking.
- **Konzept-Expansion:** erkannte Konzepte liefern verwandte Terme (z. B. „Gegner/Sichtkontakt“ → `enemy`, `npc`, `behavior`, `tree`, `sight`, `perception`, `steering`), die auch Trigger-/Namensabdeckung teilweise anrechnen.
- **Feld-Boosts:** Name 3.4, Summary 2.3, Trigger/Beispiele 2.15, Tags/Tools 1.35, Content 0.45; Phrasen- und Exact-Name-Boni.
- **Hybrid-Gewichte:** `0.34·lexical + 0.16·trigger + 0.08·tagTool + 0.10·name + 0.22·concept + 0.10·fuzzy` plus Boni. `keyword`: 60 % lexical, 18 % name, 12 % trigger, 6 % tag/tool, 4 % fuzzy. `semantic`: 38 % concept, 22 % lexical, 15 % trigger, 13 % fuzzy, 8 % name, 4 % tag/tool.
- **Performance:** Kandidaten werden per SQL eingegrenzt (max. ~110 Docs), Prepared-Strukturen pro Skill-Content-Hash im Prozess gecacht; Kaltstart des Caches kostet einmalig ~0,5–1 s, danach typisch 100–300 ms End-to-End inkl. Datenbankprotokoll.

---

## Skills

### `GET /api/v1/skills`

Query: `q` (falls ≥ 2 Zeichen → Hybridsuche), `category`, `tag`, `tool`, `risk`, `sort` (`popular` | `name` | `recent`), `limit` (1–50, Default 20), `offset`.

```json
{
  "total": 952,
  "limit": 20,
  "offset": 0,
  "results": [
    {
      "slug": "gamedev-skills-godot-gdscript",
      "name": "Godot GDScript",
      "summary": "GDScript 2.0 für Godot 4 …",
      "category": "Game Development",
      "tags": ["game-development", "gamedev-skills", "godot", "gdscript"],
      "tools": ["C#", "Godot"],
      "riskLevel": "low",
      "status": "active",
      "version": "1.0.0",
      "author": "gamedev-skills",
      "license": "Apache-2.0",
      "source": "github",
      "sourceRepo": "gamedev-skills/awesome-gamedev-agent-skills",
      "sourcePath": "skills/godot/godot-gdscript/SKILL.md",
      "sourceCommit": "47ad6542…",
      "sourceUrl": "https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/47ad6542…/skills/godot/godot-gdscript/SKILL.md",
      "updatedAt": "2026-12-19T18:20:00.000Z"
    }
  ]
}
```

Bei `q` enthält jeder Eintrag zusätzlich `score` und `matchedFields`.

### `GET /api/v1/skills/:slug`

Liefert das vollständige Skill-Objekt inklusive `description`, `whenToUse`, `whenNotToUse`, `triggers`, `examples` und `content`. Mit `?includeArchived=true` werden auch archivierte Skills gefunden.

### `POST /api/v1/skills` (Scope `ingest`)

Body entweder als Markdown-Envelope:

```json
{ "markdown": "---\nname: Mein Skill\ndescription: …\n---\n\n# Anleitung\n…" }
```

oder direkt als JSON-Skill-Objekt:

```json
{
  "slug": "accessible-react-form",
  "name": "Barrierefreies React-Formular",
  "summary": "Formulare mit Labels, Fehlermeldungen und Fokusmanagement barrierefrei umsetzen.",
  "description": "Ausführlichere Beschreibung …",
  "whenToUse": "Wenn ein React-Formular WCAG 2.2 AA erfüllen soll.",
  "category": "Web Development",
  "tags": ["react", "accessibility", "forms"],
  "tools": ["React", "TypeScript"],
  "triggers": ["Barrierefreies Formular in React bauen"],
  "examples": [{ "task": "Baue ein zugängliches Kontaktformular", "context": "Next.js, Server Action" }],
  "content": "# Barrierefreies Formular\n\n## Vorgehen\n1. …",
  "riskLevel": "low",
  "version": "1.0.0"
}
```

- **Pflicht:** `name` (2–120), `summary` bzw. `description` (≥ 10 Zeichen; `summary` wird sonst aus `description` abgeleitet und auf 500 Zeichen gekürzt), `content` (20–150 000 Zeichen).
- **Slug:** `^[a-z0-9][a-z0-9-]{1,79}$`; ohne Slug aus dem Namen; bestehende Slugs werden aktualisiert (Upsert).
- **Antwort:** `201` bei neu, `200` bei Update: `{ created, skill, indexed: true }`. `source` wird auf `api` gesetzt; die Bibliothek-Revision steigt, das Modell wird als „veraltet“ markiert.
- **Formatfehler:** `422 invalid_skill` mit `details` (Feld + Meldung).

### `PUT /api/v1/skills/:slug` (Scope `ingest`)

Wie `POST`, aber der Slug kommt aus der URL und überschreibt einen abweichenden Slug im Body. Antwort `201`/`200` mit `{ created, replaced: true, skill, indexed: true }`.

### `DELETE /api/v1/skills/:slug` (Scope `ingest`)

Archiviert den Skill (Soft-Delete): `{ "archived": true, "slug": "…" }`.

---

## `POST /api/v1/feedback` (Scope `route`)

Bewertet eine Routing-Entscheidung. Feedback ist unveränderlich (einmal pro `routeId`).

```json
{ "routeId": "0b6e5d2e-6b8e-4f0e-9d7a-2f6f2a2f1c11", "helpful": true }
```

```json
{
  "routeId": "0b6e5d2e-6b8e-4f0e-9d7a-2f6f2a2f1c11",
  "helpful": false,
  "correctSkillSlug": "gamedev-skills-ai-behavior-trees-utility-ai",
  "note": "Gesucht war Behavior Tree, nicht Game AI"
}
```

- `helpful: true` → `feedback = helpful`, positiver Zähler für den gewählten Skill.
- `helpful: false` ohne Korrektur → `not_helpful`, negativer Zähler.
- `helpful: false` + `correctSkillSlug` (oder `label: "wrong_skill"`) → `wrong_skill`, negativer Zähler für den falschen, positiver Zähler für den korrekten Skill.
- Alternativ `label: "helpful" | "not_helpful" | "wrong_skill"` statt `helpful`.
- Antwort: `{ "ok": true, "feedback": "helpful", "routeId": "…" }`.
- Fehler: `404 not_found`, `409 duplicate`, `422 invalid` (z. B. `wrong_skill` ohne `correctSkillSlug`).
- Positives Feedback (`helpful` oder `wrong_skill` mit Korrektur) wird beim nächsten Training als gewichtetes Beispiel (Gewicht 2) für den Ziel-Skill verwendet.

---

## Modelle

### `GET /api/v1/models` (Scope `read`)

```json
{
  "active": {
    "id": "…",
    "version": "v20261219184344-42d6",
    "kind": "skillrank-hash-mlp-v1",
    "status": "active",
    "skillCount": 952,
    "classCount": 952,
    "feedbackExamples": 0,
    "sizeBytes": 13670000,
    "libraryRevision": 5,
    "stale": false,
    "metrics": {
      "validation": { "examples": 892, "top1": 0.965, "top3": 0.992, "mrr": 0.979, "logLoss": 0.128 },
      "classifierValidation": { "examples": 892, "top1": 0.569, "top3": 0.865, "mrr": 0.637, "logLoss": 0.41 },
      "train": { "examples": 2600, "loss": 0.12, "epochs": 5 },
      "averageCandidates": 8.0,
      "temperature": 0.9
    },
    "activatedAt": "…",
    "createdAt": "…"
  },
  "libraryRevision": 5,
  "recent": []
}
```

`recent` enthält die letzten 10 Modellversionen ohne Artefakt.

### `POST /api/v1/models/train` (Scope `manage`)

Trainiert synchron und aktiviert das neue Modell atomar. Antwort:

```json
{
  "ok": true,
  "runId": "…",
  "modelId": "…",
  "version": "v20261219184344-42d6",
  "metrics": { "validation": { "top1": 0.965, "…": "…" } },
  "durationMs": 61700,
  "feedbackExamples": 0,
  "skillCount": 952,
  "active": true
}
```

- Läuft bereits ein Training: `409 training_in_progress`.
- Training dauert bei ~950 Skills etwa 1–2 Minuten. In der Konsole/UI läuft es im Hintergrund mit Live-Fortschritt; für HTTP-Clients empfiehlt sich ein grosszügiges Timeout (≥ 180 s).
- Pro Key gilt ein separates Trainingslimit (10 Anfragen/Minute).

---

## Betriebsendpunkte

### `GET /api/health`

Öffentlich, ohne Auth, `Cache-Control: no-store`.

```json
{ "status": "ok", "service": "skilldesk", "database": "ok", "skills": 952, "model": { "version": "v…", "active": true, "skillCount": 952 }, "uptimeSeconds": 1234, "tookMs": 12 }
```

Bei DB-Fehler `503` mit `status: "degraded"`. Für Coolify/Traefik/Uptime-Checks geeignet.

### `GET|POST /api/cron/maintenance`

Auth: `Authorization: Bearer $CRON_SECRET` (nicht der API-Key).

1. Löscht `route_events` älter als `ACTIVITY_RETENTION_DAYS` (Default 90).
2. Zählt Feedback-Events seit Aktivierung des aktiven Modells.
3. Trainiert automatisch, wenn `AUTO_RETRAIN !== "false"` und die Schwelle `AUTO_RETRAIN_FEEDBACK_THRESHOLD` (Default 25) erreicht ist. Läuft bereits ein Training, wird dies vermerkt.
4. Speichert das Ergebnis unter `app_state.last_maintenance`.

```json
{
  "ok": true,
  "prunedEvents": 0,
  "retentionDays": 90,
  "activeModel": { "version": "v20261219184344-42d6", "skillCount": 952 },
  "feedbackSinceActive": 3,
  "autoRetrainThreshold": 25,
  "autoRetrain": { "ran": false, "reason": "only 3/25 new feedback events since last training" },
  "tookMs": 54
}
```

---

## CLI-Referenz

`skilldesk` ist ein dependency-freies Node-Skript ([cli/skilldesk.mjs](../cli/skilldesk.mjs)). Konfiguration: Flags > `SKILLDESK_URL` / `SKILLDESK_API_KEY` > `~/.config/skilldesk/config.json`.

| Befehl | Beschreibung |
| --- | --- |
| `skilldesk route "<task>" [--top N] [--context "…"] [--category X] [--tag X] [--tool X] [--risk low,medium] [--print human\|json\|slug\|skill] [--no-content] [--install [dir]]` | Route eine Aufgabe. `--slug` ist Kurzform für `--print slug`, `--skill` für `--print skill`. `--json` liefert die vollständige API-Antwort. |
| `skilldesk search "<query>" [--limit 8] [--mode hybrid\|keyword\|semantic] [--category X] [--tag X] [--tool X] [--risk X] [--json]` | Hybride Suche. |
| `skilldesk get <slug> [--json\|--meta] [--include-archived]` | Skill-Inhalt (Default), `--json` komplett, `--meta` ohne Inhalt. |
| `skilldesk install <slug> [--dir .skills]` | Lädt den Skill und schreibt `.skills/<slug>/SKILL.md` (Frontmatter + Inhalt). |
| `skilldesk route "<task>" --install .skills` | Route + Installation in einem Schritt. |
| `skilldesk feedback <routeId> --helpful \| --not-helpful \| --wrong <slug> [--note "…"]` | Feedback senden. |
| `skilldesk ingest <datei-oder-ordner> [--json]` | Alle `SKILL.md`-Dateien rekursiv per `POST /api/v1/skills` importieren (benötigt `ingest`). |
| `skilldesk models [--json]` | Aktives Modell und Metriken. |
| `skilldesk train [--json]` | Training synchron anstossen (benötigt `manage`). |
| `skilldesk config [--url <url>] [--key <key>]` | Konfiguration anzeigen/speichern (`0600`). |

**Exit-Codes:** `0` Erfolg; `1` Fehler (API, Netzwerk, Konfiguration); `2` bei `--slug`/`--skill`, wenn kein Skill geroutet wurde (`review`/`no_match` ohne Skill).

**Agenten-Muster**

```sh
# 1. Skill-Slug für eine Aufgabe holen und nur bei sicherem Routing ausführen
slug=$(skilldesk route "$TASK" --slug) || { echo "Kein sicherer Skill"; exit 2; }
skilldesk get "$slug" > /tmp/skill.md

# 2. Skill ins Projekt installieren und danach Feedback geben
skilldesk route "$TASK" --install .skills
# Feedback-Token aus der menschenlesbaren Ausgabe („Feedback-ID: …“) oder aus --json übernehmen
```

---

## Fehlerbehandlung & Best Practices

- Bei `review`: Skill wird mitgeliefert, aber die Konfidenz ist begrenzt. Agenten sollten einen Hinweis an den Nutzer geben oder mit `alternatives` nachfragen.
- Bei `no_match`: `task` präzisieren (Technologie, Ziel, Rahmenbedingungen) oder Filter entfernen. `alternatives` zeigt, was am nächsten lag.
- `warnings` beachten: Ein veraltetes Modell (`model.stale = true`) ist kein Fehler; neue Skills werden per Retrieval behandelt, bis das Modell neu trainiert ist.
- Tasks nicht mit Secrets oder personenbezogenen Daten füllen: `task` und `context` werden im Aktivitätsprotokoll gespeichert (Retention `ACTIVITY_RETENTION_DAYS`).
- Häufig genutzte Skills lokal cachen (`skilldesk install <slug>`), um nicht bei jedem Lauf denselben Inhalt zu übertragen.
