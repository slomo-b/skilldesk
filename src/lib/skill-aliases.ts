export interface AliasSkill {
  slug: string;
  name: string;
}

// Only the AlterLab mirror prefixes its slugs with the repo name; other vendor
// prefixes (microsoft-docs, openai-docs, expo-design-system) are distinct skills.
const VENDOR_PREFIX_RE = /^alterlab-/;

/**
 * Curated equivalence families: skills from different upstream repositories that
 * solve the same task with different wording. Grouping them prevents the trainer
 * from treating near-duplicates as hard negatives and lets routing accept any
 * member as a correct answer.
 */
const EQUIVALENT_SKILL_GROUPS: string[][] = [
  ["systematic-debugging", "debugging-and-error-recovery", "diagnosing-bugs"],
  ["code-review", "code-review-2", "code-review-and-quality"],
  ["writing-plans", "planning-and-task-breakdown"],
  ["tdd", "test-driven-development", "test-driven-development-2"],
  ["conducting-phishing-incident-response", "investigating-phishing-email-incident"],
];

export function normalizeAliasName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Conservative slug family key: strips a known upstream vendor prefix and numeric suffix. */
export function normalizeAliasSlug(slug: string): string {
  const value = String(slug ?? "").toLowerCase().trim();
  if (!value) return "";
  const stripped = value.replace(VENDOR_PREFIX_RE, "").replace(/-\d+$/, "");
  return stripped.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/**
 * Groups skills that are equivalent duplicates:
 * - identical normalized display names (duplicate imports from upstream repos),
 * - identical normalized slug after stripping known vendor prefixes and numeric suffixes
 *   (e.g. alterlab-pymc/pymc, mcp-builder/mcp-builder-2).
 * Routing treats every member of a group as an acceptable answer so equivalent
 * skills are not trained or evaluated as negatives against each other.
 */
export function buildAliasGroups(skills: AliasSkill[]): Map<string, string[]> {
  const parent = new Map<string, string>();
  const find = (slug: string): string => {
    const current = parent.get(slug) ?? slug;
    parent.set(slug, current);
    if (current !== slug) {
      const root = find(current);
      parent.set(slug, root);
      return root;
    }
    return slug;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  for (const skill of skills) {
    if (!parent.has(skill.slug)) parent.set(skill.slug, skill.slug);
  }
  const bindKey = (buckets: Map<string, string[]>, key: string, slug: string) => {
    if (!key) return;
    const list = buckets.get(key);
    if (list) list.push(slug);
    else buckets.set(key, [slug]);
  };
  const byName = new Map<string, string[]>();
  const bySlugKey = new Map<string, string[]>();
  for (const skill of skills) {
    bindKey(byName, normalizeAliasName(skill.name), skill.slug);
    bindKey(bySlugKey, normalizeAliasSlug(skill.slug), skill.slug);
  }
  for (const buckets of [byName, bySlugKey]) {
    for (const slugs of buckets.values()) {
      const unique = [...new Set(slugs)];
      if (unique.length < 2) continue;
      for (let i = 1; i < unique.length; i += 1) union(unique[0], unique[i]);
    }
  }
  for (const group of EQUIVALENT_SKILL_GROUPS) {
    const present = group.filter((slug) => parent.has(slug));
    for (let i = 1; i < present.length; i += 1) union(present[0], present[i]);
  }
  const groups = new Map<string, string[]>();
  for (const slug of parent.keys()) {
    const root = find(slug);
    const list = groups.get(root);
    if (list) list.push(slug);
    else groups.set(root, [slug]);
  }
  const bySlug = new Map<string, string[]>();
  for (const slugs of groups.values()) {
    if (slugs.length < 2) continue;
    const unique = [...new Set(slugs)].sort();
    for (const slug of unique) bySlug.set(slug, unique);
  }
  return bySlug;
}

export function aliasGroupOf(slug: string, groups: Map<string, string[]>): string[] {
  return groups.get(slug) ?? [slug];
}

export function areAliases(a: string, b: string, groups: Map<string, string[]>): boolean {
  if (a === b) return true;
  const group = groups.get(a);
  return Boolean(group?.includes(b));
}
