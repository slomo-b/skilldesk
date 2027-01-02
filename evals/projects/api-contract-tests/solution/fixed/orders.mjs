export function orderTotal(items, discountPercent = 0) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const pct = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  return Math.round(subtotal * (1 - pct / 100) * 100) / 100;
}
