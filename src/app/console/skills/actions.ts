"use server";

import { revalidatePath } from "next/cache";

import { setSkillStatus, SkillFormatError, importCuratedCatalog, parseSkillText, upsertSkill } from "@/lib/skills";
import { requireWorkspace } from "@/lib/workspaces";

export interface CatalogImportState {
  ok?: boolean;
  message?: string;
  error?: string;
  total?: number;
  imported?: number;
  unchanged?: number;
}

function revalidateCatalogPaths(): void {
  for (const path of ["/", "/library", "/console", "/console/skills", "/console/models", "/console/playground", "/console/activity"]) {
    revalidatePath(path);
  }
}

async function requirePlatformAdmin() {
  const { user, workspace } = await requireWorkspace();
  if (user.role !== "admin" || !workspace.isPlatform) return null;
  return { user, workspace };
}

export async function importCatalogAction(_prev: CatalogImportState, _formData: FormData): Promise<CatalogImportState> {
  void _prev;
  void _formData;
  const admin = await requirePlatformAdmin();
  if (!admin) return { ok: false, error: "Catalog imports are restricted to the platform admin workspace." };
  try {
    const result = await importCuratedCatalog({ userId: admin.user.id, audit: true });
    revalidateCatalogPaths();
    if (result.errors.length > 0) {
      return {
        ok: false,
        error: `${result.errors.length} skill(s) could not be imported (e.g. ${result.errors[0].file}: ${result.errors[0].message}).`,
        total: result.total,
        imported: result.imported,
        unchanged: result.unchanged,
      };
    }
    return {
      ok: true,
      message:
        result.imported === 0
          ? `All ${result.total} skills are already up to date.`
          : `${result.total} skills loaded (${result.created} new, ${result.updated} updated, ${result.unchanged} unchanged, ${result.archivedMissing} archived). Train the decision model next.`,
      total: result.total,
      imported: result.imported,
      unchanged: result.unchanged,
    };
  } catch (error) {
    console.error("catalog import failed", error instanceof Error ? error.message : error);
    return { ok: false, error: "The catalog could not be loaded. Check the server logs." };
  }
}

export async function setSkillStatusAction(formData: FormData): Promise<void> {
  const admin = await requirePlatformAdmin();
  if (!admin) return;
  const slug = String(formData.get("slug") ?? "").trim();
  const status = String(formData.get("status") ?? "");
  if (!slug || !["active", "archived", "draft"].includes(status)) return;
  const row = await setSkillStatus(slug, status as "active" | "archived" | "draft", admin.user.id);
  if (!row) return;
  revalidateCatalogPaths();
  revalidatePath(`/console/skills/${slug}`);
  revalidatePath(`/skills/${slug}`);
}

export interface ImportSkillState {
  ok?: boolean;
  message?: string;
  error?: string;
  slug?: string;
  issues?: Array<{ path: string; message: string }>;
}

export async function importSkillAction(_prev: ImportSkillState, formData: FormData): Promise<ImportSkillState> {
  const admin = await requirePlatformAdmin();
  if (!admin) return { error: "Skill imports are restricted to the platform admin workspace." };
  const text = String(formData.get("markdown") ?? "").trim();
  if (text.length < 20) return { error: "Paste a SKILL.md with frontmatter or a skill JSON document." };
  try {
    const parsed = parseSkillText(text);
    const { skill, created } = await upsertSkill(
      { ...parsed, source: parsed.source === "github" ? "github" : "import" },
      { userId: admin.user.id, audit: true },
    );
    revalidateCatalogPaths();
    revalidatePath(`/console/skills/${skill.slug}`);
    revalidatePath(`/skills/${skill.slug}`);
    return {
      ok: true,
      slug: skill.slug,
      message: created
        ? `“${skill.name}” was created and indexed. Retrain the decision model so it is learned by the model too.`
        : `“${skill.name}” was updated and re-indexed. Retrain the decision model to apply the changes.`,
    };
  } catch (error) {
    if (error instanceof SkillFormatError) {
      return { error: error.message, issues: error.issues };
    }
    console.error("skill import failed", error instanceof Error ? error.message : error);
    return { error: "The skill could not be saved. Check the input." };
  }
}
