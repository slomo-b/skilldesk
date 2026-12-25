export interface AliasSkill {
  slug: string;
  name: string;
}

export function normalizeAliasName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Groups skills whose display names are identical (duplicate imports from
 * different upstream repositories). Routing treats any member of the group as
 * an acceptable answer so near-duplicate skills are not trained as negatives.
 */
export function buildAliasGroups(skills: AliasSkill[]): Map<string, string[]> {
  const byName = new Map<string, string[]>();
  for (const skill of skills) {
    const key = normalizeAliasName(skill.name);
    if (!key) continue;
    const list = byName.get(key);
    if (list) list.push(skill.slug);
    else byName.set(key, [skill.slug]);
  }
  const bySlug = new Map<string, string[]>();
  for (const slugs of byName.values()) {
    if (slugs.length < 2) continue;
    const unique = [...new Set(slugs)];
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
