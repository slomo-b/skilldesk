import { createHash } from "node:crypto";

export const DEFAULT_EMBEDDING_MODEL = "Xenova/multilingual-e5-small";
export const EMBEDDING_DIM = 384;

export interface EmbeddingSkillInput {
  slug?: string;
  name: string;
  summary: string;
  whenToUse?: string | null;
  tags?: string[] | null;
  tools?: string[] | null;
  triggers?: string[] | null;
  category?: string | null;
  domain?: string | null;
}

export function getEmbeddingModelId(): string {
  return (process.env.EMBEDDING_MODEL ?? DEFAULT_EMBEDDING_MODEL).trim() || DEFAULT_EMBEDDING_MODEL;
}

/**
 * Shared passage representation used by both the offline sync script and the
 * embedding prototype. Keep this stable: skill vectors are cached by
 * `embeddingMetadataHash`, so changing this text requires re-embedding.
 */
export function skillEmbeddingText(doc: EmbeddingSkillInput): string {
  // Keep this field set aligned with the benchmark-validated embeddings:
  // adding long when_to_use text changes all vectors and requires a re-embed.
  const parts = [
    doc.name,
    doc.summary,
    (doc.triggers ?? []).slice(0, 10).join(" "),
    [...(doc.tags ?? []), ...(doc.tools ?? []), doc.category ?? "", doc.domain ?? ""].join(" "),
  ]
    .filter(Boolean)
    .join("\n");
  // E5-small has a 512-token limit; 1800 chars is a safe metadata-focused budget.
  return `passage: ${parts.slice(0, 1800)}`;
}

export function queryEmbeddingText(query: string): string {
  return `query: ${query.slice(0, 2000)}`;
}

export function embeddingMetadataHash(modelId: string, doc: EmbeddingSkillInput): string {
  return createHash("sha256")
    .update(modelId)
    .update("\0")
    .update(skillEmbeddingText(doc))
    .digest("hex");
}

export function catalogEmbeddingHash(docs: EmbeddingSkillInput[]): string {
  const hash = createHash("sha256");
  for (const doc of docs) {
    hash.update(doc.slug ?? "").update("\0").update(skillEmbeddingText(doc)).update("\n");
  }
  return hash.digest("hex").slice(0, 16);
}
