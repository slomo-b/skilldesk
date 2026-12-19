export interface DemoPreview {
  demo: true;
  task: string;
  decision: "routed" | "review" | "no_match";
  confidence: number;
  reason: string;
  skill: {
    slug: string;
    name: string;
    taskType: string;
    domain: string;
    summary: string;
    qualityScore: number;
    feedbackCount: number;
  } | null;
  alternatives: Array<{ slug: string; name: string; taskType: string; domain: string; confidence: number }>;
  signals: { mode: string; matchedFields: string[]; matchedConcepts: string[]; candidatesEvaluated: number };
  timings: { retrievalMs: number; decisionMs: number; totalMs: number };
  warnings: string[];
}
