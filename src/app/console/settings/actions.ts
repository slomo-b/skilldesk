"use server";

import { revalidatePath } from "next/cache";

import { updateWorkspaceName, requireWorkspace } from "@/lib/workspaces";

export interface SettingsState {
  ok?: boolean;
  message?: string;
  error?: string;
}

export async function updateWorkspaceAction(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { workspace } = await requireWorkspace();
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Enter a workspace name with at least 2 characters." };
  if (name.length > 80) return { error: "The workspace name must be 80 characters or fewer." };
  const updated = await updateWorkspaceName(workspace.id, name);
  if (!updated) return { error: "The workspace name could not be updated." };
  revalidatePath("/console/settings");
  revalidatePath("/console");
  return { ok: true, message: "Workspace name updated." };
}
