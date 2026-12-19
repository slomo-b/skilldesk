---
name: Fine-Tuning Decision
slug: fine-tuning-decision
category: AI & Agents
summary: "Nüchtern entscheiden, ob Fine-Tuning, Few-Shot-Prompting, Retrieval oder ein kleineres Spezialmodell die richtige Lösung für ein KI-Problem ist."
whenToUse: "Wenn ein Modell bei einer wiederkehrenden Aufgabe nicht zuverlässig genug arbeitet und Trainingsdaten vorhanden sind oder beschafft werden könnten."
whenNotToUse: "Für einmalige Aufgaben, sich schnell änderndes Wissen oder wenn die Anforderungen noch nicht klar gemessen sind."
tags: [fine-tuning, llm, decision, training, model-selection]
tools: [openai, huggingface, pytorch, llm]
triggers:
  - "Sollen wir ein Modell fine-tunen?"
  - "Fine-Tuning oder RAG – was lohnt sich?"
  - "Unser Modell befolgt das Ausgabeformat nicht"
  - "Kleines Modell für Klassifikation trainieren"
  - "Decide between prompting, RAG and fine-tuning"
examples:
  - task: "Unser LLM extrahiert Bestellnummern, ignoriert aber oft das JSON-Schema"
    context: "10.000 Beispiele vorhanden, Schema ändert sich selten, Latenz wichtig"
  - task: "Should we fine-tune a model for German customer support classification?"
    context: "8.000 Tickets, 25 Kategorien, Datenschutz schränkt externe Anbieter ein"
  - task: "Wie bekommen wir einen spezifischen Schreibstil zuverlässig hin?"
    context: "Marketing-Texte, 300 Beispiele, Stil soll langfristig stabil bleiben"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Fine-Tuning Decision

## Entscheidungsrahmen

Prüfe die Alternativen in dieser Reihenfolge – von günstig und flexibel zu teuer und starr:

1. **Prompting und strukturierte Ausgabe:** Klarere Instruktionen, Beispiele, JSON-Schema/Zod-Validierung mit Retry. Löst viele Format- und Stilprobleme ohne Training.
2. **Retrieval (RAG):** Wenn Wissen fehlt, häufig wechselt oder belegt werden muss. Fine-Tuning ist kein guter Wissensspeicher.
3. **Klassisches ML / kleines Modell:** Für Klassifikation, Ranking oder Extraktion mit klaren Labels und vielen Daten ist ein kleines Modell (z. B. logistische Regression, Gradient Boosting, kleines Transformer-Modell) oft schneller, günstiger und erklärbarer.
4. **Fine-Tuning eines LLM:** Sinnvoll bei stabilem Aufgabenformat, viel konsistenten Beispielen (typisch hunderte bis tausende), wiederholter Nutzung und messbarem Nutzen bei Latenz, Kosten oder Qualität. Nicht sinnvoll bei seltenen Aufgaben oder schnell wechselnden Fakten.

## Prüfpunkte

- **Datenqualität:** Label-Konsistenz, Abdeckung von Randfällen, Datenschutz und Lizenz. Schlechte Daten werden durch Training nicht besser.
- **Evaluation:** Vorher eine Baseline mit Prompting/RAG messen. Ohne Evaluationsset ist der Nutzen eines Trainings nicht belegbar.
- **Betrieb:** Trainingsaufwand, Versionierung, Drift, Rückfall auf Basismodell, Kosten pro Anfrage.

## Ausgabe

- Empfehlung mit klarer Begründung und verworfener Alternative.
- Ist-/Soll-Werte für Qualität, Latenz und Kosten.
- Daten- und Evaluationsplan.
- Falls Fine-Tuning sinnvoll ist: konkretes Vorgehen (Basismodell, Datenformat, Trainings-/Validierungssplit, Erfolgskriterien).
