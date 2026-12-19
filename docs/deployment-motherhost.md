# Deployment auf der motherhost-VPS

Stand: Dezember 2026 · Ziel: SkillDesk vollständig auf der bestehenden motherhost-Infrastruktur betreiben (Contabo VPS, Coolify, Traefik, PostgreSQL, S3-Backups). Die App teilt sich **keine** Datenbank und **kein** Docker-Netz mit motherhost oder anderen Apps.

> **Aktueller Produktionsstand (19.12.2026):** SkillDesk ist auf der motherhost-VPS via Coolify deployed und läuft unter **<https://skilldesk.169.58.168.180.sslip.io>**.
> - Coolify-Projekt `SkillDesk` (Project `qbkkgrgyhachwl7stvf6ervt`, Environment `production`), App `skilldesk` (`mzr5cdzdocvyrkbjcot2y6hn`), public GitHub-Repo `slomo-b/skilldesk`, Branch `master`, Build-Pack Dockerfile.
> - Postgres 17 `skilldesk-db` (`s6qycr4uqwyf1pvpi3b9uduh`) als eigene Ressource im Coolify-Projekt; tägliches S3-Backup (`0 3 * * *`, Storage `contabo-eu`, 14 Snapshots / 30 Tage), erster Backup-Lauf erfolgreich verifiziert.
> - Wartungs-Cron als Coolify Scheduled Task `skilldesk-maintenance` (`30 3 * * *`, 300 s Timeout); erster manueller Lauf erfolgreich.
> - 952 Skills importiert, Decision-Modell trainiert und aktiv, API-Keys `Default Agent` (route/search/read) und `Admin CLI` (alle Scopes) erstellt. Admin-Zugangsdaten und API-Keys liegen lokal auf dem Laptop unter `~/.skilldesk/` (Modus 600).
> - Healthcheck-Host ist `127.0.0.1` (nicht `localhost`), weil Busybox-`wget` im Alpine-Container `localhost` zuerst über IPv6 auflöst.

## 1. Zielbild

```text
Internet / Agents / CLI
        │ HTTPS
        ▼
Cloudflare (DNS, WAF, Rate-Limit)  ──optional
        │
        ▼
Traefik (Coolify, Let's Encrypt)
        │  skilldesk.deine-domain.ch
        ▼
┌──────────────────────────────┐        ┌───────────────────────────────┐
│ skilldesk-app (Dockerfile)   │ ─────► │ skilldesk-db (Postgres 17)    │
│ Next.js standalone, non-root │ intern │ eigenes Volume, kein Public Port│
│ /api/health, Port 3000       │        │ tägliche S3-Dumps (Coolify)    │
└──────────────────────────────┘        └───────────────────────────────┘
        │
        ├─ Coolify Scheduled Task: /api/cron/maintenance (Retention + Auto-Retrain)
        ├─ Uptime-Check extern: /api/health
        └─ S3-/Projekt-Backup (Coolify + motherhost-Projektbackup)
```

**Ressourcenbedarf:** ca. 0,5–1 GB RAM im Normalbetrieb, kurzfristig bis ~1,5 GB während eines Trainings (952 Klassen), 1–2 vCPU, ~15 MB Katalog + Datenbank. Ein `mem_limit` von 2 GB und 2 CPUs ist grosszügig.

## 2. Voraussetzungen

- SkillDesk-Repository in GitHub/GitLab, das Coolify per GitHub App oder Deploy-Key erreicht.
- Domain/Subdomain (z. B. `skilldesk.deine-domain.ch`) mit A/AAAA-Record auf die VPS; TLS via Traefik/Let's Encrypt.
- In Coolify: Projekt/Environment (z. B. Projekt `own` oder neues Projekt `skilldesk`), Zugriff auf **S3 Storage** für Datenbank-Backups.
- Zwei Zufallswerte erzeugen:
  ```sh
  openssl rand -base64 48   # AUTH_SECRET
  openssl rand -base64 32   # CRON_SECRET
  ```

## 3. PostgreSQL-Ressource anlegen

1. Coolify → Projekt → **+ New** → **Database** → **PostgreSQL 17**.
2. Name: `skilldesk-db`; eigenes persistentes Volume; **kein öffentlicher Port**; Ressourcenlimit (z. B. 512 MB RAM, 1 CPU).
3. Datenbank/User/Passwort notieren (Coolify zeigt die Werte; sie werden nur in die App-Env übernommen, nie in Git oder Tickets).
4. **Backups aktivieren:** täglicher Dump (z. B. 03:00 UTC) in den S3-Storage (Contabo Object Storage). Aufbewahrung nach motherhost-Standard (7 täglich / 4 wöchentlich / 6 monatlich) bzw. Coolify-Vorgabe.
5. Nach dem ersten Deploy einmal einen **Restore-Test** in einer Wegwerf-Datenbank durchführen (siehe motherhost `docs/backups-und-restore.md`).

Die Verbindungs-URL für die App hat die Form:

```text
postgres://skilldesk:<DB-PASSWORT>@<coolify-interne-db-host>:5432/skilldesk?sslmode=disable
```

Den internen Hostnamen (bzw. die von Coolify angebotene „Internal Database URL“) beim Anlegen der App in die Variable `DATABASE_URL` übernehmen. Falls die DB-Ressource und die App im selben Coolify-Projekt/Netz liegen, funktioniert der interne Dienstname; andernfalls die interne URL aus Coolify kopieren.

## 4. App in Coolify anlegen

1. Projekt → **+ New** → **Application** → Git-Repository verbinden.
2. **Build Pack:** `Dockerfile` (Datei im Repo-Root). Kein Nixpacks.
3. **Port:** `3000`.
4. **Domain:** `https://skilldesk.deine-domain.ch` (Traefik + Let's Encrypt; ggf. Cloudflare-Proxy davor).
5. **Healthcheck:** Pfad `/api/health`, Methode `GET`, erwarteter Status `200`, Intervall 30 s, Timeout 5 s, Startperiode 30 s. (Das Dockerfile bringt zusätzlich einen `HEALTHCHECK` mit `fetch` mit.)
6. **Migrationen:** Das Dockerfile startet mit `node scripts/migrate.mjs && exec node server.js`; Migrationen laufen also bei jedem Container-Start idempotent und advisory-lock-geschützt, bevor der Server healthy wird. Ein Pre-Deployment-Command ist nicht erforderlich (kann optional auf `node scripts/migrate.mjs` gesetzt werden).
7. **Post-Deployment-Command:** leer lassen (das Laden des Katalogs und das Training erfolgen bewusst über die Konsole, damit der Start schnell und idempotent bleibt).
8. **Restart-Policy:** `unless-stopped`.
9. **Ressourcen:** 2 CPUs, 2 GB RAM; Log-Rotation in Coolify/Docker aktivieren.

### Umgebungsvariablen (jede genau einmal anlegen!)

| Variable | Wert / Hinweis |
| --- | --- |
| `DATABASE_URL` | Interne Postgres-URL der `skilldesk-db` |
| `AUTH_SECRET` | `openssl rand -base64 48` – geheim halten; Rotation loggt alle Konsolen-Sessions aus |
| `APP_URL` | `https://skilldesk.deine-domain.ch` (aktiviert Secure-Cookies + `__Host-`-Präfix) |
| `CRON_SECRET` | `openssl rand -base64 32` – für `/api/cron/maintenance` |
| `SETUP_MODE` | `true` (nur für die Ersteinrichtung; danach optional auf `false`) |
| `SETUP_WINDOW_MINUTES` | `60` (oder gewünschtes Fenster) |
| `ACTIVITY_RETENTION_DAYS` | `90` |
| `AUTO_RETRAIN` | `true` |
| `AUTO_RETRAIN_FEEDBACK_THRESHOLD` | `25` |
| `DATABASE_POOL_MAX` | `10` (optional) |
| `NODE_ENV` | wird im Image bereits auf `production` gesetzt – nicht überschreiben |
| `PORT` | wird im Image auf `3000` gesetzt – nicht überschreiben |

> **Keine Duplikate:** In Coolify jede Variable nur einmal anlegen. Nach Änderungen an Env-Variablen die App neu deployen – ein `UPDATE` ohne Redeploy ändert nichts im laufenden Container.

Keine Secrets in Client-Variablen (`NEXT_PUBLIC_*`) ablegen; SkillDesk benötigt keine.

## 5. Erster Deploy & Ersteinrichtung

1. **Deploy starten.** Der Build läuft im Dockerfile (deps → build → runner). Prüfe im Deployment-Log, dass `next build` erfolgreich war.
2. **Migrationen:** laufen automatisch beim Container-Start (Dockerfile-CMD) und stehen im Deployment-Log (`Migrationen angewandt: 0000_init.sql, 0001_source_attribution.sql` bzw. `Datenbank ist aktuell`). Manuell nachholen (falls je nötig):
   ```sh
   docker exec <skilldesk-container> node scripts/migrate.mjs
   ```
3. **Healthcheck prüfen:**
   ```sh
   curl -fsS https://skilldesk.deine-domain.ch/api/health
   # {"status":"ok","service":"skilldesk","database":"ok","skills":0,"model":null,...}
   ```
4. **Einrichtung:** `https://skilldesk.deine-domain.ch/` öffnen → Weiterleitung nach `/setup`. Innerhalb des Fensters Admin-Konto anlegen (Name, E-Mail, Passwort ≥ 10 Zeichen).
   - Das Fenster startet beim ersten Aufruf von `/setup` und ist danach dauerhaft geschlossen, sobald ein Benutzer existiert.
   - Alternativ per CLI im Container: `npm run user:create -- --email … --password '…' --name '…'` (im Runner-Image sind jedoch keine Dev-Scripts enthalten; nutze dann die Konsole oder ein lokales `npm run user:create` gegen die DB-URL – besser: `/setup`).
5. **Bibliothek laden:** Konsole → **Bibliothek**. Bei leerer Bibliothek erscheint „Katalog jetzt laden“. Der Import schreibt 952 Skills (916 GitHub + 36 Originale), idempotent, Dauer ~5–10 s. Alternativ `npm run catalog:sync` lokal und Deploy – der Katalog ist im Image enthalten.
6. **Decision-Modell trainieren:** Konsole → **Decision-Modell** → „Decision-Modell trainieren“. Bei ~950 Skills dauert das ca. 1–2 Minuten; der Fortschritt (Phase, Live-Refresh alle 3 s) erscheint automatisch. Das Modell wird atomar aktiviert.
7. **API-Key erstellen:** Konsole → **API-Keys** → Name + Scopes (`route`, `search`, `read` für Agenten) → Key kopieren und im Agenten/Secret-Store hinterlegen.
8. **Smoke-Test von aussen:**
   ```sh
   export SKILLDESK_URL="https://skilldesk.deine-domain.ch"
   export SKILLDESK_API_KEY="sd_live_…"
   skilldesk route "Godot 4 Gegner reagiert nicht auf Sichtkontakt" --no-content
   ```
9. Optional `SETUP_MODE=false` setzen und neu deployen, damit `/setup` dauerhaft deaktiviert bleibt (bei vorhandenen Benutzern ist es ohnehin wirkungslos).

## 6. Cron: Wartung & Auto-Retraining

Coolify → App → **Scheduled Tasks** (oder systemd-Timer auf der VPS):

| Feld | Wert |
| --- | --- |
| Name | `skilldesk-maintenance` |
| Zeitplan | `30 3 * * *` (täglich 03:30 UTC; nach den DB-Backups) |
| Befehl | `curl -fsS -H "Authorization: Bearer $CRON_SECRET" "$APP_URL/api/cron/maintenance"` |
| Timeout | mindestens 300 s (falls Auto-Retrain ausgelöst wird, läuft das Training ~60 s) |

Der Endpunkt:

- löscht `route_events` älter als `ACTIVITY_RETENTION_DAYS`,
- prüft, ob seit Aktivierung des Modells mindestens `AUTO_RETRAIN_FEEDBACK_THRESHOLD` Feedback-Events eingegangen sind, und trainiert ggf. automatisch,
- schreibt das Ergebnis nach `app_state.last_maintenance`.

Manueller Test:

```sh
curl -sS -H "Authorization: Bearer $CRON_SECRET" "$APP_URL/api/cron/maintenance" | jq
```

Ohne `jq` einfach die JSON-Antwort lesen. Bei falschem Secret: `401`. Der Endpunkt akzeptiert `GET` und `POST`.

> **Hinweis:** Der Auto-Retrain läuft im Cron-Request. Damit Coolify/Traefik den Request nicht vorher abbricht, das Task-Timeout ausreichend hoch setzen (≥ 300 s). Alternativ `AUTO_RETRAIN=false` setzen und das Training manuell in der Konsole anstossen.

## 7. Backups, Restore & Monitoring

- **Datenbank:** tägliche Coolify-S3-Dumps der `skilldesk-db`; Aufbewahrung und Restore gemäss motherhost-Backup-Doku. Der Katalog ist zusätzlich vollständig über Git (`content/`, `catalog/`) reproduzierbar.
- **Volume:** Postgres-Volume wird von Coolify mitgesichert; keine weiteren persistenten App-Volumes nötig (die App ist zustandslos, Inhalte liegen in der DB).
- **Monitoring:**
  - Externer Uptime-Check (Uptime Kuma oder motherhost-Uptime) auf `GET https://skilldesk.deine-domain.ch/api/health` mit Keyword `"status":"ok"`.
  - Optional Alarm auf `model = null` oder wiederholt `database != ok`.
  - Coolify-Container-Metriken beobachten (RAM während Training).
- **Logs:** strukturierte Fehlerlogs (`console.error` mit Kontext, ohne Secrets) landen im Container-Log; Rotation in Coolify/Docker aktivieren. Keine `.env`-Inhalte oder API-Keys loggen.
- **Modellversionen:** alte Modelle bleiben in `models` als `archived` erhalten (Historie in der Konsole). Bei Bedarf können alte `archived`-Zeilen mit grossem `artifact` später archiviert/gelöscht werden; aktuell ist das nicht nötig.

## 8. Updates & Neue Katalogstände

### App-Update

1. Code pushen → Coolify deployt automatisch (GitHub App) oder manuell „Deploy“.
2. Migrationen laufen automatisch beim Start des neuen Containers (Dockerfile-CMD). Falls ein Deploy vor dem Healthcheck abbricht, im Deployment-Log prüfen oder manuell nachholen:
   ```sh
   docker exec <skilldesk-container> node scripts/migrate.mjs
   ```
3. Healthcheck und Kernflow prüfen (Login, Playground-Route, `/api/health`).

### Katalog-Update (GitHub)

```sh
npm run catalog:sync -- --refresh --dry-run   # Vorschau: Quellen, Anzahl, Übersprunggründe
npm run catalog:sync -- --refresh             # content/catalog, manifest, attribution aktualisieren
npm run typecheck && npm run lint && npm run build
git add content/catalog catalog && git commit -m "chore(catalog): sync GitHub skills" && git push
```

Nach dem Deploy: Konsole → Bibliothek → **Katalog aktualisieren** (Import geänderter/neuer Skills), danach Decision-Modell neu trainieren (Konsole oder `POST /api/v1/models/train`). Bereits laufende Agents können weiter routen; das Modell zeigt bis zum Retraining `stale`.

### Decision-Modell neu trainieren

- **Konsole:** Decision-Modell → „Decision-Modell trainieren“ (Hintergrund, Live-Fortschritt).
- **CLI/API:** `skilldesk train` bzw. `POST /api/v1/models/train` (benötigt Key mit Scope `manage`, synchron, ~1–2 Min.).
- **Cron:** automatisch ab Schwellwert neuer Feedback-Events.

Nach dem Training: `/api/v1/models` prüfen (`stale: false`), Playground-Stichprobe, bei Regressionen die Modellhistorie in der Konsole vergleichen.

## 9. Alternative: Docker Compose auf der VPS

Falls die App zunächst ohne Coolify betrieben werden soll:

```sh
cp .env.example .env
# In .env setzen: POSTGRES_PASSWORD, AUTH_SECRET, APP_URL, CRON_SECRET
docker compose up -d --build
docker compose logs -f app
```

- Die App führt beim Start automatisch `node scripts/migrate.mjs` aus (advisory-lock-geschützt) und startet dann `server.js`.
- Der Stack ist gehärtet: `read_only: true`, `tmpfs` für `/tmp` und `/app/.next/cache`, `cap_drop: ALL`, `no-new-privileges`, kein Postgres-Port nach aussen, getrennte Netze (`backend` intern, `edge` für den Proxy).
- Für TLS/Reverse-Proxy entweder Coolify/Traefik davorsetzen oder Cloudflare Tunnel; Port `APP_PORT` (Default 3000) nicht ungeschützt ins Internet stellen.
- Backups: `docker compose exec db pg_dump -U skilldesk skilldesk | gzip > backup.sql.gz` per Cron und Offsite-Kopie (S3), Restore regelmässig testen.

## 10. Troubleshooting

| Symptom | Ursache / Lösung |
| --- | --- |
| Deploy startet, Domain liefert 502 | Healthcheck/Port prüfen: App muss auf `0.0.0.0:3000` lauschen (`HOSTNAME`/`PORT` nicht überschreiben). Logs: `DATABASE_URL` falsch oder DB noch nicht bereit. |
| `/api/health` → 503 `database: error` | Falsche `DATABASE_URL`, DB-Ressource gestoppt oder Netzwerk nicht verbunden. Interne URL aus Coolify übernehmen; DB-Status prüfen. |
| Login schlägt fehl, Cookie wird nicht gesetzt | `APP_URL` muss mit `https://` beginnen (Secure-Cookie). Bei Test über `http://` lokal `APP_URL=http://localhost:3000` setzen oder `COOKIE_SECURE=false`. |
| `/setup` zeigt „Fenster geschlossen“ | Fenster abgelaufen oder `SETUP_MODE=false`. Benutzer per `user:create` anlegen oder DB zurücksetzen (nur bei frischer Instanz). |
| Konsole zeigt „Katalog leer“ | In der Bibliothek „Katalog jetzt laden“ klicken. Fehlt `content/` im Container? Dockerfile kopiert `/app/content`; Deployment-Logs prüfen. |
| Entscheidungsmodell „veraltet“ | Normal nach Skill-Import/Update. In der Konsole neu trainieren; währenddessen routen neue Skills per Retrieval. |
| Training schlägt fehl („Es konnten keine Kandidatenlisten …“) | Zu wenige aktive Skills (< 2) oder alle archiviert. Bibliothek prüfen; Fehlermeldung im Trainingslauf (Konsole → Decision-Modell) lesen. |
| Trainings-Request bricht nach 60 s ab | Reverse-Proxy-Timeout (Traefik/Cloudflare) oder API-Aufruf mit zu kleinem Client-Timeout. Im UI läuft das Training im Hintergrund; für API/CLI Timeout ≥ 180 s setzen. |
| Cron liefert 401 | `Authorization: Bearer $CRON_SECRET` fehlt/falsch; nicht den API-Key verwenden. |
| Rate-Limits greifen zu früh | Limit pro Key in der Konsole erhöhen (60–1'200/Min.) oder zusätzlich Cloudflare Rate Limiting nutzen. Der Limiter ist pro Prozess (eine App-Instanz). |
| Auto-Retrain läuft nicht | `AUTO_RETRAIN=false`? Schwelle noch nicht erreicht? Läuft bereits ein Training? Antwort von `/api/cron/maintenance` zeigt `autoRetrain.reason`. |
| Neue Skills werden nicht gefunden | Katalog-Import in der Konsole ausgeführt? Bibliothek-Revision gestiegen? Modell neu trainieren, damit der Klassifikator sie kennt. |

## 11. Sicherheits-Checkliste für den Betrieb

- [ ] `AUTH_SECRET` und `CRON_SECRET` zufällig, ≥ 32 Bytes, nur in Coolify.
- [ ] Postgres nicht öffentlich; eigenes Volume; tägliche S3-Backups; Restore getestet.
- [ ] `/setup` nach der Einrichtung nicht mehr erreichbar (`SETUP_MODE=false` oder Benutzer vorhanden).
- [ ] Admin-Passwort ≥ 10 Zeichen, im Passwortmanager; keine Seed-Defaults in Produktion.
- [ ] API-Keys mit minimalen Scopes; Ingest/Manage nur für Admin-Tools; Widerruf bei Verdacht.
- [ ] Cloudflare/Traefik: TLS, HSTS, Rate-Limit, ggf. WAF; App bleibt nur über HTTPS erreichbar.
- [ ] Container: non-root (`nextjs`, UID 1001), keine zusätzlichen Capabilities, kein Docker-Socket, kein Host-Netz.
- [ ] Monitoring extern auf `/api/health`; Alarm bei 503.
- [ ] Regelmässige Updates: Basis-Image (`node:22-alpine`), npm-Abhängigkeiten, Coolify/Traefik.
- [ ] Keine Secrets in Logs, Tickets oder Chatverläufen; `.env` nie in Tool-Ausgaben lesen.
