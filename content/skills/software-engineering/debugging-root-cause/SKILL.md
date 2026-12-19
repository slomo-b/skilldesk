---
name: Root-Cause Debugging
slug: debugging-root-cause
category: Software Engineering
summary: "Fehler reproduzierbar machen, Hypothesen widerlegen und die Ursache beheben, statt Symptome zu kaschieren."
whenToUse: "Bei Bugs, Exceptions, Crashes, hängenden Prozessen oder unerwartetem Verhalten, wenn die Ursache noch unklar ist."
whenNotToUse: "Wenn der Fehler bereits eindeutig lokalisiert ist und nur noch ein bekannter Fix umgesetzt werden muss."
tags: [debugging, troubleshooting, bugfix, root-cause]
tools: [logs, debugger, git-bisect]
triggers:
  - "Der Fehler tritt nur manchmal auf"
  - "Die App stürzt mit einem Fehler ab"
  - "Warum schlägt dieser Test fehl?"
  - "Debugging: etwas funktioniert nicht wie erwartet"
  - "Ich bekomme eine Exception, finde die Ursache aber nicht"
examples:
  - task: "Die Checkout-Seite zeigt bei manchen Nutzern einen 500er"
    context: "Next.js 16, Postgres, Fehler seit dem letzten Release, keine reproduzierbare Eingabe"
  - task: "Debug why the background worker stops processing jobs"
    context: "Node.js Worker mit Postgres-Queue, bleibt nach etwa 30 Minuten stehen"
  - task: "Ein Test ist grün, der andere schlägt mit Zeitüberschreitung fehl"
    context: "Vitest, asynchroner Datenbanktest"
riskLevel: low
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Root-Cause Debugging

## Vorgehen

1. **Symptom präzisieren:** Erwartetes Verhalten, tatsächliches Verhalten, Fehlermeldung, Zeitpunkt und Umgebung sammeln. Unklare Angaben zuerst nachfragen.
2. **Reproduktion:** Den kleinsten reproduzierbaren Fall beschreiben oder herstellen. Wenn keine Reproduktion möglich ist, Eingrenzung über Logs, Traces, Zeitfenster und betroffene Entitäten planen.
3. **Hypothesen bilden:** Drei bis fünf plausible Ursachen nach Wahrscheinlichkeit ordnen. Jede Hypothese braucht einen konkreten Test, der sie widerlegen kann.
4. **Gezielt prüfen:** Pro Schritt genau eine Hypothese testen und Ergebnis festhalten. Keine mehrfachen Änderungen gleichzeitig.
5. **Ursache belegen:** Erkläre die vollständige Kausalkette vom Auslöser bis zum sichtbaren Symptom.
6. **Fix und Absicherung:** Minimalen Fix vorschlagen, passenden Regressionstest ergänzen und ähnliche Stellen im Code prüfen.

## Ausgabe

- **Kurzfassung:** Was ist passiert, warum, was ist der Fix.
- **Evidenz:** Relevante Logzeilen, Datei/Zeile oder Messwerte.
- **Nächste Schritte:** Konkrete Befehle oder Codeänderungen in sinnvoller Reihenfolge.
- **Prävention:** Eine kleine Massnahme, die denselben Fehlertyp künftig verhindert.

Wenn entscheidende Informationen fehlen, liste maximal drei gezielte Fragen und nenne parallel die wahrscheinlichste Arbeitshypothese. Speichere keine Secrets in Logs oder Antworten.
