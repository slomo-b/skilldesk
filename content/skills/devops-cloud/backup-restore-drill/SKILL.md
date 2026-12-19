---
name: Backup & Restore Drill
slug: backup-restore-drill
category: DevOps & Cloud
summary: "Backups nicht nur einrichten, sondern wiederherstellen: Umfang, Aufbewahrung, Offsite-Kopie und ein konkreter Restore-Test mit Nachweis."
whenToUse: "Wenn Datenbanken oder App-Daten gesichert werden sollen, ein Backup-Konzept geprüft wird oder die Wiederherstellung regelmässig getestet werden muss."
whenNotToUse: "Für reine Datei-Kopien ohne Wiederherstellungsbedarf oder für die erste Einrichtung eines noch nicht existierenden Systems."
tags: [backup, restore, disaster-recovery, postgres, s3]
tools: [postgres, pg_dump, restic, s3, docker]
triggers:
  - "Backup-Konzept für unsere Postgres-Datenbank"
  - "Restore-Test durchführen"
  - "Wie oft und wohin sollen wir sichern?"
  - "Backup ist vorhanden, aber Wiederherstellung unklar"
  - "Plan a backup and restore drill"
examples:
  - task: "Plane Backup und Restore-Test für unsere Coolify-Postgres-Datenbank"
    context: "Tägliche Dumps nach S3, VPS mit 150 GB, RPO 24h, RTO 2h"
  - task: "We have backups but have never tested a restore"
    context: "Docker-Volume und pg_dump, Produktion darf nicht beeinträchtigt werden"
  - task: "Wie prüfe ich, ob ein Datenbank-Dump vollständig ist?"
    context: "Postgres 17, grosser Dump, komprimiert"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Backup & Restore Drill

## Konzept

1. **Schutzziele:** RPO (maximal akzeptabler Datenverlust) und RTO (maximal akzeptable Wiederherstellungszeit) festlegen. Daraus Frequenz, Aufbewahrung und Testaufwand ableiten.
2. **Was gesichert wird:** Datenbank (konsistenter Dump), persistente Volumes, Konfiguration und Secrets (verschlüsselt, getrennt), Container-Images bzw. Repo-Commit. Nicht gesichert werden müssen reproduzierbare Build-Artefakte.
3. **3-2-1-Regel:** Mindestens drei Kopien, zwei verschiedene Medien, eine Offsite-Kopie (z. B. S3 Object Storage). Versionierung und Schutz vor Löschen durch den Produktiv-Account.
4. **Aufbewahrung:** Täglich 7, wöchentlich 4, monatlich 6 (oder passend zu RPO/RTO). Alte Backups automatisch ausdünnen, aber nie das letzte erfolgreiche löschen.

## Restore-Test

1. **Isoliert wiederherstellen:** Neue Datenbank/Instanz in einem separaten Container oder Namespace, niemals „über“ die Produktion. Keine produktiven Zugangsdaten in Testskripten.
2. **Ablauf dokumentieren:** Exakte Befehle vom Download über Integritätsprüfung (Checksumme) und Dekomprimierung bis zum Import.
3. **Vollständigkeit prüfen:** Migrationstand, Zeilenzahlen zentraler Tabellen, Stichproben, Anwendung startet und Kernflow funktioniert (Login, Lesen, Schreiben).
4. **Zeit messen:** Tatsächliche Wiederherstellungsdauer mit RTO vergleichen und Engpässe notieren.
5. **Nachbereiten:** Ergebnis mit Datum, Backup-ID, Dauer und Abweichungen protokollieren. Fehler im Runbook oder in der Automatisierung sofort beheben.

## Ausgabe

- Backup-Plan mit Quelle, Ziel, Frequenz, Aufbewahrung und Verschlüsselung.
- Konkrete Befehle für Dump und isolierten Restore.
- Prüfliste für Vollständigkeit und Funktion.
- Offene Risiken (z. B. ungetestete Secrets, fehlende Offsite-Kopie).
