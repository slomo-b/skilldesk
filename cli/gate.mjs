/**
 * Local pre-routing gate for the SkillDesk CLI.
 *
 * The gate runs in-process before any network call. It is intentionally
 * deterministic, fast (< 5 ms) and dependency-free so agents can call
 * `skilldesk route` on every task while trivial tasks never reach the API.
 *
 * It is a heuristic triage, not a classifier: it only skips clearly small
 * tasks (greetings, one-off shell/file operations, short factual questions,
 * tiny edits). Specialised or multi-step work passes through to SkillDesk.
 */

export const GATE_VERSION = "2027-01";
export const DEFAULT_GATE_THRESHOLD = 38;

const GREETING_RE =
  /^(hi|hallo|hey|yo|moin|servus|thanks?|thank you|thx|danke( schön)?|ok(ay)?(\s+danke)?|danke schön|yes|no|yep|nope|sure|sounds good|got it|understood|continue|go on|weiter|mach weiter|passt|super|nice|cool|done|stop|halt|status|what'?s up|was geht|alles klar|guten (morgen|tag|abend))[\s!.?,]*$/i;

/** Simple commands and file operations that never need a reusable playbook. */
const TRIVIAL_OPERATION_RE = [
  /^(please\s+)?(show|list|print|display|read|open|view)\s+(me\s+)?(the\s+)?(files?|folder|directory|contents?|file|readme|package\.json|git (status|log|diff|branch)|current (directory|branch|time|date|version)|env|environment variables?)\b.*$/i,
  /^(please\s+)?(run|execute)\s+(the\s+)?(git\s+)?(status|log|diff|ls|pwd|cat|npm (run )?[a-z:]+|tests?|test suite|build|lint)\b.*$/i,
  /^(ls|pwd|cd|cat|echo|grep|rg|find|git (status|log|diff|branch|add|commit|push|pull|fetch|checkout|switch|stash))\b.*$/i,
  /^(what(?:'s| is)\s+(the\s+)?(time|date|current (time|date|directory|branch|version))|wie\s+sp(ä|a)t|welche\s+zeit).*$/i,
  /^(fix|correct)\s+(a\s+|the\s+)?typo\b.*$/i,
  /^(rename|move|copy|delete|remove)\s+\S+\s+(to|into)\s+\S+[\s.!?]*$/i,
  /^(change|update|replace|bump|set)\s+[^,;.]{1,80}\s+(to|with|from)\s+[^,;.]{1,60}[\s.!?]*$/i,
  /^(format|lint|prettify)\s+(this|the)\s+(file|code|json|yaml|markdown)\b.*$/i,
  /^(add|remove|delete)\s+(a\s+|the\s+)?(comment|console\.log|unused import|import|blank line)\b.{0,60}$/i,
  /^(what does|what is in)\s+(this|the)\s+(file|folder|directory|repo|repository)\b.*$/i,
  /^(list|zeige|liste)\s+(die\s+|alle\s+)?(dateien|files|ordner|verzeichnis)\b.*$/i,
];

const ACTION_VERB_RE = new RegExp(
  `(?<![\\p{L}\\p{N}])(` +
    [
      "build", "implement", "create", "develop", "design", "architect", "refactor", "debug", "diagnose",
      "troubleshoot", "fix", "repair", "resolve", "audit", "review", "assess", "test", "validate", "verify",
      "benchmark", "optimize", "optimise", "improve", "migrate", "upgrade", "deploy", "ship", "release",
      "configure", "setup", "set up", "integrate", "secure", "harden", "encrypt", "plan", "roadmap",
      "research", "investigate", "analyze", "analyse", "compare", "evaluate", "write", "draft", "rewrite",
      "document", "summarize", "summarise", "outline", "generate", "produce", "convert", "transform",
      "automate", "script", "monitor", "onboard", "launch", "market", "position", "brand", "prototype",
      "wireframe", "illustrate", "animate", "record", "translate", "proofread", "publish",
      "bauen", "aufbauen", "erstellen", "implementieren", "entwickeln", "entwerfen", "gestalten", "designen",
      "planen", "konzipieren", "refaktorieren", "debuggen", "untersuchen", "analysieren", "recherchieren",
      "prufen", "testen", "auditieren", "uberprufen", "uberarbeiten", "bewerten", "optimieren", "verbessern",
      "migrieren", "aktualisieren", "deployen", "veroffentlichen", "einrichten", "konfigurieren", "integrieren",
      "absichern", "harten", "verschlusseln", "schreiben", "formulieren", "verfassen", "dokumentieren",
      "zusammenfassen", "generieren", "umwandeln", "automatisieren", "beheben", "reparieren", "losen",
      "diagnostizieren", "vergleichen", "validieren",
    ].join("|") +
    `)(?![\\p{L}\\p{N}])`,
  "iu",
);

const DOMAIN_TERMS = [
  // web / frontend
  "web", "website", "webseite", "webapp", "web app", "frontend", "fullstack", "full-stack", "html", "css",
  "tailwind", "react", "next.js", "nextjs", "vue", "nuxt", "svelte", "angular", "typescript", "javascript",
  "node.js", "nodejs", "browser", "dom", "canvas", "webgl", "three.js", "threejs", "responsive", "landing page",
  "dashboard", "design system", "ui", "ux", "figma", "typography", "accessibility", "a11y", "wcag", "aria",
  "seo", "copywriting", "email template", "web component", "web components", "pwa", "storybook",
  // backend / data / cloud
  "backend", "back-end", "api", "rest", "graphql", "grpc", "webhook", "webhooks", "auth", "authentication",
  "authorization", "oauth", "jwt", "session", "database", "datenbank", "postgres", "postgresql", "mysql",
  "sqlite", "sql", "redis", "mongo", "mongodb", "drizzle", "prisma", "orm", "migration", "migrations",
  "queue", "caching", "cache", "microservice", "microservices", "server", "streaming", "etl", "pipeline",
  "data engineering", "warehouse", "spark", "airflow", "dbt", "pandas", "analytics", "metrics",
  "docker", "kubernetes", "k8s", "terraform", "ansible", "aws", "gcp", "azure", "cloudflare", "coolify",
  "linux", "bash", "shell", "nginx", "ci/cd", "github actions", "gitlab ci", "deployment", "deploy",
  "observability", "monitoring", "logging", "terraform", "serverless", "cloud", "s3", "backup",
  // ai / agents
  "ai", "ml", "machine learning", "llm", "rag", "retrieval", "embedding", "embeddings", "vector database",
  "agent", "agents", "agentic", "prompt", "prompts", "tool calling", "mcp", "fine-tuning", "finetuning",
  "dataset", "training", "inference", "openai", "anthropic", "claude", "gemini", "model",
  // game / mobile / 3d
  "game", "game dev", "gamedev", "unity", "godot", "unreal", "shader", "shaders", "physics", "sprite",
  "level design", "gameplay", "multiplayer", "enemy", "enemies", "npc", "player", "collision", "pathfinding",
  "state machine", "fsm", "line of sight", "ai behavior", "mobile", "ios", "android", "flutter", "react native",
  "swift", "kotlin", "dart", "expo", "3d", "blender", "gltf", "glb", "texture",
  // security / testing / quality
  "security", "sicherheit", "owasp", "pentest", "vulnerability", "hardening", "compliance", "gdpr",
  "privacy", "soc2", "iso 27001", "encryption", "secrets", "testing", "tests", "unit test", "e2e",
  "playwright", "cypress", "jest", "vitest", "pytest", "code review", "refactoring", "performance",
  "architecture", "system design", "scalability", "technical debt", "debugging",
  // writing / business / docs
  "copy", "content", "blog", "article", "documentation", "docs", "readme", "changelog", "release notes",
  "prd", "spec", "specification", "proposal", "report", "presentation", "slide", "slides", "deck",
  "spreadsheet", "excel", "powerpoint", "invoice", "contract", "business", "strategy", "roadmap",
  "okr", "okrs", "pricing", "sales", "marketing", "growth", "campaign", "brand", "branding", "logo",
  "social media", "newsletter", "customer", "crm", "support", "hiring", "interview",
  // German task words
  "barrierefreiheit", "barrierefrei", "sicherheitsaudit", "prufung", "uberprufung", "dokumentation",
  "recherche", "analyse", "entwurf", "konzept", "architektur", "formular", "benutzeroberflache",
  "benutzerkonto", "zahlung", "abrechnung", "rechnung", "vertrag", "strategie", "marketingplan",
  "lernplattform", "spiel", "spieleentwicklung", "konfigurator", "tastatur", "dashboard",
];

const FAILURE_RE = new RegExp(
  `(?<![\\p{L}\\p{N}])(` +
    [
      "error", "errors", "failing", "fails", "failed", "failure", "broken", "crash", "crashes", "crashing",
      "exception", "stack trace", "stacktrace", "bug", "bugs", "buggy", "stuck", "doesn't work", "does not work",
      "not working", "won't work", "cannot", "can't", "timeout", "times out", "regression", "flaky",
      "stops", "stopped", "hangs", "freezes", "freezing", "leaks", "leaking", "slow", "stale",
      "fehler", "funktioniert nicht", "geht nicht", "absturz", "absturzt", "kaputt", "problem", "issue",
      "blocked", "broken build", "build fails",
    ].join("|") +
    `)(?![\\p{L}\\p{N}])`,
  "iu",
);

const QUESTION_START_RE =
  /^(what|what's|which|who|where|when|why|how|is|are|does|do|did|can|could|should|would|will|was|were|have|has|wer|was|wie|warum|wieso|weshalb|welche[rs]?|ist|sind|kann|konnen|soll|sollen|muss|mussen|gibt es|hast du|haben wir)\b/i;

// "How do I implement ...", "Why is my Godot enemy crashing ..." contain a real action verb or failure signal
// and are not treated as pure questions.

const CODE_FILE_RE =
  /\b[\w./-]+\.(?:tsx?|jsx?|mjs|cjs|py|go|rs|java|kt|swift|dart|cs|cpp|cc|h|hpp|css|scss|sass|html|json|ya?ml|toml|md|mdx|sql|sh|tf|vue|svelte|php|rb|xml|env)\b/i;

const CONSTRAINT_RE =
  /(?<![\p{L}\p{N}])(must|should|needs? to|requirements?|constraints?|acceptance criteria|edge cases?|error handling|responsive|mobile|desktop|dark mode|performance|latency|security|accessible|accessibility|wcag|focus|keyboard|validation|tests?|muss|sollen|anforderungen?|randfalle|barrierefrei|responsiv|dunkelmodus|leistung|sicherheit|validierung|tests?)(?![\p{L}\p{N}])/iu;

const LIST_RE = /(^|\n)\s*(?:[-*•]|\d+[.)])\s+\S/;

function normalize(text) {
  return String(text ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function termMatcher(terms) {
  const patterns = terms.map((term) => {
    const normalized = normalize(term);
    // Multi-word and punctuation terms (next.js, ci/cd) get simple escaped boundaries.
    const escaped = escapeRegExp(normalized).replace(/\\ /g, "\\s+");
    return `(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`;
  });
  return new RegExp(patterns.join("|"), "iu");
}

const DOMAIN_RE = termMatcher(DOMAIN_TERMS);

function countMatches(text, re) {
  const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
  const global = new RegExp(re.source, flags);
  const found = new Set();
  let match;
  while ((match = global.exec(text)) !== null) {
    found.add(match[0].toLowerCase());
    if (match.index === global.lastIndex) global.lastIndex += 1;
  }
  return [...found];
}

function wordCount(text) {
  const matches = text.match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu);
  return matches ? matches.length : 0;
}

function sentenceCount(text) {
  return text
    .split(/[.!?]+(?:\s|$)|\n+/)
    .map((part) => part.trim())
    .filter(Boolean).length;
}

/**
 * @param {string} task
 * @param {{ context?: string, threshold?: number }} [options]
 */
export function evaluateGate(task, options = {}) {
  const started = typeof performance !== "undefined" ? performance.now() : Date.now();
  const thresholdRaw = Number(options.threshold ?? DEFAULT_GATE_THRESHOLD);
  const threshold = Number.isFinite(thresholdRaw) ? Math.max(5, Math.min(95, Math.round(thresholdRaw))) : DEFAULT_GATE_THRESHOLD;
  const context = String(options.context ?? "").trim();
  const taskRaw = String(task ?? "").trim();
  const taskNorm = normalize(taskRaw);
  const combined = normalize([taskRaw, context].filter(Boolean).join("\n"));

  const base = {
    version: GATE_VERSION,
    threshold,
    taskLength: taskRaw.length,
    contextLength: context.length,
  };

  if (!taskNorm || taskNorm.length < 2) {
    return {
      ...base,
      shouldRoute: false,
      score: 0,
      reason: "empty_task",
      summary: "No task to route — nothing to do.",
      matched: [],
      words: 0,
      domainMatches: [],
      elapsedMs: 0,
    };
  }

  const contextWords = context ? wordCount(normalize(context)) : 0;
  const contextHasSubstance = contextWords >= 8;

  // Pure greeting / acknowledgement (only when no real context was passed).
  if (!context && GREETING_RE.test(taskNorm)) {
    return {
      ...base,
      shouldRoute: false,
      score: 0,
      reason: "greeting",
      summary: "Greeting or acknowledgement — no skill needed.",
      matched: ["greeting"],
      words: wordCount(taskNorm),
      domainMatches: [],
      elapsedMs: round2(now() - started),
    };
  }

  const words = wordCount(combined);
  const sentences = sentenceCount([taskRaw, context].filter(Boolean).join("\n"));
  const matched = [];
  let score = 0;

  const actionMatches = countMatches(combined, ACTION_VERB_RE);
  if (actionMatches.length > 0) {
    score += 25;
    matched.push(`action:${actionMatches.slice(0, 3).join(",")}`);
  }
  const hasAction = actionMatches.length > 0;

  const domainMatches = countMatches(combined, DOMAIN_RE);
  if (domainMatches.length >= 1) {
    score += 18;
    matched.push(`domain:${domainMatches.slice(0, 4).join(",")}`);
  }
  if (domainMatches.length >= 2) {
    score += 12;
  }
  if (domainMatches.length >= 3) {
    score += 5;
  }
  if (domainMatches.length >= 1 && words >= 5) {
    score += 8;
    matched.push("domain_with_detail");
  }

  const failureMatches = countMatches(combined, FAILURE_RE);
  if (failureMatches.length > 0) {
    score += 15;
    matched.push(`failure:${failureMatches.slice(0, 3).join(",")}`);
  }

  const codeFile = CODE_FILE_RE.test(combined);
  if (codeFile) {
    score += 8;
    matched.push("code_or_file");
  }
  if (/`[^`]{2,}`|```/.test([taskRaw, context].filter(Boolean).join("\n"))) {
    score += 4;
    matched.push("inline_code");
  }
  const constraint = CONSTRAINT_RE.test(combined);
  if (constraint) {
    score += 8;
    matched.push("constraints");
  }
  const list = LIST_RE.test([taskRaw, context].filter(Boolean).join("\n"));
  if (list) {
    score += 8;
    matched.push("list");
  }

  if (words >= 8) {
    score += 8;
    matched.push("words>=8");
  }
  if (words >= 16) {
    score += 8;
    matched.push("words>=16");
  }
  if (words >= 28) {
    score += 6;
    matched.push("words>=28");
  }
  if (sentences >= 2) {
    score += 5;
    matched.push("multi_sentence");
  }

  const questionOnly = QUESTION_START_RE.test(taskNorm) && !hasAction && failureMatches.length === 0;
  if (questionOnly) {
    score -= 25;
    matched.push("question_only");
  } else if (QUESTION_START_RE.test(taskNorm) && !hasAction && failureMatches.length > 0) {
    score -= 8;
    matched.push("question_with_failure");
  }

  // Tiny vague requests without a domain or file signal are usually not worth a lookup.
  if (words < 4 && domainMatches.length === 0 && !codeFile && failureMatches.length === 0) {
    score -= 15;
    matched.push("very_short");
  }

  const trivialTaskOp = !contextHasSubstance && TRIVIAL_OPERATION_RE.some((re) => re.test(taskNorm));
  if (trivialTaskOp) {
    score = Math.min(score, 12);
    matched.push("trivial_operation");
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const shouldRoute = score >= threshold;

  let reason;
  let summary;
  if (trivialTaskOp) {
    reason = "trivial_operation";
    summary = "Simple shell or file operation — no skill needed.";
  } else if (!shouldRoute && questionOnly) {
    reason = "question_only";
    summary = "Short factual question — answer directly without a skill.";
  } else if (!shouldRoute) {
    reason = "low_complexity";
    summary = `Task looks simple (gate ${score}/${threshold}) — proceed without a skill.`;
  } else {
    reason = "worth_routing";
    summary = `Task looks substantial (gate ${score}/${threshold}) — route it through SkillDesk.`;
  }

  return {
    ...base,
    shouldRoute,
    score,
    reason,
    summary,
    matched,
    words,
    domainMatches: domainMatches.slice(0, 8),
    elapsedMs: round2(now() - started),
  };
}

function now() {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function round2(value) {
  return Math.round(value * 100) / 100;
}
