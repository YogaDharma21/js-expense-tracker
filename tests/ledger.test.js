const test = require("node:test");
const assert = require("node:assert/strict");
const Format = require("../format.js");
const Storage = require("../storage.js");
const Ledger = require("../ledger.js");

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

test("BudgetStorage persists entries using in-memory storage adapter", () => {
  const mem = Storage.createMemoryStorage();
  const sample = [{ id: "1", title: "Coffee", amountCents: 450, type: "expense", category: "Food", date: "2022-08-12" }];
  assert.equal(Storage.saveEntries(sample, mem).ok, true);
  const loaded = Storage.loadEntries(mem);
  assert.equal(loaded.entries.length, 1);
  assert.equal(loaded.entries[0].title, "Coffee");
});

test("BudgetStorage recovers from corrupt JSON and quota exceptions", () => {
  const mem = Storage.createMemoryStorage();
  mem.setItem(Storage.DEFAULT_STORAGE_KEY, "{bad json");
  const bad = Storage.loadEntries(mem);
  assert.deepEqual(bad.entries, []);
  assert.ok(bad.warning);
  const throwing = { setItem() { throw new Error("QuotaExceeded"); }, getItem() { return null; }, removeItem() {} };
  const write = Storage.saveEntries([], throwing);
  assert.equal(write.ok, false);
});

test("BudgetStorage sanitizes preferences and budgetCapCents", () => {
  const mem = Storage.createMemoryStorage();
  mem.setItem(Storage.DEFAULT_PREFS_KEY, JSON.stringify({ currency: "BAD", budgetCapCents: -50 }));
  const prefs = Storage.loadPreferences(mem);
  assert.equal(prefs.currency, "USD");
  assert.equal(prefs.budgetCapCents, 0);
});

test("BudgetLedger adds, updates, and deletes entries immutably", () => {
  let list = [];
  const a = Ledger.addEntry(list, { title: "Lunch", amount: "12.50", type: "expense", category: "Food", date: "2022-09-01" }, () => "e1");
  assert.equal(a.ok, true);
  list = a.entries;
  const u = Ledger.updateEntry(list, "e1", { amount: "15.00" });
  assert.equal(u.ok, true);
  assert.equal(u.entry.amountCents, 1500);
  const d = Ledger.deleteEntry(u.entries, "e1");
  assert.equal(d.entries.length, 0);
  assert.equal(d.removed.id, "e1");
});
