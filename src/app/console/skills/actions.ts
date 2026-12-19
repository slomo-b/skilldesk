"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth";
import { setSkillStatus, SkillFormatError, importCuratedCatalog, parseSkillText, upsertSkill } from "@/lib/skills";

export interface CatalogImportState {
  ok?: boolean;
  message?: string;
  error?: string;
  total?: number;
  imported?: number;
  unchanged?: number;
}

function revalidateCatalogPaths(): void {
  for (const path of ["/", "/console", "/console/skills", "/console/models", "/console/playground", "/console/activity"]) {
    revalidatePath(path);
  }
}

export async function importCatalogAction(_prev: CatalogImportState, _formData: FormData): Promise<CatalogImportState> {
  void _prev;
  void _formData;
  const user = await requireAdmin();
  try {
    const result = await importCuratedCatalog({ userId: user.id, audit: true });
    revalidateCatalogPaths();
    if (result.errors.length > 0) {
      return {
        ok: false,
        error: `${result.errors.length} Skill(s) konnten nicht importiert werden (z. B. ${result.errors[0].file}: ${result.errors[0].message}).`,
        total: result.total,
        imported: result.imported,
        unchanged: result.unchanged,
      };
    }
    return {
      ok: true,
      message:
        result.imported === 0
          ? `Alle ${result.total} Skills sind bereits aktuell.`
          : `${result.total} Skills geladen (${result.created} neu, ${result.updated} aktualisiert, ${result.unchanged} unverändert). Trainiere jetzt das Decision-Modell.`,
      total: result.total,
      imported: result.imported,
      unchanged: result.unchanged,
    };
  } catch (error) {
    console.error("catalog import failed", error instanceof Error ? error.message : error);
    return { ok: false, error: "Der Katalog konnte nicht geladen werden. Bitte Logs prüfen." };
  }
}

export async function setSkillStatusAction(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const slug = String(formData.get("slug") ?? "").trim();
  const status = String(formData.get("status") ?? "");
  if (!slug || !["active", "archived", "draft"].includes(status)) return;
  const row = await setSkillStatus(slug, status as "active" | "archived" | "draft", user.id);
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
  const user = await requireAdmin();
  const text = String(formData.get("markdown") ?? "").trim();
  if (text.length < 20) return { error: "Bitte ein SKILL.md mit Frontmatter oder ein Skill-JSON einfügen." };
  try {
    const parsed = parseSkillText(text);
    const { skill, created } = await upsertSkill(
      { ...parsed, source: parsed.source === "github" ? "github" : "import" },
      { userId: user.id, audit: true },
    );
    revalidateCatalogPaths();
    revalidatePath(`/console/skills/${skill.slug}`);
    revalidatePath(`/skills/${skill.slug}`);
    return {
      ok: true,
      slug: skill.slug,
      message: created
        ? `«${skill.name}» wurde erstellt und indexiert. Trainiere das Decision-Modell neu, damit der Skill auch vom Modell gelernt wird.`
        : `«${skill.name}» wurde aktualisiert und neu indexiert. Trainiere das Decision-Modell neu, damit die Änderungen einfliessen.`,
    };
  } catch (error) {
    if (error instanceof SkillFormatError) {
      return { error: error.message, issues: error.issues };
    }
    console.error("skill import failed", error instanceof Error ? error.message : error);
    return { error: "Der Skill konnte nicht gespeichert werden. Bitte Eingabe prüfen." };
  }
}
