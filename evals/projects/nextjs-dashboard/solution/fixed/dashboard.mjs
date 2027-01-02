export function filterItems(items, query) {
  const needle = String(query ?? "").trim().toLowerCase();
  if (!needle) return [...items];
  return items.filter((item) => item.title.toLowerCase().includes(needle));
}

export function sortItems(items, sort) {
  const copy = [...items];
  if (sort === "name") return copy.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "score") return copy.sort((a, b) => b.score - a.score);
  return copy;
}

export function paginate(items, page, pageSize = 2) {
  const current = Math.max(1, Math.trunc(page));
  const size = Math.max(1, Math.trunc(pageSize));
  const start = (current - 1) * size;
  return items.slice(start, start + size);
}
