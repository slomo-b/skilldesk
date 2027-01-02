export function filterItems(items, query) {
  if (!query) return [...items];
  // BUG: case-sensitive filter
  return items.filter((item) => item.title.includes(query));
}

export function sortItems(items, sort) {
  // BUG: mutates the input array and always sorts descending
  if (sort === "name") return items.sort((a, b) => b.title.localeCompare(a.title));
  if (sort === "score") return items.sort((a, b) => b.score - a.score);
  return items;
}

export function paginate(items, page, pageSize = 2) {
  // BUG: page is 1-based in the UI but the offset treats it as 0-based
  return items.slice(page * pageSize, (page + 1) * pageSize);
}
