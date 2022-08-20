const test = require("node:test");
const assert = require("node:assert/strict");
const Format = require("../format.js");

test("BudgetFormat converts dollars to integer cents without float drift", () => {
  assert.equal(Format.toCents("12.34"), 1234);
  assert.equal(Format.toCents(0.1) + Format.toCents(0.2), 30);
  assert.equal(Format.formatCurrency(123456, "USD"), "$1,234.56");
  assert.equal(Format.formatCurrency(-450, "USD"), "-$4.50");
});

test("BudgetFormat validates leap years and rejects invalid calendar dates", () => {
  assert.equal(Format.isValidIsoDate("2024-02-29"), true);
  assert.equal(Format.isValidIsoDate("2023-02-29"), false);
  assert.equal(Format.isValidIsoDate("2022-02-30"), false);
  assert.equal(Format.formatMonthLabel("2022-09"), "Sep 2022");
});
