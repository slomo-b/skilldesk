/**
 * SkillDesk taxonomy.
 *
 * `category` (task type) answers "what kind of work does this skill help with?".
 * `domain` (field) answers "in which field is that work done?".
 * Origin (repository, author, license) is attribution metadata and never a category.
 */

export interface TaskTypeDef {
  slug: string;
  name: string;
  description: string;
}

export interface DomainDef {
  slug: string;
  name: string;
  description: string;
}

export const TASK_TYPES: TaskTypeDef[] = [
  { slug: "build", name: "Build & Implement", description: "Implement features, components, integrations and game content." },
  { slug: "debug", name: "Debug & Fix", description: "Reproduce failures, find root causes and fix them reliably." },
  { slug: "review", name: "Review & Improve", description: "Review, simplify and improve code, content and outcomes." },
  { slug: "test", name: "Test & QA", description: "Test strategy, test cases, automation and quality assurance." },
  { slug: "design", name: "Design & UX", description: "Shape interfaces, brands, game feel and visual systems." },
  { slug: "plan", name: "Plan & Architect", description: "Structure products, architecture, projects and decisions." },
  { slug: "research", name: "Research & Analyze", description: "Research, investigate, analyze and contextualize." },
  { slug: "write", name: "Write & Communicate", description: "Write documents, copy, explanations and messages." },
  { slug: "market", name: "Market & Grow", description: "SEO, campaigns, audiences, launch and growth." },
  { slug: "business", name: "Run & Sell", description: "Finance, legal, customers, people and business operations." },
  { slug: "deploy", name: "Deploy & Automate", description: "Containers, CI/CD, cloud, monitoring and operations." },
  { slug: "secure", name: "Secure & Comply", description: "Security, privacy, risk and compliance." },
  { slug: "ai", name: "Build AI & Agents", description: "Prompts, RAG, agents, MCP, evals and AI integrations." },
  { slug: "data", name: "Data & Databases", description: "Databases, queries, pipelines, analysis and visualization." },
  { slug: "office", name: "Create Documents & Slides", description: "PDF, Word, Excel, presentations and knowledge notes." },
];

export const TASK_TYPE_BY_NAME = new Map(TASK_TYPES.map((t) => [t.name, t]));
export const TASK_TYPE_BY_SLUG = new Map(TASK_TYPES.map((t) => [t.slug, t]));

export const DOMAINS: DomainDef[] = [
  { slug: "web-development", name: "Web Development", description: "Frontend, fullstack, browser, accessibility and web performance." },
  { slug: "game-development", name: "Game Development", description: "Game design, engines, gameplay, art, audio and production." },
  { slug: "software-engineering", name: "Software Engineering", description: "Architecture, code quality, APIs and engineering workflows." },
  { slug: "backend-data", name: "Backend & Data", description: "Databases, SQL, caching, queues, pipelines and analytics." },
  { slug: "devops-cloud", name: "DevOps & Cloud", description: "Containers, CI/CD, cloud platforms, deployment and operations." },
  { slug: "ai-agents", name: "AI & Agents", description: "LLM applications, agents, RAG, MCP and evaluation." },
  { slug: "security-compliance", name: "Security & Compliance", description: "AppSec, cloud security, forensics, privacy and compliance." },
  { slug: "design-ux", name: "Design & UX", description: "UI/UX, design systems, brand, visual design and craft." },
  { slug: "mobile-apps", name: "Mobile & App Development", description: "Flutter, Dart, Expo, React Native, builds and app stores." },
  { slug: "product-business", name: "Product & Business", description: "Product management, projects, finance and business operations." },
  { slug: "marketing-growth", name: "Marketing & Growth", description: "SEO, copywriting, CRO, ads, email and growth." },
  { slug: "content-communication", name: "Content & Communication", description: "Technical writing, documentation and communication." },
  { slug: "office-productivity", name: "Office & Productivity", description: "Documents, slides, spreadsheets, PDFs and knowledge bases." },
  { slug: "science-research", name: "Science & Research", description: "Scientific computing, bioinformatics, chemistry and statistics." },
];

export const DOMAIN_BY_NAME = new Map(DOMAINS.map((d) => [d.name, d]));
export const DOMAIN_BY_SLUG = new Map(DOMAINS.map((d) => [d.slug, d]));

const DOMAIN_DEFAULT_TASK: Record<string, string> = {
  "Web Development": "build",
  "Game Development": "build",
  "Software Engineering": "build",
  "Backend & Data": "data",
  "DevOps & Cloud": "deploy",
  "AI & Agents": "ai",
  "Security & Compliance": "secure",
  "Design & UX": "design",
  "Mobile & App Development": "build",
  "Product & Business": "plan",
  "Marketing & Growth": "market",
  "Content & Communication": "write",
  "Office & Productivity": "office",
  "Science & Research": "research",
};

type Rule = [taskType: string, pattern: RegExp, weight: number];

/**
 * Signal words are evaluated against name (high weight), path (medium) and
 * description (normal). Rules describe the kind of work, not the source repo.
 */
const RULES: Rule[] = [
  // Debug & Fix
  ["debug", /\b(debug|debugging|troubleshoot\w*|root[- ]cause|bug[- ]?(fix|fixing|report|triage|hunt\w*)|fix(ing)? (a |the |my )?(bug|error|issue|build|test|crash|fail\w*|layout|flaky)|hotfix|crash(es|ing)?|exception|stack ?trace|error recovery|diagnos\w*|parse errors?|runtime errors?|broken|fails? to|failing|flaky|reproduc\w*)\b/g, 2.2],
  // Test & QA
  ["test", /\b(test|tests|testing|qa|quality assurance|playwright|cypress|jest|vitest|pytest|e2e|end[- ]to[- ]end|unit tests?|integration tests?|widget tests?|smoke tests?|regression tests?|coverage|test plan\w*|test strategy|test setup|test helpers?|test evidence|test flakiness|playtest\w*|qa[- ]plan|benchmark\w*)\b/g, 2.0],
  // Review & Improve
  ["review", /\b(review|code[- ]?review|critique|design review|ux review|audit|assessment|assess\w*|refactor\w*|simplif\w*|legacy|tech(nical)? debt|clean[- ]?up|code quality|maintainab\w*|consistency|lint\w*|deprecat\w*|optimi[sz]\w*|improve codebase|architecture review|design quality|quality assurance?)\b/g, 1.8],
  // Design & UX
  ["design", /\b(ui\/ux|ui|ux|visual design|interface design|frontend design|design system|design tokens?|wireframe\w*|prototype|prototyping|mockup\w*|brand(ing)?|logo|typography|colour|color palette|theme|banner|slides? design|illustration|mascot|art direction|art bible|game art|level design|narrative design|character design|game ui|game visuals|game feel|audio design|sound design|music|animation|motion design|creative direction|aesthetic\w*|taste|canvas design|algorithmic art)\b/g, 2.0],
  // Plan & Architect
  ["plan", /\b(plan|planning|architecture|architect\w*|technical design|design doc\w*|rfc|prd|product requirements?|requirements?|roadmap|specification|spec|strategy|strategic|backlog|sprint|epics?|user stories|story mapping|milestones?|scope|scoping|estimat\w*|prioriti[sz]\w*|brainstorm\w*|project management|program management|product manager|product owner|scrum|agile|workflow design|task breakdown|decision log|decision framework|orchestrat\w*|coordination|stakeholder\w*|product discovery|experiment design|test strategy? no|information architecture)\b/g, 1.9],
  // Research & Analyze
  ["research", /\b(research|recherche|analy[sz]e|analysis|analytics|investigat\w*|explor\w*|survey|literature|paper|papers|academic|study|studies|experiment\w*|synthesis|insight\w*|competitive (analysis|research|intel\w*)|market research|forecast\w*|statistic\w*|eda|diagnostic\w*|literature review|deep research|data exploration|meta[- ]analysis|systematic review)\b/g, 1.9],
  // Write & Communicate
  ["write", /\b(write|writing|draft|drafting|documentation|docs|readme|guide|manual|copy|copywriting|content (writing|strategy|design)|article|blog|newsletter|translation|translate|locali[sz]ation|edit(ing|or)?|proofread\w*|humani[sz]\w*|rewrite|summar\w*|release notes|changelog|patch notes|meeting (notes|intelligence)|minutes|internal comms|communication|presentation|storytelling|email sequences?|cold email|support replies?|customer (reply|responses?|emails?))\b/g, 1.8],
  // Market & Grow
  ["market", /\b(marketing|seo|search engine optimi[sz]ation|ads|advertising|ad creative|campaign\w*|growth|conversion rate|cro|landing page|funnel|social media|linkedin|twitter|email marketing|newsletter growth|go[- ]to[- ]market|gtm|publish\w*|steam|itch\.io|launch plan|audience|outreach|backlink\w*|keyword research|programmatic seo|pricing page|positioning|copywriting)\b/g, 1.9],
  // Run & Sell
  ["business", /\b(finance|financial|invoic\w*|accounting|bookkeeping|contract\w*|legal|sales|selling|lead qualification|leads?|customer success|support (ops|ticket\w*)|complaint\w*|hiring|recruit\w*|candidate\w*|onboarding|compensation|procurement|vendor|supplier|operations|okrs?|kpis?|board (deck|meeting|prep)|ceo|cfo|coo|cto|advisor|revenue|deal desk|proposal\w*|rfp|partnership\w*|budget\w*|forecast|risk assessment|investment|fundraising|investor|startup|business (model|plan|operations|growth)|tax|payroll|commercial|pricing strateg\w*|sla|capacity planning|process map\w*|admin(istration)?|back[ -]?office|atlassian|sharepoint|workspace admin\w*)\b/g, 2.0],
  // Deploy & Automate
  ["deploy", /\b(deploy\w*|ci\/cd|ci pipelines?|cd pipelines?|github actions|gitlab ci|docker\w*|container\w*|kubernetes|k8s|helm|terraform|cloudflare|cloud (infra\w*|architecture|deploy\w*|migration|ops|security? no)|azure|aws|gcp|serverless|workers|wrangler|netlify|vercel|render|eas (build|hosting|update|workflows|observe)|eas[- ]|hosting|infrastructure|devops|sre|monitoring|observability|log (analysis|management)|alerting|backup\w*|restore|incident (response|command|timeline)|outage|downtime|rollout|scaling|traefik|proxy|nginx|linux server|vps|coolify|self[- ]host\w*|cloud[- ]solution|platform engineering|pipeline automation|github issue)\b/g, 1.9],
  // Secure & Comply
  ["secure", /\b(security|secure|vulnerabilit\w*|threat model\w*|hardening|harden\w*|owasp|cve\w*|penetration|pentest|red team\w*|blue team\w*|purple team\w*|forensic\w*|malware|ransomware|phishing|zero trust|iam|oauth|authentication|authorization|rbac|secrets? (management|scanning)|encryption|cryptograph\w*|privacy|gdpr|dsgvo|dsfa|compliance|iso 27001|soc 2|pci[- ]dss|hipaa|governance|risk assessment|incident response|firewall|waf|intrusion|detection rules?|siem|soc|supply chain security|api security|access control|data protection|ai guardrails|llm guardrails|prompt injection|tool poisoning|security audit|threat intelligence|vulnerability management|attack surface|backup integrity|immutable backup)\b/g, 2.1],
  // Build AI & Agents
  ["ai", /\b(ai|llm|llms|llm[- ]|prompt engineering|prompting|system prompt|rag|retrieval[- ]augmented|embedding\w*|fine[- ]tuning|finetuning|mcp|model context protocol|langchain|langgraph|openai|anthropic claude|claude api|chatgpt|gpt|copilot sdk|foundry|ai[- ]?gateway|azure-ai|ai agent\w*|agents?[- ](sdk|framework|toolkit|builder)|agent orchestration|agentic|multi[- ]agent|subagent\w*|tool calling|function calling|llm evaluation|eval suite|evaluation harness|guardrails|hallucination\w*|ai model\w*|vector (search|database)|generative ai|computer vision|speech|transcri\w*|llm red team\w*|promptfoo)\b/g, 2.0],
  // Data & Databases
  ["data", /\b(data|dataset\w*|database\w*|sql|postgres(ql)?|mysql|sqlite|duckdb|schema design|database schema|migration\w*|query optimi[sz]\w*|database quer\w*|etl|elt|data pipeline\w*|dbt|data warehouse\w*|analytics engineering|pandas|polars|dask|numpy|dataframe\w*|data visuali[sz]\w*|chart\w*|dashboard\w*|statistic\w*|regression|classification|clustering|bioinformatics|genomic\w*|proteomic\w*|chem(informatics|istry)|scanpy|anndata|jupyter|notebook\w*|web scraping|scraper|crawler|data extraction|spreadsheet analysis|data quality|data modeling|data engineering|storage account\w*|vector database)\b/g, 1.9],
  // Office / documents
  ["office", /\b(pdf|docx|word document\w*|excel|xlsx|spreadsheets?|powerpoint|pptx|slide decks?|presentations?|obsidian|notion|knowledge base|personal knowledge|meeting notes? no|document (creation|processing|generation)|fillable forms?|mail merge|templates?)\b/g, 1.9],
  // Build (intentionally broad and lower-weight; domain defaults reinforce it)
  ["build", /\b(implement\w*|build\w*|scaffold\w*|set ?up|configure|configuring|install\w*|integrat\w*|develop\w*|create|creating|add|adding|generat\w*|code|component\w*|feature\w*|app|api|endpoint\w*|route\w*|hook\w*|form\w*|layout\w*|responsive|state management|frontend|backend|fullstack|full[- ]stack|game loop|gameplay|player controller|physics|shader\w*|tilemap|multiplayer|networking|save system\w*|procedural generation|ai behavior|state machine|vertical slice|prototype)\b/g, 0.95],
];

function normalizeTaskText(input: string): string {
  return input
    .toLowerCase()
    .replace(/<[^>]+>/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[^\p{L}\p{N}\/+#.-]+/gu, " ");
}

function scoreText(taskType: string, pattern: RegExp, text: string): number {
  if (!text) return 0;
  const matches = text.match(pattern);
  return matches ? matches.length : 0;
}

export interface TaskClassificationInput {
  name: string;
  description: string;
  path?: string;
  domain?: string;
}

/**
 * Deterministic task-type classification. Strong domain invariants (security,
 * office) win; everything else is scored from the actual task wording in the
 * skill name, path and description.
 */
export function classifyTaskType(input: TaskClassificationInput): string {
  const name = normalizeTaskText(input.name);
  const path = normalizeTaskText(input.path ?? "");
  const rawDescription = input.description || "";
  // The first part of the description states the job; the tail often lists
  // triggers and "not for" hints that would add noise.
  const description = normalizeTaskText(rawDescription.slice(0, 700));
  const domain = input.domain ?? "";

  // Hard domain bounds for fields whose skills map unambiguously to one task type.
  if (domain === "Security & Compliance") return "secure";
  if (domain === "Office & Productivity") return "office";
  if (domain === "Marketing & Growth") return "market";
  if (domain === "Content & Communication") return "write";

  const scores = new Map<string, number>();
  const add = (type: string, value: number) => {
    if (value <= 0) return;
    scores.set(type, (scores.get(type) ?? 0) + value);
  };

  for (const [type, pattern, weight] of RULES) {
    // Game AI (enemy behaviour, pathfinding) is game development, not LLM engineering.
    if (type === "ai" && domain === "Game Development") continue;
    // Patterns use /g with String.match(), which is stateless in this form.
    const nameMatches = scoreText(type, pattern, name);
    const pathMatches = scoreText(type, pattern, path);
    const descMatches = Math.min(3, scoreText(type, pattern, description));
    if (nameMatches > 0) add(type, weight * (1.6 + 0.9 * Math.min(2, nameMatches - 1)));
    if (pathMatches > 0) add(type, weight * 0.6 * Math.min(3, pathMatches));
    // Descriptions are noisy: a single word such as "production" or "growth" must
    // not overrule what the skill is actually for.
    if (descMatches > 0) add(type, weight * (0.3 + 0.2 * descMatches));
  }

  // Phrase overrides that are easy to get wrong with single-word rules.
  if (/(api|database|schema|system|technical) design\b/.test(name)) add("plan", 5.2);
  if (/\bdesign system\b/.test(name)) add("design", 3.5);
  if (/\b(design|designing) (a |the )?(game|level|ui|ux|interface|brand|visual|landing|page|poster|slide|theme|system)/.test(name)) add("design", 2.2);
  if (/\b(game[- ]?design|level[- ]?design|art bible|game ui|game visuals|audio design|sound design|narrative|character)/.test(name)) add("design", 2.4);
  if (/\b(test[- ]?(plan|strategy|setup|evidence|flakiness|helpers)|qa[- ]?plan|playtest)/.test(name)) add("test", 3.0);
  if (/\b(bug|debug|troubleshoot|hotfix|fix)\b/.test(name)) add("debug", 2.6);
  if (/\b(review|audit|critique|refactor|simplif|legacy|debt|audit)\b/.test(name) && domain !== "Security & Compliance") add("review", 2.0);
  if (/\b(research|survey|study|literature|paper|deep ?read|analysis|analy[sz]e|benchmark|playtest report|usability test)\b/.test(name)) add("research", 2.2);
  if (/\b(product manager|product owner|roadmap|sprint|backlog|epic|story|stories|scrum|project plan|project manager|pm\b|prd|requirements|architecture|strategy|decision|estimate|scoping|milestone|discovery)\b/.test(name)) add("plan", 2.2);
  if (/\b(seo|ads|campaign|growth|cro|landing page|pricing page|copywriting|content strateg|email sequence|linkedin|marketing|publish|steam|itch|launch)\b/.test(name)) add("market", 2.4);
  if (/\b(invoice|contract|finance|financial|sales|lead|customer|support|hiring|recruit|candidate|vendor|procurement|pricing strateg|commercial|deal|rfp|proposal|advisor|cfo|ceo|coo|cto|revenue|payroll|tax|legal|compliance)\b/.test(name) && domain !== "Security & Compliance") add("business", 2.2);
  if (/\b(deploy|deployment|docker|container|kubernetes|terraform|coolify|cloudflare|azure|aws|gcp|cloud|ci[- ]?cd|pipeline|monitoring|observability|backup|restore|incident|hosting|eas|expo|flutter|release)\b/.test(name) && domain !== "Design & UX" && domain !== "Content & Communication" && domain !== "Marketing & Growth" && domain !== "Product & Business" && domain !== "Office & Productivity") add("deploy", 2.0);
  if (/\b(ai|llm|prompt|rag|agent|mcp|embedding|fine[- ]?tun|eval|guardrail|openai|claude|chatgpt|foundry|langchain)\b/.test(name) && domain !== "Security & Compliance" && domain !== "Game Development") add("ai", 2.0);
  if (domain === "AI & Agents" && /(^| )(ai|llm|mcp|agent|agents|gateway|aigateway|foundry|prompt|rag|copilot|claude|openai)( |$)/.test(name)) add("ai", 7);
  if (domain === "Product & Business" && /(hig|human interface|design)/.test(name)) add("design", 5);
  if (/\b(sql|postgres|database|schema|query|data|etl|dbt|pandas|polars|duckdb|analytics|visuali[sz]|statistic|bioinformatic|scanpy|genom|cheminformatics|notebook)\b/.test(name) && domain !== "Office & Productivity") add("data", 1.8);
  if (/\b(pdf|docx|xlsx|pptx|excel|powerpoint|slides?|spreadsheet|obsidian|notes|notion|document)\b/.test(name) && domain !== "Software Engineering" && domain !== "Web Development") add("office", 2.0);
  if (/\b(write|writing|draft|documentation|docs|readme|copy|content|translation|locali[sz]|edit|humani[sz]|email|newsletter|release notes|changelog|meeting|communication|summar)\b/.test(name) && domain !== "Marketing & Growth" && domain !== "Office & Productivity") add("write", 1.7);
  if (/\b(implement|build|scaffold|create|component|setup|configure|integrat|form|layout|page|api|endpoint|game|gameplay|shader|multiplayer|save|input|physics|prototype|app)\b/.test(name)) add("build", 1.2);

  // Domain default is a strong prior; explicit task wording in the skill name can overrule it.
  add(DOMAIN_DEFAULT_TASK[domain] ?? "build", 2.2);

  let bestType = DOMAIN_DEFAULT_TASK[domain] ?? "build";
  let bestScore = -Infinity;
  const tieOrder = ["secure", "office", "debug", "test", "review", "design", "plan", "research", "write", "market", "business", "deploy", "ai", "data", "build"];
  for (const type of tieOrder) {
    const score = scores.get(type) ?? 0;
    if (score > bestScore + 1e-9) {
      bestScore = score;
      bestType = type;
    }
  }
  return bestType;
}

export function taskTypeName(slug: string): string {
  return TASK_TYPE_BY_SLUG.get(slug)?.name ?? "Build & Implement";
}

export function taskTypeSlug(value: string): string | undefined {
  const byName = TASK_TYPES.find((t) => t.name.toLowerCase() === value.toLowerCase());
  if (byName) return byName.slug;
  return TASK_TYPES.find((t) => t.slug === value.toLowerCase())?.slug;
}

export function allTaskTypeNames(): string[] {
  return TASK_TYPES.map((t) => t.name);
}
