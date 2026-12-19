---
name: Privacy Impact Assessment
slug: privacy-impact-assessment
category: Security & Compliance
summary: "Datenschutz-Folgenabschätzung (DSFA/DPIA) pragmatisch vorbereiten: Datenflüsse, Rechtsgrundlagen, Risiken und Schutzmassnahmen nach revDSG und DSGVO."
whenToUse: "Vor dem Launch eines Features, das personenbezogene Daten verarbeitet – besonders bei neuen Datenkategorien, Profiling, KI-Verarbeitung oder externen Dienstleistern."
whenNotToUse: "Für rein technische Sicherheitsfragen ohne Personenbezug oder als Rechtsberatung im Streitfall."
tags: [privacy, dsfa, dpia, gdpr, datenschutz, compliance]
tools: [datenfluss, risikomatrix, vertrag, loeschkonzept]
triggers:
  - "Brauchen wir eine Datenschutz-Folgenabschätzung?"
  - "Datenschutz für unser neues Feature prüfen"
  - "Personenbezogene Daten in der KI-App – was ist zu beachten?"
  - "DSGVO und revDSG Checkliste"
  - "Privacy impact assessment for this feature"
examples:
  - task: "Prüfe, ob unser KI-Chatbot mit Kundenanfragen eine DSFA braucht"
    context: "Anfragen enthalten Namen und Vertragsdaten, Verarbeitung über US-Anbieter möglich"
  - task: "Erstelle eine Datenschutz-Checkliste für unser Kundenportal"
    context: "Schweiz und EU, Login, Rechnungsdaten, Analytics-Tool"
  - task: "Wie lange dürfen wir Support-Tickets mit Personendaten aufbewahren?"
    context: "Aufbewahrungspflichten, Löschkonzept fehlt"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Privacy Impact Assessment

## Struktur einer DSFA (Art. 35 DSGVO, Art. 22 revDSG)

1. **Beschreibung der Verarbeitung:** Zweck, Datenkategorien, betroffene Personen, Mengen, Herkunft, Empfänger, Speicherdauer, eingesetzte Systeme und Dienstleister.
2. **Rechtsgrundlage und Notwendigkeit:** Einwilligung, Vertragserfüllung, berechtigtes Interesse, gesetzliche Pflicht – jeweils prüfen, ob die Verarbeitung verhältnismässig und datenminimiert ist.
3. **Datenflüsse und Drittländer:** Wo werden Daten verarbeitet, wer hat Zugriff, gibt es Übermittlungen in Drittländer und passende Garantien (Angemessenheitsbeschluss, SCC, Swiss-U.S. DPF)?
4. **Betroffenenrechte:** Auskunft, Berichtigung, Löschung, Datenübertragbarkeit, Widerspruch – technisch und organisatorisch tatsächlich umsetzbar?
5. **Risiken für Betroffene:** Missbrauch, Fehlzuordnung, Diskriminierung durch KI, Datenleck, zu lange Aufbewahrung. Wahrscheinlichkeit und Schwere bewerten.
6. **Massnahmen:** Technisch (Zugriffskontrolle, Verschlüsselung, Löschautomatik, Logging ohne Inhalte, Mandantentrennung) und organisatorisch (Schulung, Verträge, Prozesse).
7. **Restrisiko und Freigabe:** Verbleibende Risiken benennen, Zuständigkeit und Überprüfungsdatum festhalten.

## Ausgabe

- Kurze Einordnung, ob eine DSFA erforderlich ist und warum.
- Ausgefüllte Übersicht der obigen Punkte mit Annahmen und offenen Fragen.
- Risikotabelle mit Massnahmen und Priorität.
- Konkrete To-dos für Technik und Organisation.
- Klarer Hinweis, dass dies eine fachliche Vorprüfung und keine verbindliche Rechtsberatung ist.
