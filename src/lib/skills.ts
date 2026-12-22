import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { and, eq, inArray, notInArray } from "drizzle-orm";
import YAML from "yaml";
import { z } from "zod";

import { bumpLibraryRevision, db } from "./db";
import { markModelDirty } from "./model/scheduler";
import { auditLogs, skills, type SkillRow } from "./schema";
import { buildSearchText, sha256Hex, slugify } from "./text";

export const SKILL_LIMITS = {
  maxMarkdownBytes: 512 * 1024,
  maxContentChars: 150_000,
};

export class SkillFormatError extends Error {
  issues: Array<{ path: string; message: string }>;
  constructor(message: string, issues: Array<{ path: string; message: string }> = []) {
    super(message);
    this.name = "SkillFormatError";
    this.issues = issues;
  }
}

const skillExampleSchema = z.object({
  task: z.string().trim().min(4, "Example task must be at least 4 characters.").max(600),
  context: z.string().trim().max(1500).optional(),
});

const skillInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9-]{1,79}$/, "Slug may only contain lowercase letters, numbers and hyphens.")
    .optional(),
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(120),
  summary: z.string().trim().min(10, "Summary must be at least 10 characters.").max(500),
  description: z.string().trim().max(6000).default(""),
  whenToUse: z.string().trim().max(3000).default(""),
  whenNotToUse: z.string().trim().max(3000).default(""),
  category: z.string().trim().min(2).max(60).default("Build & Implement"),
  domain: z.string().trim().min(2).max(60).default("Software Engineering"),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  tools: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  triggers: z.array(z.string().trim().min(2).max(240)).max(30).default([]),
  examples: z.array(skillExampleSchema).max(20).default([]),
  content: z.string().trim().min(20, "Skill content must be at least 20 characters.").max(SKILL_LIMITS.maxContentChars),
  riskLevel: z.enum(["low", "medium", "high"]).default("low"),
  status: z.enum(["active", "draft", "archived"]).default("active"),
  version: z.string().trim().min(1).max(30).default("1.0.0"),
  author: z.string().trim().max(120).nullable().optional(),
  license: z.string().trim().max(80).nullable().optional(),
  sourceUrl: z.string().trim().max(500).nullable().optional(),
  sourceRepo: z.string().trim().max(200).nullable().optional(),
  sourcePath: z.string().trim().max(400).nullable().optional(),
  sourceCommit: z.string().trim().max(80).nullable().optional(),
  source: z.enum(["curated", "github", "import", "api"]).default("import"),
  extra: z.record(z.string(), z.unknown()).default({}),
});

export type SkillInput = Omit<z.infer<typeof skillInputSchema>, "slug"> & { slug: string };

function stringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" || typeof item === "number" ? String(item).trim() : ""))
      .filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/[,\n]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeExamples(value: unknown): Array<{ task: string; context?: string }> {
  if (!Array.isArray(value)) return [];
  const out: Array<{ task: string; context?: string }> = [];
  for (const item of value) {
    if (typeof item === "string") {
      if (item.trim()) out.push({ task: item.trim() });
    } else if (item && typeof item === "object") {
      const record = item as Record<string, unknown>;
      const task = String(record.task ?? record.prompt ?? record.query ?? record.input ?? "").trim();
      const contextRaw = record.context ?? record.hint;
      const context = typeof contextRaw === "string" && contextRaw.trim() ? contextRaw.trim() : undefined;
      if (task) out.push({ task, ...(context ? { context } : {}) });
    }
  }
  return out;
}

function normalizeRisk(value: unknown): "low" | "medium" | "high" {
  const normalized = String(value ?? "low").toLowerCase();
  if (normalized === "high" || normalized === "hoch") return "high";
  if (normalized === "medium" || normalized === "mittel") return "medium";
  return "low";
}

function normalizeStatus(value: unknown): "active" | "draft" | "archived" {
  const normalized = String(value ?? "active").toLowerCase();
  if (normalized === "draft" || normalized === "entwurf") return "draft";
  if (normalized === "archived" || normalized === "archiviert") return "archived";
  return "active";
}

function normalizeSource(value: unknown): "curated" | "github" | "import" | "api" {
  const normalized = String(value ?? "import").toLowerCase();
  if (normalized === "curated" || normalized === "api" || normalized === "github") return normalized;
  return "import";
}

function asOptionalString(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const text = String(value).trim();
  return text || undefined;
}

/** Normalises raw JSON / frontmatter input into the canonical skill shape. */
export function normalizeSkillObject(raw: Record<string, unknown>, defaults: Partial<SkillInput> = {}): Record<string, unknown> {
  const nameRaw = raw.name ?? raw.title ?? defaults.name ?? "";
  const rawDescription = asOptionalString(raw.description) ?? defaults.description ?? "";
  const explicitSummary = asOptionalString(raw.summary) ?? defaults.summary;
  const content = String(raw.content ?? raw.markdown ?? raw.instructions ?? defaults.content ?? "").trim();
  const summary = explicitSummary ?? (rawDescription ? rawDescription.slice(0, 500) : "");
  const versionRaw = raw.version ?? defaults.version ?? "1.0.0";
  const examples = raw.examples ?? defaults.examples;
  return {
    slug: asOptionalString(raw.slug) ?? defaults.slug ?? slugify(String(nameRaw)),
    name: String(nameRaw).trim(),
    summary: summary.trim(),
    description: raw.description !== undefined ? rawDescription : summary === rawDescription ? "" : rawDescription,
    whenToUse: String(raw.whenToUse ?? raw.when_to_use ?? raw["when-to-use"] ?? defaults.whenToUse ?? "").trim(),
    whenNotToUse: String(
      raw.whenNotToUse ?? raw.when_not_to_use ?? raw["when-not-to-use"] ?? defaults.whenNotToUse ?? "",
    ).trim(),
    category: String(raw.category ?? raw.taskType ?? raw.task_type ?? defaults.category ?? "Build & Implement").trim() || "Build & Implement",
    domain: String(raw.domain ?? raw.field ?? defaults.domain ?? "Software Engineering").trim() || "Software Engineering",
    tags: stringList(raw.tags ?? raw.keywords ?? defaults.tags),
    tools: stringList(raw.tools ?? raw.technologies ?? raw.tech ?? defaults.tools),
    triggers: stringList(raw.triggers ?? raw.trigger ?? raw.activate_when ?? raw.when ?? defaults.triggers),
    examples: normalizeExamples(examples),
    content,
    riskLevel: normalizeRisk(raw.riskLevel ?? raw.risk_level ?? raw.risk ?? defaults.riskLevel),
    status: normalizeStatus(raw.status ?? defaults.status),
    version: String(versionRaw),
    author: asOptionalString(raw.author ?? defaults.author) ?? null,
    license: asOptionalString(raw.license ?? defaults.license) ?? null,
    sourceUrl: asOptionalString(raw.sourceUrl ?? raw.source_url ?? defaults.sourceUrl) ?? null,
    sourceRepo: asOptionalString(raw.sourceRepo ?? raw.source_repo ?? defaults.sourceRepo) ?? null,
    sourcePath: asOptionalString(raw.sourcePath ?? raw.source_path ?? defaults.sourcePath) ?? null,
    sourceCommit: asOptionalString(raw.sourceCommit ?? raw.source_commit ?? defaults.sourceCommit) ?? null,
    source: normalizeSource(raw.source ?? defaults.source),
    extra: raw.extra && typeof raw.extra === "object" && !Array.isArray(raw.extra) ? raw.extra : {},
  };
}

export function validateSkillObject(normalized: Record<string, unknown>): SkillInput {
  const result = skillInputSchema.safeParse(normalized);
  if (!result.success) {
    const issues = result.error.issues.slice(0, 12).map((issue) => ({
      path: issue.path.map(String).join(".") || "skill",
      message: issue.message,
    }));
    throw new SkillFormatError(`Invalid skill: ${issues[0]?.path ?? "skill"} - ${issues[0]?.message ?? "unknown error"}`, issues);
  }
  const value = result.data;
  const slug = value.slug ?? slugify(value.name);
  // Re-validate an auto-generated slug (e.g. name with only emojis).
  if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(slug)) {
    throw new SkillFormatError("A slug could not be generated. Please provide an explicit slug.", [
      { path: "slug", message: "Invalid slug." },
    ]);
  }
  return { ...value, slug };
}

/** Parses a SKILL.md document with YAML frontmatter. Standard Agent-Skills files with only `name` + `description` work too. */
export function parseSkillMarkdown(markdown: string): SkillInput {
  const input = markdown.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trim();
  if (Buffer.byteLength(input, "utf8") > SKILL_LIMITS.maxMarkdownBytes) {
    throw new SkillFormatError("SKILL.md is too large (maximum 512 KB).");
  }
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(input);
  if (!match) {
    throw new SkillFormatError("Frontmatter is missing. Expected a YAML block between two `---` lines.");
  }
  let frontmatter: unknown;
  try {
    frontmatter = YAML.parse(match[1]);
  } catch (error) {
    throw new SkillFormatError(`YAML frontmatter could not be parsed: ${(error as Error).message}`);
  }
  if (!frontmatter || typeof frontmatter !== "object" || Array.isArray(frontmatter)) {
    throw new SkillFormatError("YAML frontmatter must be an object.");
  }
  const body = match[2].trim();
  if (!body) throw new SkillFormatError("The Markdown body after the frontmatter is empty.");
  const normalized = normalizeSkillObject({ ...(frontmatter as Record<string, unknown>), content: body });
  return validateSkillObject(normalized);
}

export function parseSkillJson(value: unknown): SkillInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new SkillFormatError("JSON import expects a single skill object.");
  }
  const record = value as Record<string, unknown>;
  if (typeof record.markdown === "string") return parseSkillMarkdown(record.markdown);
  return validateSkillObject(normalizeSkillObject(record));
}

export function parseSkillText(text: string): SkillInput {
  const trimmed = text.trim();
  if (trimmed.startsWith("{")) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new SkillFormatError("The content starts with `{` but is not valid JSON.");
    }
    return parseSkillJson(parsed);
  }
  return parseSkillMarkdown(text);
}

export interface UpsertSkillResult {
  skill: SkillRow;
  created: boolean;
}

export function computeSkillContentHash(input: SkillInput): string {
  return sha256Hex(
    JSON.stringify({
      name: input.name,
      summary: input.summary,
      description: input.description,
      whenToUse: input.whenToUse,
      whenNotToUse: input.whenNotToUse,
      category: input.category,
      domain: input.domain,
      tags: input.tags,
      tools: input.tools,
      triggers: input.triggers,
      examples: input.examples,
      content: input.content,
    }),
  );
}

export async function upsertSkill(
  input: SkillInput,
  options: { userId?: string | null; audit?: boolean; bumpRevision?: boolean } = {},
): Promise<UpsertSkillResult> {
  const existing = await db.query.skills.findFirst({ where: eq(skills.slug, input.slug) });
  const searchText = buildSearchText({
    name: input.name,
    summary: input.summary,
    whenToUse: input.whenToUse,
    category: input.category,
    domain: input.domain,
    tags: input.tags,
    tools: input.tools,
    triggers: input.triggers,
  });
  const contentHash = computeSkillContentHash(input);
  const now = new Date();
  const values = {
    slug: input.slug,
    name: input.name,
    summary: input.summary,
    description: input.description,
    whenToUse: input.whenToUse,
    whenNotToUse: input.whenNotToUse,
    category: input.category,
    domain: input.domain,
    tags: input.tags,
    tools: input.tools,
    triggers: input.triggers,
    examples: input.examples,
    content: input.content,
    riskLevel: input.riskLevel,
    status: input.status,
    version: input.version,
    author: input.author ?? null,
    license: input.license ?? null,
    sourceUrl: input.sourceUrl ?? null,
    sourceRepo: input.sourceRepo ?? null,
    sourcePath: input.sourcePath ?? null,
    sourceCommit: input.sourceCommit ?? null,
    source: input.source,
    extra: input.extra,
    contentHash,
    searchText,
    updatedAt: now,
  };
  const [row] = await db
    .insert(skills)
    .values(values)
    .onConflictDoUpdate({ target: skills.slug, set: values })
    .returning();
  if (options.bumpRevision !== false) {
    await bumpLibraryRevision();
    await markModelDirty(existing ? "skill_updated" : "skill_created", { skillSlug: row.slug });
  }
  if (options.audit !== false) {
    await db.insert(auditLogs).values({
      userId: options.userId ?? null,
      action: existing ? "skill.update" : "skill.create",
      entity: "skill",
      entityId: row.slug,
      metadata: { name: row.name, category: row.category, source: row.source },
    });
  }
  return { skill: row, created: !existing };
}

export async function setSkillStatus(
  slug: string,
  status: "active" | "archived" | "draft",
  userId?: string | null,
): Promise<SkillRow | null> {
  const [row] = await db.update(skills).set({ status, updatedAt: new Date() }).where(eq(skills.slug, slug)).returning();
  if (!row) return null;
  await bumpLibraryRevision();
  await markModelDirty("skill_status_changed", { skillSlug: slug });
  await db.insert(auditLogs).values({
    userId: userId ?? null,
    action: `skill.${status === "active" ? "restore" : status}`,
    entity: "skill",
    entityId: slug,
    metadata: { name: row.name },
  });
  return row;
}

function walkMarkdownFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkMarkdownFiles(full));
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) out.push(full);
  }
  return out.sort();
}

export function catalogDirectory(): string {
  return path.join(process.cwd(), "content");
}

export interface CatalogImportResult {
  /** Number of files processed successfully (created + updated + unchanged). */
  total: number;
  /** Number of rows written (created + updated). */
  imported: number;
  unchanged: number;
  created: number;
  updated: number;
  archivedMissing: number;
  slugs: string[];
  errors: Array<{ file: string; message: string }>;
}

/** Loads the SKILL.md catalog (curated originals + synced GitHub catalog) from content/. */
export async function importCuratedCatalog(options: { userId?: string | null; audit?: boolean } = {}): Promise<CatalogImportResult> {
  const files = walkMarkdownFiles(catalogDirectory());
  const existingRows = await db.select({ slug: skills.slug, contentHash: skills.contentHash, status: skills.status, source: skills.source }).from(skills);
  const existingBySlug = new Map(existingRows.map((row) => [row.slug, row]));
  const result: CatalogImportResult = { total: 0, imported: 0, unchanged: 0, created: 0, updated: 0, archivedMissing: 0, slugs: [], errors: [] };
  for (const file of files) {
    try {
      const markdown = readFileSync(file, "utf8");
      const parsed = parseSkillMarkdown(markdown);
      const input: SkillInput = { ...parsed, source: parsed.source === "github" ? "github" : "curated", status: "active" };
      result.total += 1;
      result.slugs.push(parsed.slug);
      const existing = existingBySlug.get(parsed.slug);
      if (existing && existing.contentHash === computeSkillContentHash(input) && existing.status === "active" && existing.source === input.source) {
        result.unchanged += 1;
        continue;
      }
      const { created } = await upsertSkill(input, { audit: false, bumpRevision: false });
      result.imported += 1;
      if (created) result.created += 1;
      else result.updated += 1;
    } catch (error) {
      result.errors.push({
        file: path.relative(catalogDirectory(), file),
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
  // Archive catalog-sourced skills (GitHub mirrors and legacy curated originals) that are
  // no longer part of the synced catalog (for example after a slug rename or taxonomy
  // migration). User imports and API skills stay untouched.
  let archivedMissing = 0;
  if (result.errors.length === 0 && result.slugs.length > 0) {
    const stale = await db
      .select({ id: skills.id })
      .from(skills)
      .where(and(inArray(skills.source, ["github", "curated"]), eq(skills.status, "active"), notInArray(skills.slug, result.slugs)));
    if (stale.length > 0) {
      await db.update(skills).set({ status: "archived", updatedAt: new Date() }).where(inArray(skills.id, stale.map((row) => row.id)));
      archivedMissing = stale.length;
    }
  }
  if (result.imported > 0 || archivedMissing > 0) {
    const nextRevision = await bumpLibraryRevision();
    await markModelDirty("catalog_import", { lastSkillChangeRevision: nextRevision });
  }
  if (options.audit !== false) {
    await db.insert(auditLogs).values({
      userId: options.userId ?? null,
      action: "catalog.import",
      entity: "skill",
      entityId: null,
      metadata: {
        total: result.total,
        imported: result.imported,
        unchanged: result.unchanged,
        created: result.created,
        updated: result.updated,
        archivedMissing,
        errors: result.errors.length,
      },
    });
  }
  return { ...result, archivedMissing };
}
