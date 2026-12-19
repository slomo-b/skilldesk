# Decision-Modell: SkillRank

Stand: Dezember 2026 · Implementierung: [`src/lib/model/`](../src/lib/model) · Training: [`scripts/train.ts`](../scripts/train.ts)

## 1. Ziel und Randbedingungen

SkillDesk soll für eine Aufgabe in natürlicher Sprache (Deutsch oder Englisch) den passenden Skill aus einer grossen Bibliothek auswählen – **lokal auf der VPS**, ohne externen LLM-Aufruf, in Millisekunden und mit nachvollziehbarer Konfidenz. Das Modell ist deshalb bewusst klein und deterministisch:

- **Kein generatives Modell**, sondern ein Klassifikator plus Reranker.
- **Reine TypeScript-Implementierung** (Float32Array/TypedArrays), kein Python, keine GPU, keine zusätzliche Laufzeit.
- **Persistenz als JSONB** in `models.artifact`, atomar aktiviert, versioniert und mit Metriken in `training_runs`.
- **Reproduzierbar:** fester Seed, deterministische Datenaufteilung; gleiche Bibliothek + gleiches Feedback → gleiches Modellverhalten.

## 2. Pipeline

```text
Task (+ Kontext)
   │
   ├─► Query-Analyse ── Tokens, Stems, Konzepte, expandierte Terme
   │
   ├─► Kandidatenretrieval (Postgres): FTS(ts_rank) ∪ Trigramm(Name) ∪ Popularität
   │         + Top-8-Klassen des Intent-Klassifikators
   │
   ├─► Feature-Extraktion pro Kandidat (12 Features)
   │
   ├─► Listenwise MLP-Reranker (12 → 16 → 1) → Softmax(logits / Temperatur)
   │
   └─► Gated Ensemble mit Retrieval-Verteilung → Konfidenz → routed / review / no_match
```

## 3. Intent-Klassifikator

**Typ:** Lineares Softmax-Modell über gehashte, L2-normalisierte Feature-Vektoren (FastText-artig, jedoch ohne Embedding-Tabelle).

**Feature-Hashing** ([`features.ts`](../src/lib/model/features.ts), Dimension `TEXT_DIM = 2048`, signed hashing mit FNV-1a):

| Feature | Gewicht | Zweck |
| --- | ---: | --- |
| Wort-Unigramm (`w:token`) | 1.0 (tf-gedämpft) | exakte Begriffe, Produktnamen |
| Stem (`s:stem`) | 0.55 | Morphologie (z. B. `reviewing`/`review`) |
| Bigramm (`b:tok1_tok2`) | 0.45 | Phrasen wie „code review“, „game ai“ |
| Zeichen-3-Gramme des gepolsterten Tokens (`c:…`) | 0.22 | Tippfehler, Komposita, Flexion, deutsche/englische Schreibweisen |
| Konzept-Tag (`k:concept`) | 0.8 | domänenübergreifende Intentionen (23 Konzeptgruppen) |

Eingaben werden auf 1 500 Zeichen / 48 Tokens begrenzt; das hält die Feature-Vektoren (Ø ~60–100 aktive Features) und die Trainingszeit auch bei ~1 000 Klassen klein.

**Training** ([`classifier.ts`](../src/lib/model/classifier.ts)):

- Sparse-Update mit AdaGrad, Lernrate 0.38 mit Decay, L2 2e-5, Cross-Entropy.
- Epochen: 26 (≤ 60 Klassen), 18 (≤ 100), 12 (≤ 150), 8 (≤ 300), 5 (> 300).
- Gewichtung: positives Feedback zählt doppelt (`weight = 2`).

## 4. Trainingsdaten

Pro aktivem Skill werden synthetische Beispiele erzeugt ([`trainer.ts`](../src/lib/model/trainer.ts)):

1. **Echte Formulierungen:** `triggers`, `examples[].task` (+ `context`).
2. **Deskriptive Texte:** `name: summary`, `summary`, `whenToUse` (gekürzt), `trigger + tags`.

Regeln:

- Deduplizierung nach normalisiertem Text; Kürzung auf max. 18 Beispiele pro Skill (bei > 150 Klassen 9, bei > 300 Klassen 7).
- **Stratifizierter Holdout:** 20 % (mind. 1, bei grossen Bibliotheken 1 pro Skill), bevorzugt echte Formulierungen. Holdout wird nie trainiert.
- **Positives Feedback** aus `route_events` (`helpful` mit gewähltem Skill, `wrong_skill` mit `correctSkillId`) kommt als zusätzliches Beispiel mit Gewicht 2 hinzu (max. 1 200 Ereignisse, dedupliziert).
- **Stratifizierte Kappung:** Bei grossen Bibliotheken werden die Trainingsbeispiele per Round-Robin über alle Klassen begrenzt (bei 952 Klassen auf 2 600). Innerhalb jeder Klasse stehen Feedback- und echte Trigger-/Beispielsätze zuerst – so erhält jede Klasse mindestens ein aussagekräftiges Beispiel.

## 5. Listenwise Reranker

**Architektur:** Gemeinsames MLP mit Eingabe 12 → Hidden 16 (tanh) → 1 Logit; über alle Kandidaten einer Aufgabe wird eine Softmax-Verteilung gebildet und die Log-Likelihood des wahren Skills maximiert ([`ranker.ts`](../src/lib/model/ranker.ts)).

**Kandidatenlisten im Training:** Hybridsuche über einen Inverted-Index der Metadaten-Stems (max. 22–28 Kandidaten, Top 8 nach Retrieval) plus Top-6-Klassen des Klassifikators plus wahrem Skill. Dadurch sieht der Reranker genau die Art von Kandidaten, die auch im Betrieb entstehen – inklusive Verwechslungen.

**Feature-Vektor** ([`compiled.ts`](../src/lib/model/compiled.ts), `buildCandidateFeatures`):

| # | Feature | Quelle | Intuition |
| ---: | --- | --- | --- |
| 0 | `lexicalScore` | Gewichtete Feldtreffer (Name 3.4, Summary 2.3, Trigger 2.15, Tags/Tools 1.35, Content 0.45) | Wortüberlappung |
| 1 | `triggerScore` | Treffer in Triggern/Beispielen inkl. Konzept-Expansionen | Passende Aufgabenformulierung |
| 2 | `conceptScore` | 0.65 × Konzeptabdeckung + 0.35 × expandierte Treffer | Semantische Nähe trotz anderer Wörter |
| 3 | `fuzzyScore` | Trigramm-Dice pro Token, exakte Treffer = 1 | Tippfehler/ Flexion |
| 4 | `tagToolScore` | Treffer in Tags, Tools, Kategorie | Technologie-/Domänenpassung |
| 5 | `nameScore` | Name-Treffer + Exact-Name-Bonus | Skills, die die Aufgabe im Namen tragen |
| 6 | `classifierProbability` | Weichmax-Wahrscheinlichkeit der Intent-Klasse | gelernte Semantik |
| 7 | `classifierRankScore` | `1 / (1 + Rang)` der Klasse | Robustheit bei flacher Verteilung |
| 8 | `retrievalRankScore` | `1 / (1 + (RetrievalRang − 1))` | Qualität im Hybridranking |
| 9 | `priorQuality` | `(positiv + 2) / (positiv + negativ + 4)` | Feedback-Qualität (Bayes-glättet) |
| 10 | `popularity` | `min(1, log1p(routeCount) / log1p(50))` | moderate Popularität, sättigend |
| 11 | `exactName` | 1, wenn der normalisierte Query den Skill-Namen enthält | präzise Nennung |

**Training:** 90 Epochen (60 bei > 150 Klassen, 40 bei > 300), Adam (β1 0.9, β2 0.999), Lernrate 0.02 mit Decay, L2 1e-4, deterministischer Seed. Die Kandidatenliste wird mit Gewicht 1 (synthetisch) bzw. 2 (Feedback) gewichtet.

**Kalibrierung:** Die Temperatur `T ∈ [0.40, 3.00]` (Schritt 0.05) wird auf dem Holdout minimiert (NLL). Sie wird im Artefakt gespeichert und bei der Softmax im Betrieb verwendet.

## 6. Gated Ensemble im Betrieb

Ein Klassifikator mit fast 1 000 Klassen wird bei **fremdformulierten Aufgaben** (z. B. deutsche Umlaute/Begriffe, die in englischen Skill-Metadaten nicht vorkommen) schnell flach. Ein reines MLP-Reranking würde dann dazu neigen, Kandidaten mit hoher – aber bedeutungsloser – Klassenwahrscheinlichkeit zu bevorzugen. Deshalb wird die Modellverteilung mit der Retrieval-Verteilung überblendet:

```text
maxClassProb = max_c classifierProbability(c)
α = clamp((maxClassProb − 0.03) / 0.15, 0, 1)        # 0 bei ≤ 3 %, 1 ab ≥ 18 %
p_final(k) = α · p_model(k) + (1 − α) · p_retrieval(k)
p_retrieval = softmax(retrievalScore / 0.07) über alle Kandidaten
```

- **α ≥ 0.25:** Modus `decision_model`; Top-Wahrscheinlichkeit ist die Konfidenz.
- **α < 0.25:** Modus `retrieval`; die Top-Konfidenz kommt aus der transparenten Heuristik `min(0.97, 0.12 + 0.86 × retrievalScore)`; die Reihenfolge bleibt die Fusion.
- Kandidaten, die dem Modell unbekannt sind (nach Bibliotheksänderung), erhalten `p_model = 0` und werden nur über `(1 − α) · p_retrieval` berücksichtigt. Das Modell wird in der API als `stale` markiert und die Konsole empfiehlt ein Retraining.

**Schwellen:** `route = 0.45`, `review = 0.22` (im Artefakt gespeichert). `decision = routed`, wenn `confidence ≥ 0.45`; `review`, wenn `≥ 0.22`; sonst `no_match` (Skill `null`, Alternativen bleiben einsehbar).

## 7. Validierungsmetriken (Referenzlauf, 952 Skills)

| Metrik | Wert | Bedeutung |
| --- | ---: | --- |
| Validierungsbeispiele | 892 | 1 Holdout pro Skill |
| **Top-1** | **96,5 %** | Finales Reranking trifft den erwarteten Skill |
| **Top-3** | **99,2 %** | Erwarteter Skill unter den Top 3 |
| **MRR** | **0,979** | Mittlerer reziproker Rang |
| **LogLoss** | **0,127** | Kalibrierte Verteilung (niedriger = besser) |
| Klassifikator Top-1 | 56,8 % | Nur Intent-Klassifikator, ohne Retrieval-Features |
| Klassifikator MRR | 0,636 | … |
| Temperatur | 0,9 | kalibriert |
| Ø Kandidaten | 8,0 | pro Trainingsbeispiel |
| Trainingsdauer | ca. 60 s | 2 600 Beispiele, 5 Klassifikator-Epochen, 40 Reranker-Epochen |

Die Holdout-Aufgaben stammen aus den Skill-Metadaten (Trigger/Beispiele). Reale Nutzerformulierungen können stärker abweichen; dafür sorgen Konzept-Expansion, Fuzzy-Matching und das Gated Ensemble. Die Validierungswerte sind deshalb ein Qualitätsindikator, kein Versprechen für jede freie Formulierung.

## 8. Artefakt, Versionierung, Cache

`ModelArtifact` ([`types.ts`](../src/lib/model/types.ts)) enthält:

- `classes` (Skill-ID, Slug, Name; Reihenfolge = Klassenindex),
- `w` (2048 × C, zeilenweise, auf 5 Dezimalstellen gerundet), `b`,
- `ranker` (`w1`, `b1`, `w2`, `b2`),
- `temperature`, `thresholds`, `metrics`, `libraryRevision`, `trainedAt`, `feedbackExamples`, `trainExamples`, `version`.

Ablauf bei `trainDecisionModel`:

1. `training_runs`-Zeile (`running`) anlegen; globaler In-Memory-Lock verhindert Parallelläufe.
2. Daten laden, Split, Klassifikator trainieren, Kandidaten bauen, Reranker trainieren, Temperatur kalibrieren, validieren.
3. In einer Transaktion: bisheriges `active`-Modell auf `archived`, neues Modell mit `status = active` einfügen, Lauf auf `succeeded` setzen.
4. Fehler → Lauf `failed` mit gekürzter Meldung; der Lock wird immer freigegeben.

**Inferenz-Cache** ([`store.ts`](../src/lib/model/store.ts)): Jeder Request liest nur die leichten Metadaten des aktiven Modells. Das grosse JSONB-Artefakt (~13 MB bei 952 Klassen) wird pro Modell-ID einmal geladen und kompiliert; danach werden `CompiledModel` und `Row` aus dem Speicher bedient. Das reduziert die Latenz pro Route um mehrere Hundert Millisekunden.

**Grössenordnungen:** 952 Klassen × 2048 Dimensionen ≈ 1,95 Mio. Gewichte (Float32 ≈ 7,8 MB im Speicher, JSONB ≈ 13 MB). Klassifikator-Inferenz: einstellige bis ~15 ms; Reranker: < 2 ms für ~35 Kandidaten.

## 9. Feedback-Loop und Retraining

- Feedback via `POST /api/v1/feedback` oder Playground. Es ist unveränderlich und wird im `route_events`-Datensatz gespeichert.
- **Positiv** (`helpful` oder `wrong_skill` mit `correctSkillId`) → Trainingsbeispiel für den Ziel-Skill (Gewicht 2).
- **Negativ** (`not_helpful`, `wrong_skill` ohne Korrektur) senkt die `priorQuality` des gewählten Skills über die Feedback-Zähler.
- **Retraining-Auslöser:**
  - manuell in der Konsole (läuft im Hintergrund, Live-Fortschritt via Auto-Refresh),
  - `POST /api/v1/models/train` (synchron, Scope `manage`),
  - `npm run train`,
  - Cron `/api/cron/maintenance`: ab `AUTO_RETRAIN_FEEDBACK_THRESHOLD` (Default 25) neuen Feedback-Events seit Aktivierung, sofern `AUTO_RETRAIN !== "false"`.
- **Bibliothek-Revision:** Jede Skill-Änderung erhöht `app_state.library_revision`. Weicht sie von `artifact.libraryRevision` ab, gilt das Modell als `stale` (Warnung in API und Konsole), bleibt aber nutzbar.

## 10. Grenzen und Weiterentwicklung

- **Kein Weltwissen:** Das Modell wählt nur aus vorhandenen Skills aus. Fehlt ein passender Skill, ist `no_match` oder `review` die korrekte Antwort.
- **Holdout-Optimismus:** Synthetische Holdouts unterschätzen die Varianz realer Nutzerformulierungen. Wer eine eigene Evaluationsmenge mit echten Aufgaben hat, kann sie über `evaluateQueries()` in [`trainer.ts`](../src/lib/model/trainer.ts) gegen das kompilierte Modell prüfen.
- **Skalierung:** Das Training skaliert linear mit Klassen × Beispielen. Bei > 2 000 Klassen sollte die Feature-Dimension reduziert, die Epochenzahl gesenkt oder auf ein grösseres Modell mit Embeddings umgestellt werden; die Architektur ist dafür gekapselt.
- **Konzeptliste:** Die 23 Konzeptgruppen sind handkuratiert. Neue Fachdomänen profitieren von zusätzlichen Konzepten in [`text.ts`](../src/lib/text.ts) (Terme + Expansions) und guten `triggers`/`tags` in den Skills.
- **Feedback-Bias:** Sehr häufige positive Bewertungen eines Skills können ihn bevorteilen; `priorQuality` ist geglättet und Popularität sättigt bei 50 Routen.
- **Sprachen:** Primär Deutsch/Englisch. Andere Sprachen werden über Zeichen-N-Gramme und die englischen Skill-Metadaten nur teilweise abgedeckt.
