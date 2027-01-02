/**
 * Curated hard-negative pairs mined from evaluation confusion reports
 * (`eval-runner` reports top confusions per slice). During training the
 * confusable partner(s) of a skill are always added to the candidate pool so
 * the listwise reranker explicitly learns to separate near-duplicate skills
 * that are not exact aliases.
 *
 * Keep this list small and evidence-based: add pairs from `confusionPairs` in
 * the latest evaluation report, not from intuition.
 */
const CONFUSABLE_PAIRS: string[][] = [
  ["accelint-eval-architect", "m365-agent-evaluator"],
  ["mcp-builder", "auditing-mcp-servers-for-tool-poisoning"],
  ["mcp-builder", "ui-widget-developer"],
  ["code-review-and-quality", "security-audit"],
  ["design-taste-frontend", "frontend-design"],
  ["design-taste-frontend", "ui-ux-pro-max"],
  ["frontend-design", "ui-ux-pro-max"],
  ["signup", "cro"],
  ["alterlab-statistical-analysis", "ab-testing"],
  ["alterlab-eda", "alterlab-statistical-analysis"],
  ["systematic-debugging", "ci-cd-and-automation"],
  ["writing-plans", "accelint-qrspi-propose"],
  ["planning-and-task-breakdown", "spec-driven-development"],
  ["architecture-decision", "documentation-and-adrs"],
  ["sprint-plan", "agile-product-owner"],
  ["humanizer", "accelint-prompt-manager"],
  ["avatar-rigging", "unity-animation"],
  ["deprecation-and-migration", "eas-update"],
  ["pptx", "scientific-slides"],
  ["xlsx", "accelint-eval-architect"],
  ["notion-knowledge-capture", "notion-research-documentation"],
  ["performance-optimization-2", "accelint-nextjs-best-practices"],
  ["testing-for-business-logic-vulnerabilities", "systematic-debugging"],
  ["dialogue-systems", "cli-creator"],
  ["cost-optimization", "azure-diagnostics"],
  ["implementing-gdpr-data-protection-controls", "entra-app-registration"],
  ["conducting-gdpr-compliance-assessment", "azure-compliance"],
  ["conducting-phishing-incident-response", "investigating-phishing-email-incident"],
  ["content-strategy", "ads"],
  ["content-strategy", "product-marketing"],
  ["marketing-plan", "product-marketing"],
  ["commercial-policy", "commercial-skills"],
  ["spec-driven-development", "notion-spec-to-implementation"],
  ["design-taste-frontend", "saas-scaffolder"],
  ["slides", "pptx"],
  ["alterlab-scientific-schematics", "paper-lookup"],
  ["accelint-ts-best-practices", "supabase"],
  ["accelint-react-best-practices", "supabase"],
  ["systematic-debugging", "uncertainty-and-units"],
  ["debugging-and-error-recovery", "uncertainty-and-units"],
  ["diagnosing-bugs", "uncertainty-and-units"],
  ["hypothesis-generation", "notion-research-documentation"],
  ["azure-appservice-deploy", "azure-resource-lookup"],
];

const CONFUSABLES_BY_SLUG = new Map<string, string[]>();
for (const pair of CONFUSABLE_PAIRS) {
  for (const [a, b] of [
    [pair[0], pair[1]],
    [pair[1], pair[0]],
  ]) {
    const list = CONFUSABLES_BY_SLUG.get(a) ?? [];
    if (!list.includes(b)) list.push(b);
    CONFUSABLES_BY_SLUG.set(a, list);
  }
}

export function confusableSlugsFor(slug: string): string[] {
  return CONFUSABLES_BY_SLUG.get(slug) ?? [];
}

export function confusablePairs(): string[][] {
  return CONFUSABLE_PAIRS.map((pair) => [...pair]);
}
