const test = require("node:test");
const assert = require("node:assert/strict");
const Format = require("../format.js");

test("BudgetFormat converts dollars to integer cents without float drift", () => {
  assert.equal(Format.toCents("12.34"), 1234);
  assert.equal(Format.toCents(0.1) + Format.toCents(0.2), 30);
  assert.equal(Format.formatCurrency(123456, "USD"), "$1,234.56");
  assert.equal(Format.formatCurrency(-450, "USD"), "-$4.50");
});
