import { createHash, randomBytes } from "node:crypto";

export interface ConceptDef {
  id: string;
  label: string;
  terms: string[];
  expand: string[];
}

/**
 * A compact, hand-curated concept layer. It bridges German/English wording and
 * common abbreviations so lexical search and the hashed model generalise beyond
 * exact keyword matches. Everything runs locally, with zero external API calls.
 */
export const CONCEPTS: ConceptDef[] = [
  {
    id: "debugging",
    label: "Debugging",
    terms: ["bug", "bugs", "debug", "debuggen", "fehler", "error", "errors", "crash", "crashes", "exception", "stacktrace", "absturz", "kaputt", "broken", "defekt", "fail", "fails", "failing", "stuck", "hangt", "haengt", "flaky", "leak", "leaks", "memory", "memory-leak", "dupe", "dupe-bug", "root-cause", "root cause", "reproduce", "repro", "triage", "bug-report", "bug report", "bug-triage", "race-condition", "race condition", "intermittent", "diagnosis", "diagnose", "systematic", "fix", "fixes", "fixing", "calculation", "rounding", "decimal", "decimals", "off-by-one"],
    expand: ["debug", "debugging", "troubleshoot", "error", "crash", "exception", "root", "cause", "reproduce", "logs", "stack", "trace", "fix", "systematic", "isolate", "bisect", "hypothesis", "flaky", "intermittent", "triage", "leak", "race", "diagnose"],
  },
  {
    id: "testing",
    label: "Testing & QA",
    terms: ["test", "tests", "testen", "testing", "prufen", "prufung", "qa", "spec", "specs", "unit", "e2e", "jest", "vitest", "playwright", "cypress", "abnahme", "regression", "regressionstest", "ab", "abtest", "ab-test", "split-test", "experiment", "widget-test", "widget-tests", "widget test", "widget tests", "flaky", "soak", "soak-test", "playtest", "playtest-report", "qa-plan", "qa plan", "test-plan", "test plan", "test-strategy", "test strategy", "tdd", "test-driven", "unit-test", "unit tests", "integration-test", "integration test", "test-setup", "test setup", "mocks", "mocking"],
    expand: ["test", "testing", "qa", "unit", "integration", "e2e", "coverage", "spec", "playwright", "vitest", "jest", "assertion", "regression", "experiment", "experimentation", "variant", "hypothesis", "conversion", "significance", "widget", "flaky", "soak", "playtest", "plan", "strategy", "mock"],
  },
  {
    id: "security",
    label: "Security",
    terms: ["security", "sicherheit", "sicher", "unsicher", "vulnerability", "vulnerabilities", "schwachstelle", "schwachstellen", "cve", "owasp", "exploit", "angriff", "hack", "unsafe", "injection", "xss", "csrf", "penetration", "pentest", "iam", "permission-boundaries", "permission boundaries", "docker-daemon", "docker daemon", "gdpr", "dsgvo", "phishing", "s3", "rbac", "kubernetes", "vault", "secrets", "mfa", "oauth", "zero-trust", "zero trust", "threat-modeling", "threat modeling", "sbom", "forensics", "incident-response", "incident response", "detection-rules", "detection rules", "sigma", "hardening", "rate-limit", "rate limit", "rate-limiting", "api-key", "api key", "api keys", "compliance", "dupe", "cheat", "cheats", "tampering", "save-tampering", "data-exposure", "datenschutzmassnahmen", "massnahmen", "vorfall", "sofortmassnahmen"],
    expand: ["security", "vulnerability", "audit", "owasp", "threat", "hardening", "secure", "exploit", "injection", "xss", "csrf", "secrets", "dependency", "compliance", "gdpr", "iam", "rbac", "vault", "phishing", "forensics", "sbom", "zero", "trust", "mfa", "hardening"],
  },
  {
    id: "auth",
    label: "Auth & Sessions",
    terms: ["auth", "login", "log-in", "authentication", "authentifizierung", "anmeldung", "session", "sessions", "oauth", "oidc", "jwt", "sso", "passwort", "password", "passwords", "berechtigung", "berechtigungen", "rolle", "rollen", "rbac", "zugriff"],
    expand: ["auth", "authentication", "session", "oauth", "oidc", "jwt", "login", "access", "permission", "role", "password", "cookie", "token"],
  },
  {
    id: "deploy",
    label: "Deployment & containers",
    terms: ["deploy", "deployment", "deployen", "release", "ausliefern", "veroffentlichen", "docker", "container", "containerisierung", "coolify", "vps", "server", "hosting", "production", "produktiv", "rollout", "traefik", "kubernetes", "k8s", "compose", "image", "cloudflare", "workers", "cloudflare workers", "azure", "app-service", "app service", "appservice", "aks", "ci/cd", "pipeline", "eas", "expo", "steam", "itch", "app-insights", "application insights", "kusto", "kql", "azure monitor", "applens", "github actions"],
    expand: ["deploy", "deployment", "docker", "container", "coolify", "hosting", "server", "release", "rollout", "compose", "traefik", "vps", "pipeline", "image", "cloudflare", "azure", "kubernetes", "ci", "cd", "monitoring", "diagnostics"],
  },
  {
    id: "database",
    label: "Databases & SQL",
    terms: ["database", "datenbank", "db", "sql", "postgres", "postgresql", "mysql", "sqlite", "query", "queries", "tabelle", "tabellen", "table", "schema", "migration", "migrationen", "index", "indizes", "joins", "join"],
    expand: ["database", "sql", "postgres", "postgresql", "schema", "query", "migration", "index", "table", "constraint", "transaction", "orm"],
  },
  {
    id: "performance",
    label: "Performance",
    terms: ["performance", "langsam", "slow", "speed", "schneller", "beschleunigen", "optimieren", "optimierung", "optimization", "latency", "latenz", "ladezeit", "bottleneck", "engpass", "cache", "caching", "cdn", "bundle", "core-web-vitals", "ttfb", "fps", "frame", "frames", "frame-time", "profile", "profiling", "profiler", "hotspot", "hotspots", "lag", "render", "rendering", "lcp", "cls", "inp", "web-vitals"],
    expand: ["performance", "latency", "optimize", "optimization", "caching", "cache", "profiling", "speed", "load", "bundle", "bottleneck", "lcp", "render", "fps", "frame", "frame-time", "profile", "profiler", "hotspot", "web-vitals", "javascript"],
  },
  {
    id: "code-quality",
    label: "Code quality & review",
    terms: ["refactor", "refactoring", "refaktorieren", "legacy", "clean", "wartbar", "wartbarkeit", "maintainable", "maintainability", "technische", "schulden", "debt", "review", "codereview", "pull", "request", "pr", "diff", "aufraumen", "struktur", "architektur", "design-pattern", "pull-request", "pull request", "pr-description", "pr description", "pr body", "code-review", "code review", "review-comments", "type-safety", "type safety", "readability", "simplify", "simplification", "audit", "immutable", "immutability", "mutation", "mutate", "pagination", "sorting", "filtering"],
    expand: ["refactor", "refactoring", "legacy", "code", "review", "maintainability", "quality", "architecture", "pattern", "complexity", "clean", "smell", "pr", "pull", "request", "readability", "simplify", "audit", "standards"],
  },
  {
    id: "frontend",
    label: "Frontend & UI",
    terms: ["ui", "ux", "frontend", "interface", "oberflache", "button", "form", "formular", "layout", "responsive", "css", "tailwind", "react", "nextjs", "component", "komponente", "komponenten", "design", "wireframe", "prototype", "prototyp", "mockup", "usability", "bedienbarkeit", "accessible", "accessibility", "barrierefreiheit", "barrierefrei", "a11y", "webseite", "website", "landingpage", "page", "design-system", "design system", "design-tokens", "design tokens", "typography", "hud", "menu", "game-ui", "game ui", "ui/ux", "ui-ux", "banner", "brand", "branding", "logo"],
    expand: ["ui", "ux", "frontend", "react", "nextjs", "css", "tailwind", "component", "design", "wireframe", "prototype", "accessibility", "layout", "responsive", "usability", "interface", "page", "design", "system", "tokens", "typography", "hud", "menu"],
  },
  {
    id: "api",
    label: "APIs & integrations",
    terms: ["api", "apis", "rest", "restful", "graphql", "endpoint", "endpoints", "route", "routes", "schnittstelle", "schnittstellen", "webhook", "webhooks", "sdk", "cli", "integration", "integrieren", "schnittstelle", "openapi"],
    expand: ["api", "rest", "endpoint", "route", "integration", "cli", "sdk", "graphql", "webhook", "openapi", "json", "http"],
  },
  {
    id: "docs",
    label: "Documentation",
    terms: ["documentation", "doku", "dokumentation", "dokumentieren", "docs", "readme", "guide", "anleitung", "handbuch", "changelog", "release", "releases", "notes", "release-notes", "releasenotes", "patch-notes", "version", "beschreiben", "beschreibung", "api-documentation", "api documentation", "api docs", "jsdoc", "docstring", "dartdoc", "announcement", "internal-announcement", "internal announcement", "adr", "adrs", "architecture-decision", "architecture decision", "glossary", "runbook", "runbooks", "sop", "sops", "patch notes", "release notes", "llms.txt", "mermaid", "skill"],
    expand: ["documentation", "docs", "readme", "guide", "release", "notes", "changelog", "patch", "version", "manual", "reference", "write", "summary", "announcement", "decision", "runbook", "glossary", "diagram"],
  },
  {
    id: "writing",
    label: "Writing & content",
    terms: ["text", "texte", "copy", "copywriting", "artikel", "article", "blog", "blogartikel", "newsletter", "email", "mail", "mails", "betreff", "subject", "anschreiben", "ubersetzung", "ubersetzen", "translation", "translate", "locale", "i18n", "lokalisierung", "content", "inhalt", "werbetext", "humanize", "humanizer", "rewrite", "rewriting", "tighten", "proofread", "proofreading", "essay", "natural", "ai-sounding", "skill-file", "skill file", "prose", "tone", "voice", "copy-editing", "copy editing", "skill", "notes", "shape", "structure", "naturlicher", "naturlich", "menschlich", "menschlicher", "umformulieren", "umschreiben", "redigieren", "lektorieren", "ki-text", "ki-texte"],
    expand: ["copywriting", "email", "content", "seo", "translation", "localization", "brief", "article", "newsletter", "tone", "headline", "message", "rewrite", "humanize", "prose", "natural", "essay"],
  },
  {
    id: "data",
    label: "Data & analytics",
    terms: ["data", "daten", "datenanalyse", "analyse", "analyze", "analysis", "analytics", "report", "reports", "auswertung", "auswerten", "chart", "diagramm", "visualisierung", "visualization", "kpi", "kpis", "metric", "metrics", "metriken", "statistik", "dashboard", "trend", "prognose", "polars", "pandas", "scikit-learn", "sklearn", "survival", "shap", "pytorch", "sympy", "seaborn", "plotly", "matplotlib", "kegg", "reactome", "zarr", "timesfm", "hypothesis-test", "hypothesis test", "hypothesis tests", "hypothesentest", "hypothesentests", "classification", "classifier", "classification model", "clustering", "dataframe", "data analysis", "survey", "umfrage", "sales data", "verkaufsdaten"],
    expand: ["data", "analytics", "analysis", "visualization", "report", "metrics", "dashboard", "sql", "chart", "kpi", "insight", "dataset", "classification", "model", "hypothesis", "test", "survey"],
  },
  {
    id: "ai",
    label: "AI & agents",
    terms: ["ai", "ki", "llm", "llms", "prompt", "prompts", "prompting", "agent", "agents", "agenten", "rag", "embedding", "embeddings", "fine-tuning", "finetuning", "mcp", "mcp-server", "mcp server", "openai", "claude", "chatbot", "evaluation", "eval", "evals", "evaluation-suite", "evaluation suite", "evaluation plan", "halluzination", "hallucination", "context", "kontext", "system-prompt", "system prompt", "speech", "voiceover", "voice", "recording", "narration", "tts", "transcribe", "transcription", "sprachaufnahme", "sprachaufnahmen", "sprachausgabe", "tondatei", "audioaufnahme", "vertont", "vertone", "sprecher", "skill-creator", "skill creator", "chatgpt", "copilot", "api-gateway", "api gateway", "guardrails", "red-teaming", "red teaming"],
    expand: ["llm", "ai", "prompt", "agent", "rag", "embedding", "evaluation", "mcp", "fine", "tuning", "model", "retrieval", "context", "chatbot", "speech", "transcription", "voiceover", "tts", "eval"],
  },
  {
    id: "ops",
    label: "Operations & automation",
    terms: ["ci", "cd", "pipeline", "pipelines", "github", "actions", "gitlab", "workflow", "workflows", "automation", "automatisierung", "automatisieren", "cron", "monitoring", "alert", "alerts", "alerting", "uberwachung", "incident", "incidents", "storung", "ausfall", "outage", "backup", "backups", "restore", "wiederherstellen", "datensicherung", "wartung", "deployment-pipeline"],
    expand: ["ci", "cd", "pipeline", "monitoring", "alerting", "backup", "restore", "incident", "automation", "cron", "workflow", "github", "actions", "runbook", "uptime"],
  },
  {
    id: "product",
    label: "Product & requirements",
    terms: ["product", "produkt", "anforderung", "anforderungen", "requirements", "prd", "feature", "features", "roadmap", "user-story", "user-stories", "spezifikation", "spec", "scope", "stakeholder", "stakeholdern", "mvp", "priorisierung", "backlog", "sprint", "sprint-plan", "sprint plan", "sprint-planning", "sprint planning", "milestone", "meilenstein", "okr", "okrs", "rice", "user story", "user stories", "acceptance-criteria", "acceptance criteria", "akzeptanzkriterien", "adr", "adrs", "capacity", "estimate", "estimation", "schatzen", "task-breakdown", "task breakdown", "implementation-plan", "implementation plan", "planning", "specification"],
    expand: ["product", "requirements", "prd", "feature", "roadmap", "user", "story", "spec", "scope", "backlog", "acceptance", "stakeholder", "planning", "plan", "milestone", "sprint", "okr", "rice", "estimate", "breakdown", "capacity", "decision"],
  },
  {
    id: "research",
    label: "Research",
    terms: ["research", "recherche", "recherchieren", "markt", "market", "wettbewerb", "competitor", "wettbewerber", "interview", "interviews", "umfrage", "survey", "usability-test", "nutzertest", "befragung", "zielgruppe", "hypothesis", "hypotheses", "hypothese", "hypothesen", "evidence", "evidenz", "limitation", "limitations", "limitationen", "brief", "briefing", "forschungsfrage", "literature", "literatur"],
    expand: ["research", "interview", "usability", "market", "survey", "competitor", "user", "participant", "insight", "question", "hypothesis", "evidence", "limitation", "literature", "brief"],
  },
  {
    id: "business",
    label: "Business & operations",
    terms: ["rechnung", "rechnungen", "invoice", "invoices", "vertrag", "vertrage", "contract", "contracts", "legal", "recht", "kunde", "kunden", "customer", "customers", "support", "ticket", "tickets", "beschwerde", "complaint", "hiring", "recruiting", "bewerbung", "bewerber", "candidate", "lead", "leads", "sales", "vertrieb", "angebot", "quote", "projekt", "project", "status", "statusbericht", "abstimmung", "meeting", "protokoll", "rechnungswesen", "buchhaltung", "dcf", "valuation", "forecast", "arr", "nrr", "mrr", "discount", "discounts", "pricing", "pricing-strategy", "pricing strategy", "pricing model", "rfp", "rfq", "partner", "partners", "partnership", "procurement", "vendor", "vendors", "sla", "finance", "financial", "budget", "revenue", "finanzen", "bewertung", "umsatz", "marge", "margin", "runway", "cac", "ltv", "payback", "redline", "deal", "approval", "approvals", "regelwerk", "genehmigung", "genehmigungsgrenzen", "rabatt", "rabatte", "richtlinie", "richtlinien", "vertriebsrichtlinie"],
    expand: ["invoice", "contract", "customer", "support", "hiring", "recruiting", "lead", "sales", "project", "status", "meeting", "action", "stakeholder", "vendor", "scorecard", "finance", "financial", "pricing", "valuation", "forecast", "partnership", "procurement", "budget", "revenue"],
  },
  {
    id: "game-ai",
    label: "Game AI & NPC behavior",
    terms: ["gegner", "gegnerische", "gegnerischen", "gegnerisches", "npc", "npcs", "enemy", "enemies", "boss", "sichtkontakt", "sichtweite", "sicht", "sight", "perception", "wahrnehmung", "verhalten", "behavior", "behaviour", "verhaltensbaum", "behavior-tree", "behavior-trees", "state-machine", "zustandsautomat", "fsm", "goap", "pathfinding", "pfadfindung", "navmesh", "patrol", "chase", "verfolgung", "aggro"],
    expand: ["enemy", "npc", "ai", "behavior", "behaviour", "tree", "utility", "fsm", "state", "machine", "goap", "perception", "sight", "vision", "hearing", "steering", "pathfinding", "navmesh", "patrol", "chase", "target", "attack", "combat", "blackboard", "agent", "quirk", "decision"],
  },
  {
    id: "gameplay",
    label: "Gameplay, input & physics",
    terms: ["gameplay", "spielmechanik", "game-feel", "gamefeel", "input", "eingabe", "steuerung", "gamepad", "controller", "movement", "bewegung", "jump", "springen", "gravity", "schwerkraft", "physics", "physik", "kollision", "collision", "hitbox", "kamera", "camera", "platformer", "shooter", "puzzle", "combat", "kampf", "rpg", "roguelike", "level-design", "leveldesign", "spieler", "player", "game-loop", "spielgefühl", "spielgefuhl"],
    expand: ["gameplay", "mechanics", "input", "controller", "movement", "physics", "collision", "platformer", "camera", "feel", "loop", "combat", "player", "level", "design", "jump", "gravity", "steering", "character", "control", "animation"],
  },
  {
    id: "game-art",
    label: "Game art, audio & shaders",
    terms: ["shader", "shaders", "tilemap", "sprite", "sprites", "animation", "animationen", "particle", "particles", "partikel", "lighting", "beleuchtung", "game-art", "spielgrafik", "grafik", "sound", "audio", "musik", "music", "sfx", "sounddesign"],
    expand: ["shader", "tilemap", "sprite", "animation", "particle", "lighting", "audio", "sound", "asset", "visual", "texture", "art", "mesh", "material", "gltf", "scene", "canvas", "effect"],
  },
  {
    id: "character-rigging",
    label: "3D characters, rigging & avatar setup",
    terms: ["avatar", "avatars", "rig", "rigs", "rigging", "rigged", "rigger", "skeleton", "skeletons", "armature", "skinning", "skin", "skinned", "weight", "weights", "weighting", "weight-painting", "bone", "bones", "joint", "joints", "bind", "bindpose", "retarget", "retargeting", "mixamo", "maya", "blender", "morph", "morphs", "ik", "fk", "deform", "deformation", "charakter", "charaktere", "knochen", "skelett", "riggen", "animation", "animationen", "animieren", "spike", "spikes", "collapse", "collapses", "twist", "twists", "t-pose", "tpose", "bind-pose", "rest-pose", "foot-skate", "footskate", "gelenk", "gelenke", "arme", "haut", "verzerren", "verzerrt", "spiesst", "spiessen", "einknicken", "kollabiert", "kollabieren"],
    expand: ["avatar", "rig", "rigging", "rigged", "rigger", "skeleton", "armature", "skinning", "weight-painting", "blend-shapes", "humanoid", "retarget", "retargeting", "deform", "deformation", "ik", "fk", "animator", "gltf", "fbx"],
  },
  {
    id: "game-prod",
    label: "Game production & publishing",
    terms: ["game-jam", "gamejam", "vertical-slice", "steam", "itch", "publish", "veroffentlichen", "savegame", "spielstand", "multiplayer", "netzwerk", "networking", "game-economy", "wirtschaft", "economy", "balancing", "playtest", "spieltest", "spielkonzept", "gdd", "game-design-document", "save", "saves", "dupe", "cheat", "tampering"],
    expand: ["prototype", "vertical", "slice", "publish", "steam", "itch", "release", "save", "multiplayer", "network", "economy", "balance", "playtest", "build", "packaging", "scope", "milestone", "launch"],
  },
  {
    id: "dialogue",
    label: "Game dialogue & narrative branching",
    terms: ["dialogue", "dialog", "dialoge", "dialogbaum", "gesprach", "gesprache", "verzweigung", "verzweigungen", "branching", "ink", "yarn", "narrative", "quest-text", "questtext"],
    expand: ["dialogue", "dialog", "branching", "choice", "choices", "narrative", "conditions", "ink", "yarn"],
  },
  {
    id: "speech",
    label: "Speech & audio generation",
    terms: ["speech", "voiceover", "tts", "text-to-speech", "voice", "recording", "narration", "sprachaufnahme", "sprachaufnahmen", "sprachausgabe", "tondatei", "audioaufnahme", "vertont", "vertone", "sprecher", "transcribe", "transcription"],
    expand: ["speech", "voiceover", "audio", "tts", "narration", "transcription", "voice", "recording"],
  },
  {
    id: "cost",
    label: "Cloud cost & spend optimization",
    terms: ["cost", "costs", "kosten", "ausgaben", "spend", "spending", "bill", "budget", "einsparungen", "savings", "reservations", "reservation", "rightsize", "rightsizing", "cost-optimization", "kostenoptimierung"],
    expand: ["cost", "costs", "optimization", "savings", "spend", "budget", "bill", "azure", "reservation", "rightsize"],
  },
  {
    id: "schematic",
    label: "Scientific schematics & diagrams",
    terms: ["schematic", "schematics", "schema", "schemas", "diagram", "diagramm", "diagramme", "figure", "figures", "abbildung", "abbildungen", "flowchart", "workflow-diagram"],
    expand: ["schematic", "diagram", "figure", "illustration", "drawing", "workflow", "publication"],
  },
  {
    id: "image-generation",
    label: "Image generation & editing",
    terms: ["imagegen", "image-generation", "image generation", "raster", "bitmap", "illustration", "illustrations", "image", "images", "mockup", "mockups", "texture", "textures", "photo", "photos"],
    expand: ["image", "images", "raster", "bitmap", "illustration", "generate", "edit", "mockup", "texture"],
  },
  {
    id: "okr",
    label: "OKRs & goals",
    terms: ["okr", "okrs", "objective", "objectives", "key-result", "key-results", "key result", "key results", "quarterly", "cascade"],
    expand: ["okr", "okrs", "goal", "goals", "objective", "quarterly", "roadmap", "vision"],
  },
  {
    id: "arxiv",
    label: "arXiv & preprints",
    terms: ["arxiv", "preprint", "preprints", "scholarly"],
    expand: ["arxiv", "preprint", "preprints", "paper", "papers"],
  },
  {
    id: "office",
    label: "Documents, slides & spreadsheets",
    terms: ["pdf", "pdfs", "docx", "word", "xlsx", "excel", "spreadsheet", "spreadsheets", "pptx", "powerpoint", "presentation", "presentations", "slide", "slides", "deck", "notion", "obsidian", "confluence", "jira", "template", "templates", "poster", "posters", "pivot", "pivot-table", "pivot-tables", "pivot table", "pivot tables", "formula", "formulas", "formel", "bookmarks", "bookmark", "table-of-contents", "table of contents", "json-canvas", "canvas", "knap", "doc-coauthoring", "fillable", "prasentation", "prasentationen", "folien", "folie", "arbeitsmappe", "tabellenkalkulation", "formeln", "pivot-tabellen"],
    expand: ["pdf", "docx", "xlsx", "pptx", "document", "spreadsheet", "presentation", "slide", "deck", "notion", "obsidian", "template", "office", "word", "excel", "powerpoint"],
  },
  {
    id: "marketing",
    label: "Marketing & growth",
    terms: ["seo", "seo-audit", "seo audit", "copywriting", "copy", "pricing-page", "pricing page", "ab-test", "a/b test", "ab test", "conversion", "conversion-rate", "conversion rate", "cro", "signup", "signup-flow", "signup flow", "marketing-plan", "marketing plan", "editorial-calendar", "editorial calendar", "content-calendar", "content calendar", "redaktionsplan", "marketingplan", "launch", "campaign", "campaigns", "ads", "social", "email-sequence", "email sequence", "cold-email", "cold email", "churn", "retention", "referral", "affiliate", "influencer", "public-relations", "public relations", "press release", "schema", "json-ld", "site-architecture", "site architecture", "programmatic-seo", "programmatic seo", "aso", "traffic", "paywall", "paywalls", "backlink", "backlinks", "magnet", "lead-magnet", "redaktionsplan", "redaktion", "contentplan", "inhaltsplan", "publikationsplan", "content-kalender"],
    expand: ["marketing", "seo", "copy", "copywriting", "conversion", "cro", "campaign", "launch", "audience", "growth", "content", "landing", "ads", "email", "social", "traffic", "keyword"],
  },
  {
    id: "design",
    label: "Visual design",
    terms: ["branding", "logo", "farbe", "farben", "color", "colors", "typografie", "typography", "styleguide", "style", "visuell", "visual", "moodboard", "illustration", "icon", "icons", "palette", "design-system", "design system", "design-tokens", "design tokens", "typography", "hud", "menu", "game-ui", "game ui", "banner", "brand", "landingpage", "landing page", "image", "images", "bitmap", "illustration", "hero", "illustrations"],
    expand: ["design", "branding", "typography", "color", "visual", "ux", "ui", "style", "palette", "layout", "system", "tokens", "hud", "menu"],
  },
];

const CONCEPT_BY_TERM = new Map<string, string[]>();
for (const concept of CONCEPTS) {
  for (const term of concept.terms) {
    const list = CONCEPT_BY_TERM.get(term) ?? [];
    list.push(concept.id);
    CONCEPT_BY_TERM.set(term, list);
  }
  for (const token of [...concept.terms, ...concept.expand]) {
    const list = CONCEPT_BY_TERM.get(token) ?? [];
    if (!list.includes(concept.id)) list.push(concept.id);
    CONCEPT_BY_TERM.set(token, list);
  }
}

export const CONCEPT_BY_ID = new Map(CONCEPTS.map((c) => [c.id, c]));

const STOPWORDS = new Set([
  // German
  "aber", "alle", "allem", "allen", "aller", "alles", "als", "also", "am", "an", "ander", "andere", "anderem", "anderen", "anderer", "anderes", "auch", "auf", "aus", "bei", "beim", "bin", "bis", "bist", "da", "damit", "dann", "das", "dass", "dein", "deine", "dem", "den", "denn", "der", "des", "dessen", "dich", "die", "dies", "diese", "diesem", "diesen", "dieser", "dieses", "dir", "doch", "dort", "du", "durch", "ein", "eine", "einem", "einen", "einer", "eines", "einig", "einige", "er", "es", "etwas", "fur", "gegen", "gewesen", "hab", "habe", "haben", "hat", "hatte", "hatten", "hier", "hin", "hinter", "ich", "ihm", "ihn", "ihnen", "ihr", "ihre", "im", "in", "indem", "ins", "ist", "ja", "jede", "jedem", "jeden", "jeder", "jedes", "jetzt", "kann", "kannst", "kein", "keine", "keinem", "keinen", "keiner", "kann", "konnen", "kurz", "man", "mehr", "mein", "meine", "mich", "mir", "mit", "muss", "musst", "nach", "nachdem", "nein", "nicht", "nichts", "noch", "nun", "nur", "ob", "oder", "ohne", "sehr", "sein", "seine", "seinem", "seinen", "seiner", "seit", "selbst", "sich", "sie", "sind", "so", "solche", "soll", "sollen", "sollst", "sondern", "sonst", "uber", "um", "und", "uns", "unser", "unsere", "unter", "vom", "von", "vor", "war", "waren", "warst", "was", "weg", "weil", "weiter", "welche", "welchem", "welchen", "welcher", "welches", "wenn", "wer", "werde", "werden", "wie", "wieder", "will", "wir", "wird", "wirst", "wo", "wollen", "wollte", "wurde", "wurden", "zu", "zum", "zur", "zwar", "zwischen", "bitte", "hilf", "hilfe", "brauche", "mochte", "mochten", "gerne", "gern", "einen", "einer", "eines", "etwa", "schon", "mal", "eben", "eigentlich", "konkret", "folgende", "folgenden",
  // English
  "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are", "as", "at", "be", "because", "been", "before", "being", "below", "between", "both", "but", "by", "can", "cant", "could", "did", "do", "does", "doing", "dont", "down", "during", "each", "few", "for", "from", "further", "had", "has", "have", "having", "he", "her", "here", "hers", "herself", "him", "himself", "his", "how", "i", "if", "in", "into", "is", "it", "its", "itself", "just", "me", "more", "most", "my", "myself", "no", "nor", "not", "now", "of", "off", "on", "once", "only", "or", "other", "our", "ours", "ourselves", "out", "over", "own", "please", "same", "she", "should", "so", "some", "such", "than", "that", "the", "their", "theirs", "them", "themselves", "then", "there", "these", "they", "this", "those", "through", "to", "too", "under", "until", "up", "very", "was", "we", "were", "what", "when", "where", "which", "while", "who", "whom", "why", "will", "with", "would", "you", "your", "yours", "yourself", "yourselves", "need", "needs", "want", "wants", "help", "make", "build", "create", "write", "get", "use", "using", "used", "also", "really", "something", "someone", "thing", "things", "like", "good", "best", "new",
]);

const KEEP_SHORT = new Set(["ai", "ui", "ux", "db", "qa", "ci", "cd", "pr", "go", "js", "ts", "os", "ip", "io"]);

/**
 * Generic action verbs that say *what to do* but not *to what*. A query like
 * "fixing avatar rigging" must rank by its domain nouns (avatar, rigging), not
 * by the verb "fixing" matching every debugging/editing skill's name.
 */
const GENERIC_ACTION_TERMS = new Set([
  "fix", "fixes", "fixed", "fixing", "repair", "repairing", "improve", "improving", "update", "updating",
  "change", "changing", "modify", "modifying", "edit", "editing", "solve", "solving", "handle",
  "handling", "check", "checking", "review", "reviewing", "add", "adding", "remove", "removing", "delete",
  "build", "building", "create", "creating", "make", "making", "write", "writing", "implement", "implementing",
  "reparieren", "repariere", "beheben", "behebe", "korrigieren", "korrigiere", "verbessern", "verbessere",
  "andern", "aendern", "anpassen", "erstellen", "erstelle", "bauen", "baue", "machen", "mache", "prufen",
  "prufe", "uberprufen", "uberprufe",
]);

/** Per-expansion weight is damped by expansion count so one concept cannot swamp the query's own words. */
function conceptExpansionWeight(expansionCount: number): number {
  if (expansionCount <= 0) return 0;
  return Math.min(0.5, 0.9 / expansionCount);
}

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    // Keep "A/B test" searchable as one token ("ab") instead of dropping the letters as stopwords.
    .replace(/\ba\s*\/\s*b(?=[\s-]|$)/g, "ab")
    .replace(/ß/g, "ss")
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/œ/g, "oe")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

// Precompiled and cached: stemming is called for every token of every prepared
// skill, so recompiling regexes or repeating work on the same vocabulary is expensive.
const STEM_RULES: Array<[RegExp, string]> = [
  [/ational$/, "ate"],
  [/tional$/, "tion"],
  [/ization$/, "ize"],
  [/isation$/, "ize"],
  [/iveness$/, "ive"],
  [/fulness$/, "ful"],
  [/ousness$/, "ous"],
  [/keiten$/, ""],
  [/heiten$/, ""],
  [/schaften$/, ""],
  [/ungen$/, ""],
  [/ung$/, ""],
  [/keit$/, ""],
  [/heit$/, ""],
  [/lich$/, ""],
  [/isch$/, ""],
  [/ing$/, ""],
  [/edly$/, ""],
  [/ies$/, "y"],
  [/ied$/, "y"],
  [/ed$/, ""],
  [/es$/, ""],
  [/s$/, ""],
];

const globalForStemCache = globalThis as unknown as { __skilldeskStemCache?: Map<string, string> };
const stemCache = globalForStemCache.__skilldeskStemCache ?? new Map<string, string>();
globalForStemCache.__skilldeskStemCache = stemCache;

export function stemToken(token: string): string {
  if (token.length <= 4) return token;
  const cached = stemCache.get(token);
  if (cached !== undefined) return cached;
  let t = token;
  for (const [pattern, replacement] of STEM_RULES) {
    if (pattern.test(t)) {
      const next = t.replace(pattern, replacement);
      if (next.length >= 3) {
        t = next;
        break;
      }
    }
  }
  if (stemCache.size >= 50_000) stemCache.clear();
  stemCache.set(token, t);
  return t;
}

export function rawTokens(input: string): string[] {
  const normalized = normalizeText(input);
  if (!normalized) return [];
  return normalized.split(" ").filter(Boolean);
}

export function contentTokens(input: string): string[] {
  const tokens = rawTokens(input);
  const out: string[] = [];
  for (const token of tokens) {
    if (STOPWORDS.has(token)) continue;
    if (token.length < 2 && !KEEP_SHORT.has(token)) continue;
    out.push(token);
  }
  return out;
}

export function tokenStems(tokens: string[]): string[] {
  return tokens.map(stemToken);
}

export interface QueryTerm {
  term: string;
  weight: number;
  kind: "original" | "stem" | "concept";
}

export interface QueryAnalysis {
  raw: string;
  normalized: string;
  tokens: string[];
  stems: string[];
  concepts: string[];
  expanded: string[];
  terms: QueryTerm[];
  language: "de" | "en" | "unknown";
  isQuestion: boolean;
}

const GERMAN_HINTS = new Set(["ich", "bitte", "und", "fur", "mit", "der", "die", "das", "ein", "eine", "ist", "soll", "muss", "brauche", "hilfe", "bei", "den", "dem", "wie", "kann", "wir", "auf", "aus", "von", "nicht", "oder", "erstelle", "baue", "analysiere", "prufe", "mein", "meine", "meinen", "unser", "unsere", "warum", "welche", "welcher", "welches", "fur", "uber", "nach", "vor", "wahrend"]);
const ENGLISH_HINTS = new Set(["the", "and", "for", "with", "please", "help", "need", "want", "how", "to", "my", "our", "create", "build", "analyze", "analyse", "review", "write", "fix", "why", "which", "what", "should", "could", "would", "this", "that", "from", "into", "about", "before", "after", "improve", "plan", "draft", "check"]);

function detectLanguage(text: string): "de" | "en" | "unknown" {
  const tokens = rawTokens(text);
  let de = 0;
  let en = 0;
  for (const token of tokens) {
    if (GERMAN_HINTS.has(token)) de += 1;
    if (ENGLISH_HINTS.has(token)) en += 1;
  }
  // Umlauts are a strong signal even though they are normalised above.
  if (/[äöüß]/i.test(text)) de += 2;
  if (de === 0 && en === 0) return "unknown";
  return de >= en ? "de" : "en";
}

export function analyzeQuery(input: string): QueryAnalysis {
  const trimmed = input.trim();
  const normalized = normalizeText(trimmed);
  const tokens = contentTokens(trimmed);
  const stems = tokenStems(tokens);
  const tokenSet = new Set(tokens);
  const stemSet = new Set(stems);

  const conceptSet = new Set<string>();
  for (const token of tokens) {
    const byTerm = CONCEPT_BY_TERM.get(token);
    if (byTerm) for (const id of byTerm) conceptSet.add(id);
    const stem = stemToken(token);
    const byStem = CONCEPT_BY_TERM.get(stem);
    if (byStem) for (const id of byStem) conceptSet.add(id);
  }
  const concepts = [...conceptSet];

  const expandedWeights = new Map<string, number>();
  for (const id of concepts) {
    const concept = CONCEPT_BY_ID.get(id);
    if (!concept) continue;
    const weight = conceptExpansionWeight(concept.expand.length);
    for (const term of concept.expand) {
      const stem = stemToken(term);
      if (tokenSet.has(term) || stemSet.has(stem)) continue;
      const existing = expandedWeights.get(term) ?? 0;
      if (weight > existing) expandedWeights.set(term, weight);
    }
  }
  const expanded = [...expandedWeights.keys()];

  const terms: QueryTerm[] = [];
  const seen = new Set<string>();
  const addTerm = (term: string, weight: number, kind: QueryTerm["kind"]) => {
    const key = `${kind}:${term}`;
    if (seen.has(key)) return;
    seen.add(key);
    terms.push({ term, weight, kind });
  };
  // Unique tokens keep the first occurrence; repeated words add a little weight.
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  for (const [token, count] of counts) {
    const generic = GENERIC_ACTION_TERMS.has(token);
    const baseWeight = generic ? 0.25 : 1;
    addTerm(token, baseWeight + Math.min(0.4, (count - 1) * 0.15), "original");
    const stem = stemToken(token);
    if (stem !== token) addTerm(stem, generic ? 0.15 : 0.7, "stem");
  }
  for (const term of expanded) {
    addTerm(term, expandedWeights.get(term) ?? 0.5, "concept");
  }

  const isQuestion = /\?$/.test(trimmed) || /^(wie|was|warum|wieso|welche|welcher|welches|how|what|why|which|when|where|who|can|could|should|is|are|do|does)\b/i.test(trimmed);

  return {
    raw: trimmed,
    normalized,
    tokens,
    stems,
    concepts,
    expanded,
    terms,
    language: detectLanguage(trimmed),
    isQuestion,
  };
}

export function slugify(input: string): string {
  const base = normalizeText(input).replace(/\s+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  return base || `skill-${sha256Hex(input).slice(0, 8)}`;
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export function shortHash(input: string, length = 12): string {
  return sha256Hex(input).slice(0, length);
}

/** FNV-1a 32-bit hash — deterministic and fast for feature hashing. */
export function hash32(input: string, seed = 0x811c9dc5): number {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function buildSearchText(fields: {
  name: string;
  summary: string;
  category: string;
  domain?: string;
  tags: string[];
  tools: string[];
  triggers: string[];
  whenToUse?: string;
}): string {
  return normalizeText(
    [fields.name, fields.summary, fields.whenToUse ?? "", fields.category, fields.domain ?? "", ...fields.tags, ...fields.tools, ...fields.triggers].join(" "),
  );
}

export function trigramSet(input: string): Set<string> {
  const normalized = /^[a-z0-9 ]+$/.test(input) ? input : normalizeText(input);
  const s = ` ${normalized} `;
  const grams = new Set<string>();
  if (s.length < 3) {
    if (s.trim()) grams.add(s.trim());
    return grams;
  }
  for (let i = 0; i <= s.length - 3; i += 1) grams.add(s.slice(i, i + 3));
  return grams;
}

export function diceSets(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let overlap = 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const item of small) if (large.has(item)) overlap += 1;
  return (2 * overlap) / (a.size + b.size);
}

export function trigramSimilarity(a: string, b: string): number {
  return diceSets(trigramSet(a), trigramSet(b));
}

export function randomToken(bytes = 24): string {
  return randomBytes(bytes).toString("base64url");
}

export function truncate(input: string, max: number): string {
  if (input.length <= max) return input;
  return `${input.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}
