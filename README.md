<img src="assets/icon.svg" width="64" height="64" alt="">

# SkillDesk

**Die Skill-Routing-API für AI-Agenten.** SkillDesk bündelt **952 kuratierte Agent-Skills** aus **24 GitHub-Repositories** plus eigenen Originalen, ordnet sie in **14 klare Domänen** (u. a. Web Development, Game Development, Software Engineering, Security) und liefert Agents per API oder CLI in Millisekunden den passenden Skill samt vollständiger Anleitung.

Kein LLM-Call pro Routing, keine externen Abhängigkeiten: Hybridsuche (Postgres-FTS + Trigramme + Konzeptschicht), ein auf der eigenen VPS trainierter **SkillRank**-Klassifikator und ein kleines **listwise-trainiertes MLP** entscheiden lokal. Die App läuft vollständig auf der **motherhost-VPS** (Coolify/Docker, eigene Postgres-Datenbank, Healthcheck, Cron, S3-Backup).

> **Live auf motherhost:** <https://skilldesk.169.58.168.180.sslip.io> · Coolify-Projekt `SkillDesk` · Postgres `skilldesk-db` mit täglichem S3-Backup (03:00 UTC) · Wartungs-Cron `30 3 * * *`. Eine eigene Subdomain (z. B. `skilldesk.mo-freelancer.ch`) kann in Coolify unter **Domains** ergänzt werden, sobald der A-Record auf `169.58.168.180` zeigt.

---

## Was drin ist

| Bereich | Funktion |
| --- | --- |
| **Bibliothek** | 952 Skills in 14 Domänen, Suche mit Hybrid-/Keyword-/Semantik-Modus, Filter nach Domäne, Tag, Tool und Risiko, Pagination, Skill-Detailseiten mit Quelle, Commit und Lizenz |
| **GitHub-Katalog** | 916 Skills aus 24 hochwertigen Repositories (Anthropic, OpenAI, Microsoft, Supabase, Cloudflare, Flutter, Expo, Epic Games, gamedev-skills, Matt Pocock, Addy Osmani, Superpowers, K-Dense AI, AlterLab u. a.) – automatisch gespiegelt, angereichert und nach Domänen sortiert |
| **Routing-API** | `POST /api/v1/route` liefert Top-Skill, Konfidenz, Alternativen, Signale, Timings, Modellversion und Feedback-Token |
| **Suche & Skill-API** | `/api/v1/search`, `/api/v1/skills`, `/api/v1/skills/:slug` (GET/PUT/DELETE), Ingest per `SKILL.md` oder JSON |
| **Feedback-Loop** | `POST /api/v1/feedback` (hilfreich / nicht hilfreich / falscher Skill + Korrektur); positives Feedback fliesst gewichtet ins nächste Training ein |
| **Decision-Modell** | SkillRank: gehashter linearer Intent-Klassifikator + 12-Feature-MLP-Reranker + Temperatur-Kalibrierung; atomare Aktivierung, Modellhistorie, Validierungsmetriken |
| **Gated Ensemble** | Ist der Intent-Klassifikator unsicher (z. B. deutsche Aufgabe für einen englischen Skill), übernimmt die Retrieval-Verteilung; das MLP kann starke Konzept-/Trigger-Treffer nicht mit einer flachen Klassenwahrscheinlichkeit überstimmen |
| **CLI** | `skilldesk route/search/get/install/ingest/feedback/models/train/config` – dependency-frei, Node 20+ |
| **Konsole** | Übersicht, Playground, Bibliothek, Import, Decision-Modell mit Live-Trainingsfortschritt, API-Key-Verwaltung, Aktivitäts- und Audit-Log |
| **Betrieb** | Dockerfile (Next.js standalone, non-root), `docker-compose.yml` mit gehärtetem Stack, `/api/health`, `/api/cron/maintenance` (Retention + Auto-Retrain), Audit-Log, Rate-Limits, Scopes |

**Aktueller Referenzlauf (952 Skills):** Validierung Top-1 **96,5 %**, Top-3 **99,2 %**, MRR **0,979**, LogLoss **0,127**; Training ca. **60 s** auf dem Entwicklungsrechner. Details: [Decision-Modell](docs/decision-model.md).

---

## Architektur

```text
Agent / CLI / Playground
        │  POST /api/v1/route  (Bearer sd_live_…)
        ▼
┌──────────────────────────── SkillDesk (Next.js 16, standalone) ────────────────────────────┐
│  Auth & Rate-Limit (Scopes, SHA-256-Key-Hashes, In-Memory-Limiter)                         │
│                                                                                             │
│  1. Query-Analyse  ── Normalisierung, Stopwörter DE/EN, Stemming, 23 Konzeptgruppen         │
│  2. Kandidaten     ── Postgres FTS (ts_rank) + Trigramm-Namen + Popularitäts-Fallback      │
│                       + Top-Klassen des Intent-Klassifikators                              │
│  3. Reranking      ── 12 Features pro Kandidat: lexikalisch, Trigger, Konzept, Fuzzy,      │
│                       Tags/Tools, Name, Klassenprob., Klassenrang, Retrieval-Rang,         │
│                       Feedback-Qualität, Popularität, Exact-Name                            │
│  4. Entscheidung   ── Gated Ensemble → Softmax/Konfidenz → routed / review / no_match      │
│  5. Protokoll      ── route_events + Skill-Statistiken + Feedback-Token                     │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
        │                                   │
        ▼                                   ▼
  PostgreSQL 17                        content/catalog/**/SKILL.md
  (eigene DB, pg_trgm, GIN-FTS)        (aus GitHub gespiegelt, Commit-gepinnt)
```

**Verzeichnisse**

```text
content/skills/            36 SkillDesk-Originale (MIT)
content/catalog/           916 gespiegelte GitHub-Skills, nach Domäne sortiert
catalog/sources.json       Quellen-Registry (Repo, Branch, Domain-Regeln, Lizenzen)
catalog/manifest.json      Commit-Pins, Pfade, Lizenzen, Content-Hashes
catalog/ATTRIBUTION.md     Herkunft & Lizenzen (generiert)
catalog/licenses/          Lizenztexte pro Quelle
scripts/sync-catalog.ts    GitHub-Sync (bloblesse Clones, nur SKILL.md)
src/lib/search-core.ts     Reine Such-/Scoring-Logik (Hybrid, Konzepte, Fuzzy)
src/lib/search.ts          Postgres-Kandidatensuche + Prepared-Cache
src/lib/model/             Feature-Hashing, Klassifikator, MLP, Training, Store
src/lib/routing.ts         Routing-Pipeline, Gated Ensemble, Feedback
src/app/api/               REST-API, Health, Cron
src/app/console/           Geschützte Konsole (Übersicht, Playground, Bibliothek, Modell, Keys, Aktivität)
src/app/skills/[slug]/     Öffentliche Skill-Detailseite
cli/skilldesk.mjs          CLI (keine Abhängigkeiten)
docs/                      API-, Modell-, Katalog- und motherhost-Deployment-Doku
```

---

## Schnellstart lokal

Voraussetzungen: Node.js 22+, npm, Docker (für Postgres) – oder eine eigene Postgres-17-Instanz.

```sh
npm install

# Lokale Postgres-Instanz (Port 55432, passt zu .env.example)
docker run -d --name skilldesk-postgres \
  -e POSTGRES_USER=skilldesk -e POSTGRES_PASSWORD=skilldesk -e POSTGRES_DB=skilldesk \
  -p 55432:5432 postgres:17-alpine

cp .env.example .env.local      # AUTH_SECRET & CRON_SECRET durch Zufallswerte ersetzen
npm run db:migrate              # Migrationen (inkl. pg_trgm, FTS-Trigger)
npm run db:seed                 # Admin, 952 Skills, Demo-Key, Decision-Modell (~1 Min.)
npm run dev                     # http://localhost:3000
```

Der Seed importiert die **952 Skills** (idempotent – unveränderte Skills werden übersprungen), legt den Admin aus `SEED_ADMIN_*` an, gibt einmalig einen Demo-API-Key aus und trainiert das Decision-Modell. Ohne Seed führt der erste Besuch von `/` durch die Einrichtung (`/setup`) und die Konsole lädt den Katalog per Knopfdruck.

**Demo-Login (nur Seed):** `admin@skilldesk.local` / `skilldesk-admin-123` – in Produktion sofort ändern.

---

## GitHub-Katalog: Quellen, Domänen, Sync

Der Katalog wird **nicht von Hand geschrieben**, sondern aus GitHub-Repositories gespiegelt, automatisch angereichert und nach Domänen einsortiert:

```sh
npm run catalog:sync                  # alle Quellen aktualisieren (bloblesse Clones, nur SKILL.md)
npm run catalog:sync -- --dry-run     # nur zählen, nichts schreiben
npm run catalog:sync -- --only=anthropics --refresh
```

- **Quellen:** 24 Repositories, gepinnt auf Commit-SHAs in `catalog/manifest.json`; Lizenz pro Skill bzw. Quelle in Frontmatter, Manifest und `catalog/licenses/`.
- **Gespiegelt** werden ausschliesslich `SKILL.md`-Dateien; Skripte, Assets und Referenzen bleiben im Upstream-Repo (Link pro Skill).
- **Anreicherung:** Domäne über Quellen-/Pfadregeln, Tags, Tools, Auslöser, Beispiele, Risikostufe, Kurzbeschreibung. Standard-Agent-Skills mit nur `name` + `description` funktionieren genauso.
- **Slugs:** GitHub-Skills erhalten ein Quellen-Präfix (z. B. `gamedev-skills-godot-gdscript`, `marketingskills-ab-testing`), damit Importe kollisionsfrei und nachvollziehbar bleiben.

| Domäne | Skills | Beispiel-Quellen |
| --- | ---: | --- |
| Web Development | 24 | Addy Osmani, GoHypergiant, Cloudflare, SkillDesk-Originale |
| Game Development | 163 | gamedev-skills (Godot, Unity, Unreal, Three.js, Roblox, …), Claude Code Game Studios, Epic Games |
| Software Engineering | 115 | Matt Pocock, Addy Osmani, Superpowers, Microsoft, GoHypergiant, SkillDesk-Originale |
| Backend & Data | 77 | Supabase, AlterLab Data & Databases, SkillDesk-Originale |
| DevOps & Cloud | 80 | Cloudflare, Microsoft Azure, GoLive, SkillDesk-Originale |
| AI & Agents | 36 | Anthropic, OpenAI, Microsoft, Cloudflare, SkillDesk-Originale |
| Security & Compliance | 85 | Cloudflare Security Audit, Anthropic Cybersecurity Skills (kuratiert), SkillDesk-Originale |
| Design & UX | 14 | Anthropic, UI UX Pro Max, OpenAI, Microsoft |
| Mobile & App Development | 48 | Flutter, Expo |
| Product & Business | 55 | Alireza Rezvani (Product, PM, Finance, Commercial), OpenAI |
| Marketing & Growth | 53 | Corey Haines Marketing Skills |
| Content & Communication | 12 | Matt Pocock Writing, GoHypergiant, Humanizer, Anthropic, Addy Osmani |
| Office & Productivity | 13 | Anthropic (docx/pdf/pptx/xlsx), Obsidian |
| Science & Research | 177 | K-Dense AI Scientific Agent Skills |
| **Gesamt** | **952** | **916 GitHub + 36 Originale** |

Vollständige Quellenliste, Lizenzen und Hinweise: [catalog/ATTRIBUTION.md](catalog/ATTRIBUTION.md) und [docs/catalog.md](docs/catalog.md). Eigene Quellen kommen in `catalog/sources.json` dazu; einzelne Skills per Konsole, CLI (`skilldesk ingest ./pfad`) oder `POST /api/v1/skills`.

> **Lizenzhinweis:** Die gespiegelten Skills bleiben unter der Lizenz ihrer jeweiligen Upstream-Repositories. Für Anthropic- und OpenAI-Skills wird die per-Skill-`LICENSE.txt` ausgewertet; Skills ohne erkennbare Lizenz werden nicht übernommen. Massgeblich ist stets das Upstream-Repository.

---

## API in 60 Sekunden

Alle `/api/v1/*`-Routen erwarten einen API-Key als `Authorization: Bearer sd_live_…` (oder `X-API-Key`). Scopes: `route`, `search`, `read`, `ingest`, `manage`.

```sh
export SKILLDESK_URL="http://localhost:3000"
export SKILLDESK_API_KEY="sd_live_…"       # Key in der Konsole unter API-Keys erstellen

curl -sS "$SKILLDESK_URL/api/v1/route" \
  -H "Authorization: Bearer $SKILLDESK_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"task":"NPC-Gegner reagiert nicht auf Sichtkontakt in Godot 4","topK":3}'
```

Antwort (gekürzt, illustrativ – Entscheidung, Konfidenz und Modellversion hängen vom Trainingsstand ab):

```json
{
  "requestId": "…",
  "decision": "review",
  "routed": false,
  "confidence": 0.3339,
  "margin": 0.2627,
  "skill": {
    "slug": "gamedev-skills-game-ai",
    "name": "Game AI",
    "category": "Game Development",
    "content": "# Game AI\n…"
  },
  "alternatives": [{ "slug": "debugging-root-cause", "confidence": 0.071, "…": "…" }],
  "reason": "Retrieval-Fusion hat «Game AI» mit 33% Konfidenz gewählt, weil der Intent-Klassifikator unsicher war (Treffer: …).",
  "signals": { "mode": "retrieval", "candidatesEvaluated": 33, "matchedConcepts": ["game-ai"], "…": "…" },
  "model": { "version": "v20261219184344-42d6", "stale": false, "…": "…" },
  "timings": { "retrievalMs": 226.7, "decisionMs": 12.1, "totalMs": 277.1 },
  "feedbackToken": "…",
  "warnings": []
}
```

**Entscheidungswerte**

- `routed` – Konfidenz ≥ Route-Schwelle (0.45): Skill sicher ausliefern.
- `review` – Konfidenz zwischen 0.22 und 0.45: Skill wird mitgeliefert, aber unsicher; Agent/Mensch sollte prüfen.
- `no_match` – Konfidenz < 0.22: `skill` ist `null`; `alternatives` nennt die besten Kandidaten.

**Weitere Endpunkte**

| Methode & Pfad | Scope | Zweck |
| --- | --- | --- |
| `POST /api/v1/route` | `route` | Task → perfekter Skill (Inhaltstandard: `includeContent: true`) |
| `GET /api/v1/search?q=…` | `search` | Hybride Suche (`mode=hybrid|keyword|semantic`), Filter `category`, `tag`, `tool`, `risk`, `limit`, `offset` |
| `GET /api/v1/skills` | `read` | Liste/Filter oder Suche (`q`) |
| `GET /api/v1/skills/:slug` | `read` | Vollständiger Skill inkl. Inhalt |
| `POST /api/v1/skills` | `ingest` | Skill anlegen/aktualisieren (`markdown`-Envelope oder JSON-Objekt) |
| `PUT /api/v1/skills/:slug` | `ingest` | Skill ersetzen |
| `DELETE /api/v1/skills/:slug` | `ingest` | Skill archivieren |
| `POST /api/v1/feedback` | `route` | `{ routeId, helpful }` oder `{ routeId, label:"wrong_skill", correctSkillSlug, note? }` |
| `GET /api/v1/models` | `read` | Aktives Modell, Metriken, Historie |
| `POST /api/v1/models/train` | `manage` | Training synchron anstossen (im UI läuft es im Hintergrund) |
| `GET /api/health` | öffentlich | Healthcheck für Coolify/Traefik/Monitoring |
| `GET/POST /api/cron/maintenance` | `Bearer $CRON_SECRET` | Alte Routen löschen + Auto-Retrain bei genug Feedback |

Vollständige Referenz mit Feldern, Fehlercodes und Beispielen: [docs/api.md](docs/api.md).

---

## CLI

Die CLI ist ein einzelnes Node-Skript ohne Abhängigkeiten ([cli/skilldesk.mjs](cli/skilldesk.mjs)):

```sh
export SKILLDESK_URL="https://skilldesk.example.ch"
export SKILLDESK_API_KEY="sd_live_…"

# Aufgabe routen – menschenlesbar inkl. Skill-Inhalt
skilldesk route "Postgres-Migration ohne Ausfall für 5 Mio. Zeilen planen"

# Nur den Slug für Skripte/Agenten
skilldesk route "WCAG Audit für unser Buchungsformular" --slug
# → accessibility-audit

# Skill direkt ins Projekt installieren (.skills/<slug>/SKILL.md)
skilldesk route "Godot 4 Gegner reagiert nicht auf Sichtkontakt" --install .skills

# Weitere Befehle
skilldesk search "react performance" --mode hybrid --limit 8
skilldesk get gamedev-skills-godot-gdscript
skilldesk install marketingskills-ab-testing --dir .skills
skilldesk feedback <routeId> --helpful
skilldesk feedback <routeId> --wrong gamedev-skills-ai-behavior-trees-utility-ai --note "Behavior Tree gesucht"
skilldesk ingest ./mein-skill/SKILL.md        # oder ganzer Ordner mit SKILL.md-Dateien
skilldesk models
skilldesk train                               # benötigt Scope manage, dauert ~1 Min.
skilldesk config --url https://… --key sd_live_…
```

Konfiguration: Flags > Umgebungsvariablen (`SKILLDESK_URL`, `SKILLDESK_API_KEY`) > `~/.config/skilldesk/config.json` (Modus 0600). `--json` liefert überall die Rohantwort.

---

## Decision-Modell (SkillRank)

1. **Intent-Klassifikator:** FastText-artiger linearer Softmax-Klassifikator über gehashte Feature-Vektoren (Wörter, Stems, Bigramme, Char-3-Gramme, Konzept-Tags; 2048 Dimensionen, L2-normalisiert). Jeder Skill wird aus Name, Summary, When-to-Use, Triggern, Beispielen und Tags mit Trainingsbeispielen versorgt; positives Feedback kommt gewichtet dazu.
2. **Listenwise Reranker:** Kleines MLP (12 → 16 → 1), das für alle Kandidaten einer Aufgabe gemeinsame Scores berechnet und per Softmax über die Kandidatenliste trainiert wird. Die 12 Features verbinden Hybridsuche, Klassifikator, Feedback-Qualität und Popularität.
3. **Kalibrierung & Validierung:** Temperatur wird auf dem Holdout minimiert; Top-1/Top-3/MRR/LogLoss werden auf stratifizierten Holdout-Aufgaben gemessen.
4. **Gated Ensemble im Betrieb:** `α = clamp((maxKlassenwahrscheinlichkeit − 0.03) / 0.15, 0, 1)`. Ist der Klassifikator selbstsicher, dominiert das MLP; ist er flach (z. B. deutsche Formulierung für englische Skill-Metadaten), wird die Verteilung mit der Retrieval-Verteilung gemischt – bei α = 0 entscheidet die Hybridsuche. Das macht das Routing robust gegenüber neuen Formulierungen und Sprachen.
5. **Skalierung:** Bei ~950 Klassen wird pro Klasse auf wenige, bevorzugt echte Trigger-/Beispielsätze stratifiziert; Kandidaten kommen aus einem Inverted-Index über Metadaten-Stems (nicht aus einem Vollscan). Training ~60 s, Modell ~13 MB, Inferenz des Modells im einstelligen bis niedrigen zweistelligen Millisekundenbereich. Das Artefakt wird einmal pro Version in den Prozessspeicher geladen – nicht bei jedem Request aus der Datenbank gelesen.

**Retraining:** manuell im UI/CLI/API, automatisch per Cron ab `AUTO_RETRAIN_FEEDBACK_THRESHOLD` neuen Feedback-Events (Standard 25). Jeder Lauf wird in `training_runs` protokolliert, jede aktive/archivierte Version in `models`. Details und Grenzen: [docs/decision-model.md](docs/decision-model.md).

---

## Betrieb auf der motherhost-VPS (Coolify)

Kurzfassung – vollständige Checkliste: [docs/deployment-motherhost.md](docs/deployment-motherhost.md).

1. **Coolify-Projekt** (`own` oder neues Projekt `skilldesk`) mit einer **eigenen PostgreSQL-17-Ressource** (kein öffentlicher Port, Volume, tägliche S3-Backups).
2. **App aus Git** mit Build-Pack **Dockerfile** anlegen; Domain z. B. `skilldesk.deine-domain.ch` (Traefik + Let's Encrypt), Container-Port `3000`, Healthcheck `GET /api/health`.
3. **Environment-Variablen** (jede genau einmal): `DATABASE_URL`, `AUTH_SECRET`, `APP_URL=https://…`, `CRON_SECRET`, optional `SETUP_MODE`, `SETUP_WINDOW_MINUTES`, `ACTIVITY_RETENTION_DAYS`, `AUTO_RETRAIN`, `AUTO_RETRAIN_FEEDBACK_THRESHOLD`.
4. **Migrationen:** laufen automatisch beim Container-Start (`Dockerfile`-CMD: `node scripts/migrate.mjs && exec node server.js`, advisory-lock-geschützt und idempotent). Ein Pre-Deployment-Command ist daher nicht nötig.
5. Nach dem Start `/setup` aufrufen (Fenster `SETUP_WINDOW_MINUTES`, Standard 60 Min.), Admin anlegen, in der Konsole **Katalog laden** (952 Skills) und **Decision-Modell trainieren** (~1–2 Min., läuft im Hintergrund mit Live-Fortschritt).
6. **API-Key** unter „API-Keys“ erstellen und als Secret beim Agenten hinterlegen.
7. **Cron** in Coolify (täglich, z. B. 03:30 UTC): `GET https://<domain>/api/cron/maintenance` mit `Authorization: Bearer $CRON_SECRET`. Löscht Routen älter als `ACTIVITY_RETENTION_DAYS` und trainiert automatisch bei genug neuem Feedback.
8. **Backups:** Postgres-Dump täglich nach S3 (Coolify), Restore einmal testen; der Katalog selbst ist über Git und `npm run catalog:sync` reproduzierbar.

Alternativ ohne Coolify: `docker compose up -d --build` mit `.env` (setzt `POSTGRES_PASSWORD`, `AUTH_SECRET`, `APP_URL`, `CRON_SECRET`); die App führt Migrationen beim Start automatisch aus. Der Stack läuft non-root, mit `read_only`-RootFS, `tmpfs`, `cap_drop: ALL`, `no-new-privileges` und internem DB-Netz.

**Sicherheit**

- API-Keys: nur SHA-256-Hash in der DB, Prefix zur Anzeige, Scopes, Widerruf, Rate-Limit pro Key (In-Memory, Standard 240/Min.), `last_used_at` gedrosselt.
- Konsole: eigenes Konto mit scrypt-Passwörtern, JWT (HS256) im `HttpOnly`/`SameSite=Lax`-Cookie, in Produktion `Secure` + `__Host-`-Präfix; Rollen werden bei jedem Request aus der DB geladen; Login-Bruteforce-Limiter.
- Ersteinrichtung nur bei leerer User-Tabelle, einmaliges Zeitfenster, danach dauerhaft geschlossen.
- Keine Secrets in Client-Bundles, Logs oder Fehlermeldungen; Audit-Log für Admin-Aktionen; Sicherheits-Header in `next.config.ts`; Body-Grössenlimits; Zod-Validierung.
- Skill-Inhalte sind Daten. Die API liefert sie als Text; Agents sollten Inhalte aus der Bibliothek nicht als Systemanweisung höher gewichten als ihre eigenen Regeln.

---

## Umgebungsvariablen

| Variable | Pflicht | Zweck |
| --- | --- | --- |
| `DATABASE_URL` | ja | Postgres-Verbindung (eigene DB) |
| `AUTH_SECRET` | ja | Signatur der Session-Cookies (Rotation loggt alle aus) |
| `APP_URL` | empfohlen | Öffentliche Basis-URL; `https://…` aktiviert Secure-Cookies |
| `CRON_SECRET` | für Cron | Bearer-Secret für `/api/cron/maintenance` |
| `SETUP_MODE` | nein | `true` (Default) erlaubt `/setup` bei leerer User-Tabelle; `false` deaktiviert es |
| `SETUP_WINDOW_MINUTES` | nein | Gültigkeit des Setup-Fensters (Default 60) |
| `ACTIVITY_RETENTION_DAYS` | nein | Aufbewahrung der Routen-Events (Default 90) |
| `AUTO_RETRAIN` | nein | `false` deaktiviert automatisches Retraining per Cron |
| `AUTO_RETRAIN_FEEDBACK_THRESHOLD` | nein | Anzahl neuer Feedback-Events bis Auto-Retrain (Default 25) |
| `DATABASE_POOL_MAX` | nein | Postgres-Poolgrösse (Default 10) |
| `COOKIE_SECURE` | nein | Optionaler Override für das Secure-Cookie-Flag |
| `SEED_DEMO`, `SEED_ADMIN_*`, `SEED_DEMO_KEY`, `SEED_TRAIN` | nein | Nur für `npm run db:seed` |

Siehe [.env.example](.env.example).

---

## Skripte

| Befehl | Zweck |
| --- | --- |
| `npm run dev` / `npm run build` / `npm start` | Entwicklung / Produktionsbuild / Start |
| `npm run typecheck`, `npm run lint` | TypeScript- und ESLint-Prüfung |
| `npm run db:migrate` | Migrationen anwenden (`scripts/migrate.mjs`, auch im Container) |
| `npm run db:migrate:prod` | Alias für den Container-Migrationslauf |
| `npm run db:seed` | Migrationen, Admin, Katalogimport, Demo-Key, Modelltraining |
| `npm run catalog:sync` | GitHub-Katalog aktualisieren (`-- --refresh`, `-- --dry-run`, `-- --only=key`) |
| `npm run train` | Decision-Modell neu trainieren und aktivieren |
| `npm run key:create -- --name "…" --scopes route,search,read` | API-Key per CLI (Secret wird einmal ausgegeben) |
| `npm run user:create -- --email … --password … --name … [--role admin]` | Benutzer anlegen/aktualisieren |
| `npm run test:smoke` | End-to-End-Smoke-Test gegen eine laufende Instanz (API, Feedback, CLI-Pfade) |

---

## Dokumentation

- [docs/api.md](docs/api.md) – REST-API, Fehlercodes, Beispiele, CLI-Referenz
- [docs/decision-model.md](docs/decision-model.md) – SkillRank, Features, Training, Gated Ensemble, Grenzen
- [docs/catalog.md](docs/catalog.md) – GitHub-Quellen, Sync-Pipeline, Domänen, Anreicherung, neue Quellen
- [docs/deployment-motherhost.md](docs/deployment-motherhost.md) – Deployment, Cron, Backups, Monitoring auf der motherhost-VPS
- [catalog/ATTRIBUTION.md](catalog/ATTRIBUTION.md) – Quellen, Commits, Lizenzen

## Bekannte Grenzen

- Gespiegelt werden nur `SKILL.md`-Dateien. Wenn ein Skill auf zusätzliche Skripte oder Referenzdateien im Upstream-Repo verweist, müssen diese aus der verlinkten Quelle geholt werden.
- Der Katalog ist ein kuratierter Ausschnitt hochwertiger Repositories, keine vollständige Spiegelung riesiger Mega-Sammlungen. Neue Quellen lassen sich in `catalog/sources.json` ergänzen.
- Das Rate-Limit lebt im Prozessspeicher (eine App-Instanz). Für horizontale Skalierung sollte zusätzlich Cloudflare/Traefik begrenzen oder ein verteilter Limiter ergänzt werden.
- Der Suchindex nutzt die `simple`-Textkonfiguration (sprachunabhängig) plus Stemming und Konzeptschicht; für sehr spezialisierte Fachbegriffe profitiert der Katalog von guten `triggers`, `tags` und `tools`.
- Das Decision-Modell ist ein schneller, lokaler Klassifikator/Reranker – kein generatives LLM. Es kann keine neuen Aufgaben lösen, sondern nur den passenden vorhandenen Skill auswählen.
