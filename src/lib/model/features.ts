import { analyzeQuery, hash32, normalizeText } from "../text";
import { TEXT_DIM } from "./types";

export interface SparseFeature {
  index: number;
  value: number;
}

const SIGN_SEED = 0x9e3779b9;

function addFeature(acc: Map<number, number>, key: string, value: number, dim: number): void {
  const index = hash32(key) % dim;
  const sign = hash32(key, SIGN_SEED) & 1 ? 1 : -1;
  acc.set(index, (acc.get(index) ?? 0) + sign * value);
}

/**
 * Hashed text encoder used by the intent classifier. It combines word uni- and
 * bigrams, light stems, character n-grams (typo tolerance) and concept tags.
 * The result is L2-normalised so long tasks do not produce larger logits.
 */
export function extractSparseFeatures(text: string, dim = TEXT_DIM): SparseFeature[] {
  const acc = new Map<number, number>();
  // Keep the encoder bounded: 1500 chars / 48 tokens are plenty for task routing
  // and keep both training (hundreds of classes) and inference fast.
  const input = text.slice(0, 1500);
  const analysis = analyzeQuery(input);
  const tokens = analysis.tokens.slice(0, 48);

  const counts = new Map<string, number>();
  const stemByToken = new Map<string, string>();
  for (const token of tokens) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
    const position = analysis.tokens.indexOf(token);
    stemByToken.set(token, analysis.stems[position] ?? token);
  }

  for (const [token, count] of counts) {
    const tf = 1 + 0.2 * (count - 1);
    addFeature(acc, `w:${token}`, tf, dim);
    addFeature(acc, `s:${stemByToken.get(token) ?? token}`, 0.55 * tf, dim);
    if (token.length >= 3) {
      const padded = `^${token}$`;
      const seen = new Set<string>();
      for (let i = 0; i <= padded.length - 3; i += 1) {
        const gram = padded.slice(i, i + 3);
        if (seen.has(gram)) continue;
        seen.add(gram);
        addFeature(acc, `c:${gram}`, 0.22, dim);
      }
    }
  }
  for (let i = 0; i + 1 < tokens.length; i += 1) {
    addFeature(acc, `b:${tokens[i]}_${tokens[i + 1]}`, 0.45, dim);
  }
  for (const conceptId of analysis.concepts) {
    addFeature(acc, `k:${conceptId}`, 0.8, dim);
  }
  // Light signal for very short or punctuation-heavy inputs (e.g. "CI/CD").
  if (tokens.length === 0) {
    const norm = normalizeText(input);
    if (norm) addFeature(acc, `raw:${norm.slice(0, 40)}`, 1, dim);
  }

  let normSq = 0;
  for (const value of acc.values()) normSq += value * value;
  const norm = Math.sqrt(normSq) || 1;
  const out: SparseFeature[] = [];
  for (const [index, value] of acc) {
    const normalized = value / norm;
    if (Math.abs(normalized) > 1e-5) out.push({ index, value: normalized });
  }
  return out;
}

export function featureHash(key: string, dim = TEXT_DIM): { index: number; sign: number } {
  return {
    index: hash32(key) % dim,
    sign: hash32(key, SIGN_SEED) & 1 ? 1 : -1,
  };
}
