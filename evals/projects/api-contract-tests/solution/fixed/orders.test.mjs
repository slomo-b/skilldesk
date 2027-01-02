import assert from "node:assert/strict";
import { test } from "node:test";
import { orderTotal } from "./orders.mjs";

test("applies percentage discount", () => {
  assert.equal(orderTotal([{ price: 30, qty: 2 }], 10), 54);
});

test("clamps discount edge cases", () => {
  assert.equal(orderTotal([{ price: 30, qty: 2 }], 150), 0);
  assert.equal(orderTotal([{ price: 30, qty: 2 }], -5), 60);
});
