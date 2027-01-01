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

export const GATE_VERSION = "2027-02";
export const DEFAULT_GATE_THRESHOLD = 34;

const GREETING_RE =
  /^(hi|hallo|hey|yo|moin|servus|thanks?|thank you|thx|danke( schön)?|ok(ay)?(\s+danke)?|danke schön|yes|no|yep|nope|sure|sounds good|got it|understood|continue|go on|weiter|mach weiter|passt|super|nice|cool|done|stop|halt|status|what'?s up|was geht|alles klar|guten (morgen|tag|abend))[\s!.?,]*$/i;

/** Simple commands and file operations that never need a reusable playbook. */
const TRIVIAL_OPERATION_RE = [
  /^(please\s+)?(show|list|print|display|read|open|view|find|locate)\s+(me\s+)?(the\s+)?(files?|folder|directory|contents?|file|readme|package\.json|git (status|log|diff|branch)|current (directory|branch|time|date|version)|env|environment variables?)\b.*$/i,
  /^(please\s+)?(run|execute)\s+(the\s+)?(git\s+)?(status|log|diff|ls|pwd|cat|npm (run )?[a-z:]+|pnpm (run )?[a-z:]+|yarn [a-z:]+|bun [a-z:]+|tests?|test suite|build|lint|typecheck|format)\b.*$/i,
  /^(ls|pwd|cd|cat|echo|grep|rg|head|tail|wc|which|whoami|uname|df|du|ps|kill|mkdir|rm|mv|cp|touch|chmod|chown)\b.*$/i,
  /^git\s+(status|log|diff|branch|add|commit|push|pull|fetch|checkout|switch|stash|show|remote|tag|restore|reset)\b.*$/i,
  // Only shell-shaped find invocations; natural sentences like "Find the main bottleneck" must pass.
  /^find\s+(?:[.\/~][^\s]*|[\w.-]+\/[\w./-]*|[^\s]*\/[^\s]*)(?:\s+.*)?$/i,
  /^(what(?:'s| is)\s+(the\s+)?(time|date|current (time|date|directory|branch|version))|wie\s+sp(ä|a)t|welche\s+zeit).*$/i,
  /^(please\s+)?(fix|correct)\s+(a\s+|the\s+)?typos?(?:\s+(in|to)\s+(?:readme|license|changelog|[\w./-]+\.[a-z0-9]{1,8}))?[\s.!?]*$/i,
  /^(rename|move|copy)\s+(?:[^\s]*[/.][^\s]*|\S+\.\S+)\s+(to|into)\s+(?:[^\s]*[/.][^\s]*|\S+\.\S+)[\s.!?]*$/i,
  /^(delete|remove)\s+(?:[^\s]*[/.][^\s]*|\S+\.\S+)[\s.!?]*$/i,
  /^(please\s+)?(change|update|replace|bump|set)(?!\s+up)\s+(the\s+|our\s+|my\s+)?(version|package version|app version|port|name|value|setting|config(?:uration)?|environment variable|env var|dependency|dependencies|package|license|[\w.-]+\.[a-z0-9]{1,8})\s*(?:(?:from\s+[^,;]{1,40}\s+)?to\s+[^,;]{1,60})?[\s.!?]*$/i,
  /^(format|lint|prettify)\s+(this|the)\s+(file|code|json|yaml|markdown)\b.*$/i,
  /^(add|remove|delete)\s+(a\s+|the\s+)?(comment|console\.log|unused import|import|blank line)\b.{0,60}$/i,
  /^(what does|what is in)\s+(this|the)\s+(file|folder|directory|repo|repository)\b.*$/i,
  /^(list|zeige|liste)\s+(die\s+|alle\s+)?(dateien|files|ordner|verzeichnis)\b.*$/i,
];

/**
 * Verb stems. Matching is stem-based and accepts common English/German
 * inflections (write/writing/written, baue/bauen/baut) so natural phrasing is
 * not lost just because it does not use the infinitive.
 */
const ACTION_VERB_STEMS = [
  // English: build / implementation / engineering
  "build", "implement", "develop", "design", "architect", "refactor", "debug", "debugg", "diagnos",
  "troubleshoot", "fix", "repair", "resolv", "audit", "review", "assess", "test", "validat", "verif",
  "verif", "benchmark", "optimiz", "optimis", "improv", "migrat", "upgrad", "deploy", "ship", "shipp",
  "releas", "configur", "integrat", "secur", "harden", "encrypt", "decrypt", "protect", "plan", "plann",
  "research", "investigat", "analyz", "analys", "compar", "evaluat", "writ", "wrote", "draft", "rewrit",
  "document", "summariz", "summaris", "outlin", "generat", "produc", "creat", "convert", "transform",
  "automat", "script", "monitor", "onboard", "launch", "market", "position", "brand", "prototyp",
  "wirefram", "illustrat", "animat", "record", "translat", "localiz", "localis", "transcrib", "proofread",
  "publish", "promot", "advertis", "pitch", "present", "edit", "revise", "revis", "rework", "polish",
  "refin", "adapt", "tune", "tun", "streamlin", "reduc", "increas", "boost", "speedup", "clean",
  "organiz", "organis", "structur", "scaffold", "provision", "orchestrat", "containeriz", "containeris",
  "initializ", "initialis", "bootstrap", "setup", "install", "add", "remov", "delet", "updat", "chang",
  "replac", "mov", "copi", "copy", "locat", "identif", "check", "inspect", "handle", "handl", "support",
  "enabl", "find", "search", "memoiz", "memois", "rerender", "render", "profil", "instrument", "trace",
  "trac", "measur", "track", "plot", "plott", "chart", "visualiz", "visualis", "comput", "calculat",
  "predict", "simulat", "estimat", "budget", "pric", "negotiat", "prioritiz", "prioritis", "decid",
  "strategiz", "strategis", "brainstorm", "ideat", "critiqu", "moderat", "facilitat", "coordinat",
  "manag", "report", "persuad", "convinc", "scale", "scal", "forecast", "explain", "extract", "turn",
  "stor", "process", "persist", "pars", "classif", "cluster", "quer", "aggregat", "ingest", "export",
  "import", "sync", "schedul", "replicat", "partition", "shard", "vectoriz", "vectoris", "index", "cache",
  "queu", "rout", "sign", "authenticat", "authoriz", "authoris", "patch", "guard", "rollback", "backup",
  "restor", "compress", "deduplicat", "fill", "complet", "make", "mak", "made", "run", "runn",
  // German stems (diacritics are folded in normalize()).
  "bau", "aufbau", "aufsetz", "erstell", "entwickel", "implementier", "entwerf", "entwirf", "gestalt",
  "konzipier", "refaktorier", "debug", "untersuch", "analysier", "recherchier", "pruf", "uberpruf",
  "test", "auditier", "uberarbeit", "bewert", "optimier", "verbesser", "migrier", "aktualisier",
  "veroffentlich", "einricht", "konfigurier", "integrier", "absicher", "verschlussel", "entschlussel",
  "schreib", "formulier", "verfass", "dokumentier", "zusammenfass", "generier", "umwandel", "umstell",
  "automatisier", "beheb", "reparier", "diagnostizier", "vergleich", "validier", "schutz", "ersetz",
  "einbind", "bereitstell", "verbind", "strukturier", "priorisier", "visualisier", "simulier",
  "kalkulier", "schatz", "modellier", "trainier", "evaluier", "study", "anpass",
  "diagnos", "train", "solv", "prepar", "administer", "us", "look", "berechn", "erzeug", "entwickl", "eingrenz",
  "zerleg", "definier", "auswert", "harte", "harten", "hartet", "modellier", "classif", "cluster",
];

const VERB_SUFFIXES = [
  "", "e", "es", "ies", "s", "ed", "ied", "d", "ing", "ying", "en", "st", "t", "te", "ten", "et", "est", "end",
  "ung", "ungen",
];
const Y_SUFFIX_STEMS = new Set(["classif", "identif", "verif", "quer", "prettif", "studi"]);
const ACTION_FORMS = new Map();
for (const stem of ACTION_VERB_STEMS) {
  for (const suffix of VERB_SUFFIXES) ACTION_FORMS.set(stem + suffix, stem);
  if (Y_SUFFIX_STEMS.has(stem)) ACTION_FORMS.set(`${stem}y`, stem);
}
const ACTION_PHRASES = [
  ["set", "up"],
  ["werte", "aus"],
  ["wertet", "aus"],
  ["wertete", "aus"],
  ["lese", "aus"],
  ["speed", "up"],
  ["speeding", "up"],
  ["clean", "up"],
  ["back", "up"],
];
const ACTION_PHRASE_INDEX = new Map();
for (const tokens of ACTION_PHRASES) {
  const first = tokens[0];
  const list = ACTION_PHRASE_INDEX.get(first) ?? [];
  list.push(tokens);
  ACTION_PHRASE_INDEX.set(first, list);
}
const ACTION_PHRASE_LABELS = new Map(ACTION_PHRASES.map((tokens) => [tokens.join(" "), tokens.join(" ")]));

const DOMAIN_TERMS = [
  // web / frontend
  "web", "website", "webseite", "webapp", "web app", "frontend", "front-end", "fullstack", "full-stack",
  "html", "css", "scss", "tailwind", "react", "react native", "next.js", "nextjs", "vue", "nuxt", "svelte",
  "angular", "astro", "remix", "vite", "webpack", "typescript", "javascript", "node.js", "nodejs", "browser",
  "dom", "canvas", "webgl", "three.js", "threejs", "responsive", "landing page", "hero", "dashboard",
  "design system", "design token", "design tokens", "component library", "ui", "ux", "figma", "typography",
  "accessibility", "a11y", "wcag", "aria", "seo", "copywriting", "email template", "email", "newsletter",
  "web component", "web components", "pwa", "storybook", "webflow", "wordpress", "shopify", "bundle",
  "core web vitals", "client-side", "server-side", "render", "rerender", "re-render",
  // backend / data / cloud
  "backend", "back-end", "api", "rest", "graphql", "grpc", "webhook", "webhooks", "auth", "authentication",
  "authorization", "oauth", "jwt", "session", "database", "datenbank", "postgres", "postgresql", "mysql",
  "sqlite", "sql", "nosql", "redis", "mongo", "mongodb", "drizzle", "prisma", "orm", "schema", "query",
  "queries", "migration", "migrations", "transaction", "acid", "queue", "caching", "cache", "microservice",
  "microservices", "server", "streaming", "etl", "elt", "pipeline", "data engineering", "warehouse", "spark",
  "airflow", "dbt", "pandas", "numpy", "polars", "duckdb", "bigquery", "snowflake", "databricks", "parquet",
  "csv", "json", "yaml", "toml", "xml", "hdf5", "netcdf", "zarr", "analytics", "metrics", "matplotlib",
  "seaborn", "plotly", "visualization", "chart", "plot", "statistics", "statistical", "regression",
  "classification", "clustering", "umap", "rna", "rna-seq", "single-cell", "genome", "genomic",
  "bioinformatics", "clinical", "pubmed", "bayesian", "mcmc", "convergence", "time series", "simulation",
  "docker", "container", "containers", "kubernetes", "k8s", "helm", "terraform", "ansible", "aws", "gcp",
  "azure", "cloudflare", "coolify", "linux", "bash", "shell", "nginx", "ci/cd", "github actions",
  "gitlab ci", "deployment", "deploy", "observability", "monitoring", "logging", "opentelemetry",
  "prometheus", "grafana", "datadog", "sentry", "serverless", "cloud", "s3", "backup", "replication",
  "sharding", "partition", "rate limit", "rate limiting", "token bucket", "sliding window", "throttling",
  "backpressure", "incident", "postmortem", "on-call", "sla", "slo", "uptime", "disaster recovery",
  // programming languages / runtimes
  "python", "golang", "go", "rust", "java", "kotlin", "scala", "ruby", "php", "elixir", "haskell", "lua",
  "perl", "c#", "csharp", "c++", "cpp", "swift", "dart", "lisp", "clojure", "erlang",
  // ai / agents
  "ai", "ml", "machine learning", "deep learning", "llm", "llms", "rag", "retrieval", "embedding",
  "embeddings", "vector", "vector database", "agent", "agents", "agentic", "prompt", "prompts", "prompting",
  "tool calling", "function calling", "mcp", "fine-tuning", "finetuning", "dataset", "training", "inference",
  "openai", "anthropic", "claude", "gemini", "chatbot", "copilot", "eval", "evals", "evaluation",
  "context window", "token", "tokens", "transformer", "anomaly detection",
  // game / mobile / 3d
  "game", "game dev", "gamedev", "unity", "godot", "unreal", "roblox", "fortnite", "minecraft", "steam",
  "shader", "shaders", "physics", "sprite", "sprites", "level design", "gameplay", "multiplayer", "enemy",
  "enemies", "npc", "player", "inventory", "datastore", "datastoreservice", "collision", "pathfinding",
  "state machine", "fsm", "line of sight", "ai behavior", "camera", "2d", "3d", "animation", "loot",
  "quest", "dialogue", "economy", "game economy", "balance", "progression", "upgrade", "mobile", "ios",
  "android", "flutter", "dart", "react native", "swift", "kotlin", "expo", "app store", "play store",
  "push notification", "blender", "gltf", "glb", "texture", "screen shake",
  // security / testing / quality
  "security", "sicherheit", "owasp", "pentest", "penetration", "vulnerability", "hardening", "compliance",
  "gdpr", "dsgvo", "datenschutz", "privacy", "soc2", "iso 27001", "encryption", "secrets", "iam", "rbac",
  "zero trust", "firewall", "waf", "ddos", "phishing", "malware", "forensics", "sigma", "siem", "powershell",
  "detection rules", "threat", "risk", "risiko", "audit", "governance", "abuse", "missbrauch", "schutz",
  "testing", "tests", "unit test", "integration test", "e2e", "playwright", "cypress", "jest", "vitest",
  "pytest", "mocking", "coverage", "tdd", "bdd", "regression", "flaky", "fuzz", "load test", "stress test",
  "benchmark", "qa", "quality assurance", "test strategy", "test plan", "code review", "refactoring",
  "performance", "architecture", "system design", "scalability", "technical debt", "debugging",
  // writing / business / docs
  "copy", "content", "blog", "article", "documentation", "docs", "readme", "changelog", "release notes",
  "prd", "spec", "specification", "proposal", "report", "presentation", "slide", "slides", "deck", "pdf",
  "word", "docx", "spreadsheet", "excel", "xlsx", "powerpoint", "invoice", "contract", "business",
  "strategy", "strategie", "roadmap", "okr", "okrs", "kpi", "kpis", "pricing", "preis", "preismodell",
  "sales", "marketing", "growth", "campaign", "brand", "branding", "logo", "social media", "newsletter",
  "customer", "crm", "support", "hiring", "interview", "recruiting", "onboarding", "product", "produkt",
  "saas", "b2b", "b2c", "arr", "mrr", "churn", "retention", "cac", "ltv", "payback", "runway", "burn",
  "revenue", "umsatz", "gewinn", "marge", "valuation", "dcf", "budget", "variance", "forecast", "financial",
  "finance", "finanzen", "accounting", "buchhaltung", "monetization", "subscription", "abo", "legal",
  "recht", "rfp", "backlog", "user story", "user stories", "rice", "prioritization", "investor",
  "fundraising", "pitch deck", "board", "meeting notes", "agenda", "minutes", "transcript", "notion",
  "obsidian", "confluence", "jira", "linear", "trello", "asana", "wiki", "knowledge base", "handbook",
  "runbook", "playbook", "adr", "adrs", "glossary", "decision record", "voiceover", "audio", "podcast",
  "video", "subtitle", "caption", "translation", "localization", "manuscript", "publication", "scientific",
  "figure", "diagram", "poster", "flyer", "brochure", "packaging", "moodboard",
  // German task words
  "barrierefreiheit", "barrierefrei", "sicherheitsaudit", "prufung", "uberprufung", "dokumentation",
  "recherche", "analyse", "entwurf", "konzept", "architektur", "formular", "benutzeroberflache",
  "benutzerkonto", "zahlung", "abrechnung", "rechnung", "vertrag", "strategie", "marketingplan",
  "lernplattform", "spiel", "spieleentwicklung", "konfigurator", "tastatur", "dashboard",
  "entscheidungsdokumentation", "glossar", "bibliothek", "aufrufer", "konversionsraten", "spielokonomie",
  "memory", "leak", "runtime", "diagnosis", "feature", "akzeptanzkriterien", "alphagenome", "atlas", "variant",
  "optimization", "multi-objective", "nsga", "pymoo", "reinforcement learning", "pufferlib", "astronomy",
  "astrophysics", "astropy", "umfrage", "datenanalyse", "hypothesentest", "hypothesentests", "verkaufsdaten",
  "produktlaunch", "conversion", "conversion-rate", "signup", "procurement", "process", "atlassian", "sso",
  "permissions", "partner", "partnerschaft", "partnerschaftsstufe", "partnervertrag", "daemon", "docker-daemon",
  "sprachaufnahme", "audio", "voice", "recording", "voiceover", "cytometry", "flow cytometry", "survival", "scikit-survival", "model", "models",
  "neural network", "pytorch", "geometric", "graph", "sympy", "differential equation", "meeting",
  "ursache", "ci", "a/b", "testergebnisse",
  "einnahmen", "fortschritt", "kamera", "steuerung", "datenverarbeitung", "bewertung",
];

const FAILURE_RE = new RegExp(
  `(?<![\\p{L}\\p{N}])(` +
    [
      "error", "errors", "failing", "fails", "failed", "failure", "broken", "crash", "crashes", "crashing",
      "exception", "stack trace", "stacktrace", "bug", "bugs", "buggy", "stuck", "doesn't work",
      "does not work", "not working", "won't work", "cannot", "can't", "timeout", "times out", "regression",
      "flaky", "stops", "stopped", "hangs", "freezes", "freezing", "leaks", "leaking", "slow", "stale",
      "fehler", "funktioniert nicht", "geht nicht", "reagiert nicht", "absturz", "absturzt", "kaputt",
      "problem", "issue", "blocked", "broken build", "build fails", "verhalt sich seltsam",
      "bleibt (einfach )?stehen",
    ].join("|") +
    `)(?![\\p{L}\\p{N}])`,
  "iu",
);

const QUESTION_START_RE =
  /^(what|what's|which|who|where|when|why|how|is|are|does|do|did|can|could|should|would|will|was|were|have|has|wer|was|wie|warum|wieso|weshalb|welche[rs]?|ist|sind|kann|konnen|soll|sollen|muss|mussen|gibt es|hast du|haben wir)\b/i;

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
    .replace(/ß/g, "ss")
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
}

const WORD_TOKEN_RE = /[\p{L}\p{N}]+/gu;
const DOMAIN_TOKEN_RE = /[\p{L}\p{N}]+(?:[./+#-][\p{L}\p{N}]+|[+#]+)*/gu;
const DOMAIN_SINGLE = new Map();
const DOMAIN_PHRASE_INDEX = new Map();
for (const term of DOMAIN_TERMS) {
  const normalized = normalize(term);
  const tokens = normalized.match(DOMAIN_TOKEN_RE) ?? [];
  if (tokens.length === 0) continue;
  if (tokens.length === 1) {
    if (!DOMAIN_SINGLE.has(tokens[0])) DOMAIN_SINGLE.set(tokens[0], normalized);
    continue;
  }
  const first = tokens[0];
  const list = DOMAIN_PHRASE_INDEX.get(first) ?? [];
  list.push({ tokens, term: normalized });
  DOMAIN_PHRASE_INDEX.set(first, list);
}

function findDomainMatches(text) {
  const tokens = text.match(DOMAIN_TOKEN_RE) ?? [];
  const found = new Set();
  for (const token of tokens) {
    const single = DOMAIN_SINGLE.get(token);
    if (single) found.add(single);
    if (/[./-]/.test(token)) {
      for (const part of token.split(/[./-]+/)) {
        const partMatch = DOMAIN_SINGLE.get(part);
        if (partMatch) found.add(partMatch);
      }
    }
  }
  for (let i = 0; i < tokens.length; i += 1) {
    const phrases = DOMAIN_PHRASE_INDEX.get(tokens[i]);
    if (!phrases) continue;
    for (const phrase of phrases) {
      let matches = true;
      for (let j = 1; j < phrase.tokens.length; j += 1) {
        if (tokens[i + j] !== phrase.tokens[j]) {
          matches = false;
          break;
        }
      }
      if (matches) found.add(phrase.term);
    }
  }
  return [...found];
}

function findActionMatches(text) {
  const tokens = text.match(WORD_TOKEN_RE) ?? [];
  const found = new Set();
  for (const token of tokens) {
    const stem = ACTION_FORMS.get(token);
    if (stem) found.add(token);
  }
  for (let i = 0; i < tokens.length; i += 1) {
    const phrases = ACTION_PHRASE_INDEX.get(tokens[i]);
    if (!phrases) continue;
    for (const phrase of phrases) {
      let matches = true;
      for (let j = 1; j < phrase.length; j += 1) {
        if (tokens[i + j] !== phrase[j]) {
          matches = false;
          break;
        }
      }
      if (matches) found.add(ACTION_PHRASE_LABELS.get(phrase.join(" ")) ?? phrase.join(" "));
    }
  }
  return [...found];
}

const globalRegexCache = new WeakMap();

function countMatches(text, re) {
  let global = globalRegexCache.get(re);
  if (!global) {
    const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
    global = new RegExp(re.source, flags);
    globalRegexCache.set(re, global);
  }
  global.lastIndex = 0;
  const found = new Set();
  let match;
  while ((match = global.exec(text)) !== null) {
    found.add(match[0].toLowerCase());
    if (match.index === global.lastIndex) global.lastIndex += 1;
  }
  return [...found];
}

function wordCount(text) {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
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

  const actionMatches = findActionMatches(combined);
  if (actionMatches.length > 0) {
    score += 25;
    matched.push(`action:${actionMatches.slice(0, 3).join(",")}`);
  }
  const hasAction = actionMatches.length > 0;

  const domainMatches = findDomainMatches(combined);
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
  if (hasAction && words >= 8) {
    score += 8;
    matched.push("action_with_detail");
  }
  if (domainMatches.length >= 1 && words >= 8) {
    score += 6;
    matched.push("domain_with_words>=8");
  }
  if (sentences >= 2) {
    score += 5;
    matched.push("multi_sentence");
  }

  const questionOnly = QUESTION_START_RE.test(taskNorm) && !hasAction && failureMatches.length === 0;
  if (questionOnly) {
    const substantiveQuestion = words >= 14 && (domainMatches.length >= 1 || constraint || sentences >= 2);
    if (substantiveQuestion) {
      score -= 10;
      matched.push("question_substantial");
    } else {
      score -= 25;
      matched.push("question_only");
    }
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
  let trivialApplied = false;
  if (trivialTaskOp) {
    const substantiveOverride =
      failureMatches.length > 0 ||
      (hasAction && words >= 8 && (domainMatches.length >= 1 || constraint)) ||
      (constraint && words >= 8 && domainMatches.length >= 1);
    if (substantiveOverride) {
      matched.push("trivial_operation_overridden");
    } else {
      score = Math.min(score, 12);
      matched.push("trivial_operation");
      trivialApplied = true;
    }
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const shouldRoute = score >= threshold;

  let reason;
  let summary;
  if (trivialApplied) {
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
