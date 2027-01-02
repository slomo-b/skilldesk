export function buildDeck(data) {
  // BUG: only one flat slide, no title, no chart config and no design tokens
  return [{ content: Object.entries(data).map(([key, value]) => `${key}: ${value}`).join(", ") }];
}
