#!/usr/bin/env tsx
/**
 * Syncs curated GitHub agent-skill repositories into content/catalog/.
 *
 * - Uses blobless git clones so huge repositories are never fully downloaded.
 * - Mirrors only SKILL.md files; scripts/assets/references stay upstream.
 * - Organises skills by task type (category) and field (domain), never by source.
 * - Enriches frontmatter with tags, tools, triggers, examples and risk.
 * - Writes catalog/manifest.json, catalog/ATTRIBUTION.md and license notices.
 *
 * Usage: npm run catalog:sync [-- --refresh] [-- --only=key] [-- --dry-run]
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

import {
  allTaskTypeNames,
  classifyTaskType,
  DOMAIN_BY_NAME,
  DOMAINS,
  TASK_TYPE_BY_NAME,
  TASK_TYPE_BY_SLUG,
} from "../src/lib/taxonomy";
import { contentTokens, normalizeText, slugify, truncate } from "../src/lib/text";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const cacheRoot = process.env.SKILLDESK_CATALOG_CACHE || path.join(os.tmpdir(), "skilldesk-catalog-cache");

interface SourceDef {
  key: string;
  name: string;
  repo: string;
  branch: string;
  stars: number;
  attribution: string;
  license: string | null;
  licensePerSkill?: boolean;
  licenseFallback?: string;
  skipMissingLicense?: boolean;
  defaultTaskType?: string;
  defaultDomain: string;
  include: string[];
  exclude?: string[];
  priority?: string[];
  domainRules?: Array<{ pattern: string; domain: string }>;
}

interface CatalogConfig {
  version: number;
  updatedAt: string;
  note?: string;
  sources: SourceDef[];
}

interface ManifestSkill {
  slug: string;
  name: string;
  taskType: string;
  taskTypeSlug: string;
  domain: string;
  domainSlug: string;
  repo: string;
  path: string;
  sourceUrl: string;
  license: string;
  commit: string;
  contentHash: string;
}

interface SourceReport {
  key: string;
  name: string;
  repo: string;
  branch: string;
  commit: string;
  stars: number;
  attribution: string;
  license: string;
  count: number;
  selected: number;
  skipped: Array<{ path: string; reason: string }>;
}

const args = new Set(process.argv.slice(2));
const refresh = args.has("--refresh");
const dryRun = args.has("--dry-run");
const onlyArg = [...args].find((arg) => arg.startsWith("--only="));
const onlyKey = onlyArg ? onlyArg.slice("--only=".length) : null;

const config = JSON.parse(readFileSync(path.join(root, "catalog", "sources.json"), "utf8")) as CatalogConfig;

function runGit(cwd: string, gitArgs: string[]): string {
  return execFileSync("git", ["-C", cwd, ...gitArgs], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function ensureRepo(source: SourceDef): { dir: string; commit: string; files: string[] } {
  const dir = path.join(cacheRoot, source.key);
  if (!existsSync(path.join(dir, ".git"))) {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(path.dirname(dir), { recursive: true });
    execFileSync(
      "git",
      ["clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout", "--branch", source.branch, `https://github.com/${source.repo}.git`, dir],
      { stdio: ["ignore", "pipe", "pipe"], timeout: 180_000 },
    );
  } else if (refresh) {
    try {
      runGit(dir, ["fetch", "-q", "--depth", "1", "origin", source.branch]);
      runGit(dir, ["reset", "--soft", "FETCH_HEAD"]);
    } catch (error) {
      console.warn(`  ! fetch failed for ${source.key}, using cached commit: ${(error as Error).message.split("\n")[0]}`);
    }
  }
  const commit = runGit(dir, ["rev-parse", "HEAD"]).trim();
  const files = runGit(dir, ["ls-tree", "-r", "--name-only", "HEAD"]).split("\n").filter(Boolean);
  return { dir, commit, files };
}

function hydrate(dir: string, paths: string[]): void {
  const unique = [...new Set(paths)];
  for (let i = 0; i < unique.length; i += 80) {
    runGit(dir, ["checkout", "-f", "HEAD", "--", ...unique.slice(i, i + 80)]);
  }
}

function detectLicenseText(text: string): string | null {
  if (/Apache License\s*,?\s*Version 2\.0/i.test(text) || /Licensed under the Apache License, Version 2\.0/i.test(text)) return "Apache-2.0";
  if (/MIT License/i.test(text) || /Permission is hereby granted, free of charge/i.test(text)) return "MIT";
  if (/BSD 3-Clause/i.test(text) || /Neither the name of/i.test(text)) return "BSD-3-Clause";
  if (/GNU GENERAL PUBLIC LICENSE/i.test(text)) return "GPL (see source)";
  return null;
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "")).filter(Boolean);
  }
  if (typeof value === "string") {
    return value.split(/[,\n]/).map((v) => v.trim()).filter(Boolean);
  }
  return [];
}

const ACRONYMS: Record<string, string> = {
  ai: "AI", api: "API", apis: "APIs", aws: "AWS", a11y: "A11y", cdn: "CDN", ci: "CI", cd: "CD", cli: "CLI", cms: "CMS", crud: "CRUD", css: "CSS", csv: "CSV", cta: "CTA", cv: "CV", cva: "CVA", dbt: "dbt", db: "DB", dns: "DNS", dom: "DOM", dx: "DX", e2e: "E2E", erp: "ERP", etl: "ETL", figma: "Figma", gdscript: "GDScript", git: "Git", github: "GitHub", gdpr: "GDPR", graphql: "GraphQL", grpc: "gRPC", html: "HTML", http: "HTTP", https: "HTTPS", iac: "IaC", iam: "IAM", ios: "iOS", ip: "IP", ir: "IR", jira: "Jira", json: "JSON", jvm: "JVM", jwt: "JWT", k8s: "K8s", kpi: "KPI", kql: "KQL", llm: "LLM", llms: "LLMs", lcp: "LCP", mcp: "MCP", ml: "ML", mssql: "MSSQL", mysql: "MySQL", nextjs: "Next.js", nginx: "Nginx", nlp: "NLP", oauth: "OAuth", oidc: "OIDC", openai: "OpenAI", orm: "ORM", pdf: "PDF", php: "PHP", playwright: "Playwright", postgres: "Postgres", postgresql: "PostgreSQL", pr: "PR", prd: "PRD", prisma: "Prisma", python: "Python", pwa: "PWA", qa: "QA", rag: "RAG", rbac: "RBAC", react: "React", redis: "Redis", rest: "REST", roi: "ROI", rpc: "RPC", rust: "Rust", s3: "S3", saas: "SaaS", saml: "SAML", sdk: "SDK", seo: "SEO", smtp: "SMTP", soc: "SOC", sql: "SQL", sre: "SRE", sso: "SSO", ssl: "SSL", supabase: "Supabase", svg: "SVG", swift: "Swift", tailwind: "Tailwind", tdd: "TDD", terraform: "Terraform", tls: "TLS", ts: "TS", typescript: "TypeScript", ui: "UI", ux: "UX", vite: "Vite", vps: "VPS", vue: "Vue", wcag: "WCAG", web: "Web", webhook: "Webhooks", webpack: "Webpack", ws: "WS", xml: "XML", xss: "XSS", yaml: "YAML",
};

function titleize(slug: string): string {
  return slug
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLowerCase();
      if (ACRONYMS[lower]) return ACRONYMS[lower];
      if (word.length <= 2 && lower === word) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function collapse(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** Display title as shown in the Markdown preview on GitHub: the first H1 outside code fences. */
function githubTitleFromBody(body: string): string | null {
  let inFence = false;
  for (const line of body.split(/\r?\n/)) {
    if (/^\s*`{3,}/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = line.match(/^ {0,3}#(?!#)\s+(.+?)\s*#*\s*$/);
    if (!match) continue;
    const rawTitle = match[1].trim();
    if (/^<[^>]+>$/.test(rawTitle)) return null;
    const title = collapse(
      rawTitle
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/[*_~]+/g, ""),
    );
    return title.length >= 2 ? title : null;
  }
  return null;
}

const TOOL_PATTERNS: Array<[string, RegExp]> = [
  ["React", /\breact(?:\.js|js)?\b/i],
  ["Next.js", /\bnext\.?js\b/i],
  ["TypeScript", /\btypescript\b/i],
  ["JavaScript", /\bjavascript\b/i],
  ["Node.js", /\bnode\.js\b|\bnodejs\b/i],
  ["Python", /\bpython\b/i],
  ["Go", /\bgolang\b/i],
  ["Rust", /\brust\b/i],
  ["Java", /\bjava\b(?!script)/i],
  ["Kotlin", /\bkotlin\b/i],
  ["Swift", /\bswift\b/i],
  ["Dart", /\bdart\b/i],
  ["Flutter", /\bflutter\b/i],
  ["Expo", /\bexpo\b/i],
  ["C#", /\bc#\b|\bcsharp\b/i],
  [".NET", /\.net\b|\bdotnet\b/i],
  ["PHP", /\bphp\b/i],
  ["Ruby", /\bruby\b/i],
  ["PostgreSQL", /\bpostgres(?:ql)?\b/i],
  ["MySQL", /\bmysql\b/i],
  ["SQLite", /\bsqlite\b/i],
  ["Redis", /\bredis\b/i],
  ["Docker", /\bdocker\b/i],
  ["Kubernetes", /\bkubernetes\b|\bk8s\b/i],
  ["Terraform", /\bterraform\b/i],
  ["AWS", /\baws\b|\bamazon web services\b/i],
  ["Azure", /\bazure\b/i],
  ["GCP", /\bgcp\b|\bgoogle cloud\b/i],
  ["Cloudflare", /\bcloudflare\b/i],
  ["Supabase", /\bsupabase\b/i],
  ["Godot", /\bgodot\b/i],
  ["Unity", /\bunity\b/i],
  ["Unreal Engine", /\bunreal\b/i],
  ["Roblox", /\broblox\b/i],
  ["Three.js", /\bthree\.?js\b/i],
  ["Phaser", /\bphaser\b/i],
  ["Bevy", /\bbevy\b/i],
  ["GitHub Actions", /\bgithub actions\b/i],
  ["Playwright", /\bplaywright\b/i],
  ["Figma", /\bfigma\b/i],
  ["Stripe", /\bstripe\b/i],
  ["Slack", /\bslack\b/i],
  ["Notion", /\bnotion\b/i],
  ["Obsidian", /\bobsidian\b/i],
  ["Jira", /\bjira\b/i],
  ["Confluence", /\bconfluence\b/i],
  ["PyTorch", /\bpytorch\b/i],
  ["TensorFlow", /\btensorflow\b/i],
  ["pandas", /\bpandas\b/i],
  ["NumPy", /\bnumpy\b/i],
  ["Jupyter", /\bjupyter\b/i],
  ["Linux", /\blinux\b/i],
  ["Nginx", /\bnginx\b/i],
  ["Vercel", /\bvercel\b/i],
  ["Netlify", /\bnetlify\b/i],
  ["SQL", /\bsql\b/i],
];

const KEYWORD_STOPWORDS = new Set([
  "skill", "skills", "use", "using", "used", "when", "this", "that", "with", "from", "into", "your", "you", "for", "the", "and", "or", "not", "are", "was", "were", "will", "can", "may", "should", "must", "only", "also", "than", "then", "them", "they", "their", "there", "here", "have", "has", "had", "been", "being", "about", "after", "before", "over", "under", "such", "each", "other", "more", "most", "some", "any", "all", "our", "out", "how", "why", "what", "which", "who", "whom", "does", "did", "doing", "make", "makes", "made", "need", "needs", "want", "wants", "help", "helps", "task", "tasks", "user", "users", "file", "files", "code", "project", "work", "working", "based", "via", "per", "etc", "within", "without", "across", "between", "through", "during", "include", "includes", "including", "provide", "provides", "guide", "guidance", "expert", "specialist", "agent", "agents", "claude", "codex", "cursor", "gemini", "copilot", "workflow", "workflows", "better", "best", "practices", "using",
]);

function extractTags(text: string, limit: number): string[] {
  const counts = new Map<string, number>();
  for (const token of contentTokens(text)) {
    if (token.length < 4 || token.length > 28) continue;
    if (KEYWORD_STOPWORDS.has(token)) continue;
    if (/^\d+$/.test(token)) continue;
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([token]) => token);
}

function detectTools(text: string): string[] {
  const out: string[] = [];
  for (const [name, pattern] of TOOL_PATTERNS) {
    if (pattern.test(text)) out.push(name);
    if (out.length >= 8) break;
  }
  return out;
}

function splitFrontmatter(markdown: string): { data: Record<string, unknown>; body: string } | null {
  const input = markdown.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trim();
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(input);
  if (!match) return null;
  let data: unknown;
  try {
    data = YAML.parse(match[1]);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  return { data: data as Record<string, unknown>, body: match[2].trim() };
}

function extractUseCases(description: string): string[] {
  const cleaned = description
    .replace(/\s+/g, " ")
    .replace(/^(Use this skill|Use when|When the user|When you|Trigger on)[:\s-]*/i, "")
    .trim();
  const negative = /(^|\s)(not for|do not use|don't use|instead use|not suitable)/i;
  const sentences = cleaned
    .split(/(?<=[.!?])\s+|;\s+|\s+[–—]\s+|\n+/)
    .map((s) => s.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter((s) => s.length >= 24 && s.length <= 260 && !negative.test(s));
  const pattern = /(use when|use this skill|when the user|when you|when working|when asked|when someone|trigger|if the user|whenever|use it to|use for|ideal for)/i;
  const picked = sentences.filter((s) => pattern.test(s));
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const candidate of [...picked, ...sentences]) {
    const text = truncate(candidate.replace(/^Use when\s+/i, "").replace(/^Use this skill(?: when)?\s*/i, "").trim(), 210);
    const key = normalizeText(text);
    if (key.length < 16 || seen.has(key)) continue;
    seen.add(key);
    unique.push(text);
    if (unique.length >= 3) break;
  }
  return unique;
}

function riskFor(slug: string, domain: string, text: string): "low" | "medium" | "high" {
  if (domain === "Security & Compliance") {
    if (/(abusing|attacking|attack-|exploit|bypass|privilege-escalation|credential-dump|phishing|malware|ransomware|c2-|payload|red-team|password-crack)/i.test(slug)) return "high";
    return "medium";
  }
  if (/(irreversible|production-deploy|delete|destructive)/i.test(text.slice(0, 400))) return "medium";
  return "low";
}

function stableYamlFrontmatter(data: Record<string, unknown>): string {
  return `---\n${YAML.stringify(data, { lineWidth: 0 }).trimEnd()}\n---`;
}

function resolveDomain(source: SourceDef, skillPath: string): string {
  for (const rule of source.domainRules ?? []) {
    if (new RegExp(rule.pattern).test(skillPath)) return rule.domain;
  }
  return source.defaultDomain;
}

function hashContent(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

interface ProcessedSkill {
  slug: string;
  taskTypeSlug: string;
  taskTypeName: string;
  domainSlug: string;
  domainName: string;
  frontmatter: Record<string, unknown>;
  body: string;
  manifest: ManifestSkill;
}

function processSource(source: SourceDef, reservedSlugs: Set<string>): { skills: ProcessedSkill[]; report: SourceReport; licenseText: string | null } {
  const { dir, commit, files } = ensureRepo(source);
  const include = source.include.map((p) => new RegExp(p));
  const exclude = (source.exclude ?? []).map((p) => new RegExp(p));
  const priority = (source.priority ?? []).map((p) => new RegExp(p));
  const fileSet = new Set(files);

  let selected = files.filter((file) => /skill\.md$/i.test(file) && include.some((re) => re.test(file)) && !exclude.some((re) => re.test(file)));
  selected = [...new Set(selected)].sort((a, b) => {
    const pa = priority.findIndex((re) => re.test(a));
    const pb = priority.findIndex((re) => re.test(b));
    const scoreA = pa === -1 ? 999 : pa;
    const scoreB = pb === -1 ? 999 : pb;
    if (scoreA !== scoreB) return scoreA - scoreB;
    return a.localeCompare(b);
  });

  const extraPaths: string[] = [];
  if (source.licensePerSkill) {
    for (const skillPath of selected) {
      const dirName = path.posix.dirname(skillPath);
      for (const name of ["LICENSE.txt", "LICENSE.TXT", "LICENSE.md", "LICENSE", "license.txt"]) {
        const candidate = dirName === "." ? name : `${dirName}/${name}`;
        if (fileSet.has(candidate)) extraPaths.push(candidate);
      }
    }
  }
  hydrate(dir, [...selected, ...extraPaths]);

  const skipped: SourceReport["skipped"] = [];
  const skills: ProcessedSkill[] = [];
  const seenBase = new Map<string, string>();
  const seenHash = new Map<string, string>();

  for (const skillPath of selected) {
    const raw = readFileSync(path.join(dir, skillPath), "utf8");
    const parsed = splitFrontmatter(raw);
    if (!parsed) {
      skipped.push({ path: skillPath, reason: "no valid YAML frontmatter" });
      continue;
    }
    const data = parsed.data;
    const body = parsed.body;
    if (body.length < 20) {
      skipped.push({ path: skillPath, reason: "empty body" });
      continue;
    }
    const originalDirName = path.posix.basename(path.posix.dirname(skillPath));
    const rawName = typeof data.name === "string" && data.name.trim() ? data.name.trim() : originalDirName;
    const fallbackName = /^[a-z0-9][a-z0-9_-]*$/.test(rawName) ? titleize(rawName) : rawName.replace(/\s+/g, " ").trim();
    // Prefer the visible Markdown title from GitHub (first H1) over the frontmatter slug/name.
    const githubTitle = githubTitleFromBody(body);
    const name = truncate(githubTitle ?? fallbackName, 100);
    if (name.length < 2) {
      skipped.push({ path: skillPath, reason: "missing name" });
      continue;
    }
    const rawDescription = typeof data.description === "string" ? data.description : typeof data.summary === "string" ? data.summary : "";
    let description = collapse(rawDescription);
    if (description.length < 14) {
      const firstParagraph = body.split(/\n\s*\n/).map((p) => collapse(p.replace(/^#+\s*/gm, ""))).find((p) => p.length >= 30);
      description = collapse([description, firstParagraph ?? ""].join(" ").trim());
    }
    if (description.length < 14) {
      skipped.push({ path: skillPath, reason: "missing description" });
      continue;
    }

    let license = source.license ?? source.licenseFallback ?? "See upstream repository";
    if (source.licensePerSkill) {
      const dirName = path.posix.dirname(skillPath);
      let detected: string | null = null;
      for (const fileName of ["LICENSE.txt", "LICENSE.TXT", "LICENSE.md", "LICENSE", "license.txt"]) {
        const candidate = dirName === "." ? fileName : `${dirName}/${fileName}`;
        if (fileSet.has(candidate)) {
          detected = detectLicenseText(readFileSync(path.join(dir, candidate), "utf8"));
          if (detected) break;
        }
      }
      if (detected) license = detected;
      else if (source.skipMissingLicense) {
        skipped.push({ path: skillPath, reason: "no per-skill license" });
        continue;
      }
    }

    // Field (domain) is the area of work; task type is derived from what the skill actually does.
    const domainName = resolveDomain(source, skillPath);
    const domainDef = DOMAIN_BY_NAME.get(domainName);
    if (!domainDef) {
      skipped.push({ path: skillPath, reason: `unknown domain ${domainName}` });
      continue;
    }
    const taskTypeSlug = classifyTaskType({ name, description, path: skillPath, domain: domainName });
    const taskType = TASK_TYPE_BY_SLUG.get(taskTypeSlug) ?? TASK_TYPE_BY_SLUG.get("build")!;

    const baseSlugRaw = typeof data.slug === "string" && data.slug.trim() ? data.slug.trim() : rawName;
    const baseSlug = slugify(baseSlugRaw).slice(0, 64).replace(/-+$/, "") || "skill";
    const contentHash = hashContent(`${body}\n${name}\n${description}`);
    if (seenBase.has(baseSlug)) {
      skipped.push({ path: skillPath, reason: "duplicate skill in source" });
      continue;
    }
    if (seenHash.has(contentHash)) {
      skipped.push({ path: skillPath, reason: "identical content already included" });
      continue;
    }

    // Clean, origin-free slug. Collisions across sources get a stable numeric suffix.
    let slug = baseSlug;
    let suffix = 2;
    while (reservedSlugs.has(slug)) {
      slug = `${baseSlug.slice(0, 74)}-${suffix}`;
      suffix += 1;
    }
    reservedSlugs.add(slug);
    seenBase.set(baseSlug, slug);
    seenHash.set(contentHash, slug);

    const frontmatterText = YAML.stringify(data);
    const fullText = `${name}\n${description}\n${frontmatterText}\n${body.slice(0, 6000)}`;
    const summary = truncate(description, 500);
    const useCases = extractUseCases(description);
    const whenToUse = truncate(collapse(useCases.join(" ") || description), 1400);
    const tools = detectTools(fullText);
    const frontmatterTags = asStringArray(data.tags ?? data.keywords);
    const blockedTags = new Set([
      source.key.toLowerCase(),
      slugify(source.key),
      slugify(domainDef.name),
      slugify(taskType.name),
      "game-development", "software-engineering", "web-development", "devops-cloud", "ai-agents", "security-compliance", "design-ux", "mobile-apps", "product-business", "marketing-growth", "content-communication", "office-productivity", "science-research",
    ]);
    const tagCandidates = [...frontmatterTags, ...tools.map((t) => t.toLowerCase()), ...extractTags(`${name} ${description}`, 6)];
    const tags: string[] = [];
    const tagSeen = new Set<string>();
    for (const candidate of tagCandidates) {
      const tag = slugify(candidate).slice(0, 32);
      if (tag.length < 2 || tagSeen.has(tag) || blockedTags.has(tag) || tag === slug) continue;
      tagSeen.add(tag);
      tags.push(tag);
      if (tags.length >= 8) break;
    }
    if (tags.length === 0) tags.push(taskType.slug, ...tools.slice(0, 2).map((t) => slugify(t)));

    const triggers: string[] = [];
    const triggerSeen = new Set<string>();
    const addTrigger = (value: string) => {
      const text = truncate(collapse(value), 220);
      const key = normalizeText(text);
      if (key.length < 4 || triggerSeen.has(key) || triggers.length >= 6) return;
      triggerSeen.add(key);
      triggers.push(text);
    };
    for (const value of asStringArray(data.triggers ?? data.trigger ?? data.activate_when)) addTrigger(value);
    for (const uc of useCases) addTrigger(uc);
    addTrigger(`Help with ${name}`);
    addTrigger(`${name} for my project`);
    addTrigger(`${name} guidance for ${taskType.name}`);
    addTrigger(`${name} workflow`);

    const existingExamples = Array.isArray(data.examples) ? data.examples : [];
    const examples: Array<{ task: string; context?: string }> = [];
    for (const item of existingExamples) {
      if (typeof item === "string" && item.trim()) examples.push({ task: truncate(collapse(item), 400) });
      else if (item && typeof item === "object") {
        const rec = item as Record<string, unknown>;
        const task = String(rec.task ?? rec.prompt ?? "").trim();
        if (task) examples.push({ task: truncate(collapse(task), 400), ...(typeof rec.context === "string" && rec.context.trim() ? { context: truncate(collapse(rec.context), 400) } : {}) });
      }
      if (examples.length >= 5) break;
    }
    const exampleSeeds = [
      { task: `Help me with ${name}: ${truncate(summary, 180)}`, context: `Task type: ${taskType.name} · Domain: ${domainDef.name}` },
      { task: `I need a practical plan for ${name}.`, context: useCases[0] ?? `Task type: ${taskType.name}` },
      { task: `Apply ${name} to my current project and guide me step by step.`, context: `Domain: ${domainDef.name}` },
    ];
    for (const seed of exampleSeeds) {
      if (examples.length >= 4) break;
      if (!triggerSeen.has(normalizeText(seed.task))) examples.push(seed);
    }

    const versionRaw = data.version ?? (data.metadata && typeof data.metadata === "object" ? (data.metadata as Record<string, unknown>).version : undefined) ?? "1.0.0";
    const version = truncate(String(versionRaw), 30);
    const sourceUrl = `https://github.com/${source.repo}/blob/${commit}/${skillPath}`;
    const riskLevel = riskFor(baseSlug, domainName, fullText);
    const originalFrontmatter: Record<string, unknown> = {};
    for (const key of ["license", "allowed-tools", "metadata", "domain", "subdomain", "argument-hint", "model"]) {
      if (data[key] !== undefined) originalFrontmatter[key] = data[key];
    }

    const frontmatter: Record<string, unknown> = {
      name,
      slug,
      category: taskType.name,
      domain: domainDef.name,
      summary,
      description: truncate(description, 6000),
      whenToUse,
      whenNotToUse: "",
      tags,
      tools,
      triggers,
      examples,
      riskLevel,
      version,
      author: source.attribution,
      license,
      sourceUrl,
      sourceRepo: source.repo,
      sourcePath: skillPath,
      sourceCommit: commit,
      source: "github",
      extra: {
        github: { repo: source.repo, path: skillPath, commit, stars: source.stars, originalName: rawName, sourceKey: source.key },
        taskTypeSlug: taskType.slug,
        domainSlug: domainDef.slug,
        ...(Object.keys(originalFrontmatter).length > 0 ? { originalFrontmatter } : {}),
      },
    };

    skills.push({
      slug,
      taskTypeSlug: taskType.slug,
      taskTypeName: taskType.name,
      domainSlug: domainDef.slug,
      domainName: domainDef.name,
      frontmatter,
      body,
      manifest: {
        slug,
        name,
        taskType: taskType.name,
        taskTypeSlug: taskType.slug,
        domain: domainDef.name,
        domainSlug: domainDef.slug,
        repo: source.repo,
        path: skillPath,
        sourceUrl,
        license,
        commit,
        contentHash,
      },
    });
  }

  let licenseText: string | null = null;
  for (const name of ["LICENSE", "LICENSE.md", "LICENSE.txt", "LICENSE.TXT", "COPYING"]) {
    if (fileSet.has(name)) {
      try {
        licenseText = runGit(dir, ["show", `HEAD:${name}`]);
        break;
      } catch {
        // license file may be missing in partial clone; fall through
      }
    }
  }
  if (!licenseText) {
    licenseText = `${source.name} (${source.repo})\nLicense: ${source.license ?? "per-skill, see each SKILL.md"}\nAttribution: ${source.attribution}\nSource: https://github.com/${source.repo}\n`;
  }

  return {
    skills,
    licenseText,
    report: { key: source.key, name: source.name, repo: source.repo, branch: source.branch, commit, stars: source.stars, attribution: source.attribution, license: source.license ?? "per-skill (see manifest)", count: skills.length, selected: selected.length, skipped },
  };
}

function main(): void {
  const selectedSources = onlyKey ? config.sources.filter((s) => s.key === onlyKey) : config.sources;
  if (onlyKey && selectedSources.length === 0) {
    console.error(`Unknown source: ${onlyKey}`);
    process.exit(1);
  }
  mkdirSync(cacheRoot, { recursive: true });

  // Keep slug assignments deterministic across the whole run, independent of --only.
  const reservedSlugs = new Set<string>();
  const allProcessed: Array<{ source: SourceDef; skills: ProcessedSkill[]; report: SourceReport; licenseText: string }> = [];
  for (const source of config.sources) {
    if (onlyKey && source.key !== onlyKey) {
      // Reserve slugs for non-selected sources so a targeted sync produces the same slugs as a full sync.
      try {
        const probe = processSource({ ...source }, new Set(reservedSlugs));
        void probe;
      } catch {
        // ignore probe failures for non-selected sources
      }
      continue;
    }
    process.stdout.write(`→ ${source.key} (${source.repo}) … `);
    try {
      const result = processSource(source, reservedSlugs);
      allProcessed.push({ source, ...result, licenseText: result.licenseText ?? "" });
      console.log(`${result.report.count}/${result.report.selected} skills${result.report.skipped.length ? `, ${result.report.skipped.length} skipped` : ""}`);
      for (const skip of result.report.skipped.slice(0, 8)) console.log(`    – ${skip.reason}: ${skip.path}`);
      if (result.report.skipped.length > 8) console.log(`    … and ${result.report.skipped.length - 8} more`);
    } catch (error) {
      console.log("ERROR");
      console.error(`  ${(error as Error).message.split("\n").slice(0, 3).join(" | ")}`);
      process.exitCode = 1;
    }
  }

  const skills = allProcessed.flatMap((entry) => entry.skills);
  const totalSelected = allProcessed.reduce((sum, entry) => sum + entry.report.selected, 0);
  const taskCounts = new Map<string, number>();
  const domainCounts = new Map<string, number>();
  for (const skill of skills) {
    taskCounts.set(skill.taskTypeSlug, (taskCounts.get(skill.taskTypeSlug) ?? 0) + 1);
    domainCounts.set(skill.domainSlug, (domainCounts.get(skill.domainSlug) ?? 0) + 1);
  }

  if (dryRun) {
    console.log(`\nDry run: ${skills.length} skills from ${allProcessed.length} sources (${totalSelected} candidates).`);
    for (const t of TASK_TYPE_BY_SLUG.values()) console.log(`  ${t.name.padEnd(28)} ${taskCounts.get(t.slug) ?? 0}`);
    return;
  }

  if (!onlyKey) {
    // Only the mirrored catalog is regenerated. Hand-authored skills live in
    // content/curated/ and are imported by the same walk, so never delete them here.
    rmSync(path.join(root, "content", "catalog"), { recursive: true, force: true });
    rmSync(path.join(root, "catalog", "licenses"), { recursive: true, force: true });
  }
  mkdirSync(path.join(root, "catalog", "licenses"), { recursive: true });

  for (const skill of skills) {
    const dir = path.join(root, "content", "catalog", skill.taskTypeSlug, skill.slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, "SKILL.md"), `${stableYamlFrontmatter(skill.frontmatter)}\n\n${skill.body}\n`, "utf8");
  }

  const manifestPath = path.join(root, "catalog", "manifest.json");
  const previous = onlyKey && existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : null;
  const reportsByKey = new Map<string, SourceReport>();
  if (previous?.sources) for (const report of previous.sources as SourceReport[]) reportsByKey.set(report.key, report);
  for (const entry of allProcessed) reportsByKey.set(entry.source.key, entry.report);
  const managedKeys = new Set(config.sources.map((s) => s.key));
  const reports = [...reportsByKey.values()].filter((r) => managedKeys.has(r.key));

  let manifestSkills: ManifestSkill[] = skills.map((s) => s.manifest);
  if (onlyKey && previous?.skills) {
    const untouched = (previous.skills as ManifestSkill[]).filter((s) => s.slug && !skills.some((n) => n.slug === s.slug));
    manifestSkills = [...untouched, ...manifestSkills];
  }
  manifestSkills.sort((a, b) => a.slug.localeCompare(b.slug));

  const manifest = {
    generatedAt: new Date().toISOString(),
    generator: "scripts/sync-catalog.ts",
    organisation: "primary: task type (category), secondary: domain; origin only as attribution",
    totalSkills: manifestSkills.length,
    taskTypes: allTaskTypeNames().map((name) => {
      const def = TASK_TYPE_BY_NAME.get(name)!;
      return { slug: def.slug, name: def.name, description: def.description, count: manifestSkills.filter((s) => s.taskType === name).length };
    }),
    domains: DOMAINS.map((d) => ({ slug: d.slug, name: d.name, description: d.description, count: manifestSkills.filter((s) => s.domain === d.name).length })),
    sources: reports,
    skills: manifestSkills,
  };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  for (const entry of allProcessed) {
    writeFileSync(path.join(root, "catalog", "licenses", `${entry.report.key}.txt`), entry.licenseText.trimEnd() + "\n", "utf8");
  }

  const attributionLines: string[] = [
    "# Catalog sources & licenses",
    "",
    `Snapshot: ${new Date().toISOString().slice(0, 10)} · ${manifest.totalSkills} mirrored skills from ${reports.length} GitHub repositories.`,
    "",
    "`content/catalog/` is generated by `npm run catalog:sync`. Only `SKILL.md` files are mirrored; scripts, assets and references stay in the upstream repository (linked per skill in the UI and manifest). Every skill records source, commit, author and license in its frontmatter. Categories are task types and fields, never sources.",
    "",
    "| Source | Repository | Commit | Skills | License | Stars |",
    "| --- | --- | --- | ---: | --- | ---: |",
  ];
  for (const report of reports) {
    attributionLines.push(`| ${report.name} | [${report.repo}](https://github.com/${report.repo}) | \`${report.commit.slice(0, 10)}\` | ${report.count} | ${report.license} | ${report.stars.toLocaleString("en-US")} |`);
  }
  attributionLines.push(
    "",
    "## Notes",
    "",
    "- **Anthropic Skills** and **OpenAI Skills** ship a per-skill `LICENSE.txt` (Apache-2.0, MIT or other). The detected license is stored in each skill's frontmatter; the file in the upstream repository is authoritative.",
    "- **gamedev-skills**, **Cloudflare**, **mukul975/Anthropic-Cybersecurity-Skills**, **GoHypergiant**, **Microsoft** and **Taste Skill** are Apache-2.0 or MIT; license texts are available under `catalog/licenses/`.",
    "- **mukul975/Anthropic-Cybersecurity-Skills** is a community collection and is not affiliated with Anthropic. SkillDesk includes a curated selection of defensive and engineering-focused skills.",
    "- Task type (`category`), field (`domain`), tags, tools, triggers and examples are derived automatically from the path, description and content. Repository keys and domain names are not used as category tags.",
    "",
  );
  writeFileSync(path.join(root, "catalog", "ATTRIBUTION.md"), attributionLines.join("\n"), "utf8");

  console.log(`\nDone: wrote ${skills.length} skills (${totalSelected} candidates).`);
  for (const t of TASK_TYPE_BY_SLUG.values()) console.log(`  ${t.name.padEnd(28)} ${taskCounts.get(t.slug) ?? 0}`);
  if (manifestSkills.length !== skills.length) console.log(`  Manifest total: ${manifestSkills.length}`);
}

main();
