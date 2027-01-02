export function orderTotal(items, discountPercent = 0) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  // BUG: applies percentage as a flat amount and ignores the 0-100 clamp
  return Math.round((subtotal - discountPercent) * 100) / 100;
}
