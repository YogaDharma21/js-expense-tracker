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

test("BudgetLedger rejects invalid amounts/dates and summarizes cent totals", () => {
  const bad = Ledger.addEntry([], { title: "", amount: "-5", type: "expense", category: "Food", date: "2022-02-30" });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.length >= 3);
  let list = [];
  list = Ledger.addEntry(list, { title: "Pay", amount: "1000.00", type: "income", category: "Income", date: "2022-09-01" }, () => "i1").entries;
  list = Ledger.addEntry(list, { title: "Rent", amount: "420.50", type: "expense", category: "Housing", date: "2022-09-02" }, () => "e2").entries;
  const sum = Ledger.summarizeEntries(list);
  assert.equal(sum.totalIncomeCents, 100000);
  assert.equal(sum.totalExpenseCents, 42050);
  assert.equal(sum.netCents, 57950);
});

test("BudgetLedger filters by category, month, type, and search query", () => {
  let list = [];
  list = Ledger.addEntry(list, { title: "Train Pass", amount: "30", type: "expense", category: "Transport", date: "2022-09-03", note: "Sept pass" }, () => "1").entries;
  list = Ledger.addEntry(list, { title: "Book", amount: "20", type: "expense", category: "Study", date: "2022-10-04" }, () => "2").entries;
  assert.equal(Ledger.filterEntries(list, { month: "2022-09" }).length, 1);
  assert.equal(Ledger.filterEntries(list, { category: "Study" }).length, 1);
  assert.equal(Ledger.filterEntries(list, { query: "sept" }).length, 1);
});

test("BudgetLedger sorts deterministically and aggregates monthly totals", () => {
  const entries = [
    { id: "a", title: "A", amountCents: 1000, type: "expense", category: "Food", date: "2022-10-05", createdAt: 10 },
    { id: "b", title: "B", amountCents: 5000, type: "income", category: "Income", date: "2022-09-01", createdAt: 20 },
    { id: "c", title: "C", amountCents: 2000, type: "expense", category: "Food", date: "2022-09-10", createdAt: 30 },
  ];
  const sorted = Ledger.sortEntries(entries, "amount-desc");
  assert.equal(sorted[0].id, "b");
  const monthly = Ledger.computeMonthlyTotals(entries);
  assert.equal(monthly.length, 2);
  assert.equal(monthly[0].month, "2022-09");
  assert.equal(monthly[0].netCents, 3000);
});

test("BudgetLedger computes category shares and budget cap status", () => {
  const entries = [
    { id: "1", title: "Rent", amountCents: 60000, type: "expense", category: "Housing", date: "2022-11-01" },
    { id: "2", title: "Dinner", amountCents: 20000, type: "expense", category: "Food", date: "2022-11-02" },
  ];
  const breakdown = Ledger.computeCategoryBreakdown(entries, "expense");
  assert.equal(breakdown[0].category, "Housing");
  assert.equal(breakdown[0].sharePct, 75);
  assert.deepEqual(Ledger.computeCategoryBreakdown([], "expense"), []);
  const warn = Ledger.computeBudgetStatus(entries, "2022-11", 90000);
  assert.equal(warn.level, "warn");
  const over = Ledger.computeBudgetStatus(entries, "2022-11", 70000);
  assert.equal(over.level, "over");
});

test("BudgetLedger exports and re-imports JSON cleanly", () => {
  const entries = [
    { id: "x1", title: "Desk Lamp", amountCents: 3500, type: "expense", category: "Study", date: "2022-12-01", note: "LED", createdAt: 100 },
  ];
  const json = Ledger.exportLedgerJson(entries);
  const res = Ledger.importLedgerJson(json, [], "replace");
  assert.equal(res.ok, true);
  assert.equal(res.importedCount, 1);
  assert.equal(res.entries[0].title, "Desk Lamp");
});

test("BudgetLedger deduplicates merge imports and rejects corrupt payloads", () => {
  const existing = [
    { id: "x1", title: "Desk Lamp", amountCents: 3500, type: "expense", category: "Study", date: "2022-12-01", note: "", createdAt: 100 },
  ];
  const payload = JSON.stringify({ entries: [existing[0], { id: "x2", title: "Pen", amountCents: 200, type: "expense", category: "Study", date: "2022-12-02" }] });
  const merged = Ledger.importLedgerJson(payload, existing, "merge");
  assert.equal(merged.ok, true);
  assert.equal(merged.importedCount, 1);
  assert.equal(merged.skippedDuplicates, 1);
  assert.equal(merged.entries.length, 2);
  assert.equal(Ledger.importLedgerJson("not-json").ok, false);
});

test("BudgetLedger restores deleted entries and Format parses comma strings", () => {
  assert.equal(Format.toCents("1,250.75"), 125075);
  const row = { id: "u1", title: "Tea", amountCents: 350, type: "expense", category: "Food", date: "2022-12-15", createdAt: 1 };
  const afterDel = Ledger.deleteEntry([row], "u1");
  assert.equal(afterDel.entries.length, 0);
  const restored = Ledger.restoreDeletedEntry(afterDel.entries, afterDel.removed);
  assert.equal(restored.length, 1);
});

test("BudgetFormat avoids negative zero and Ledger clamps imported notes", () => {
  assert.equal(Format.formatCurrency(-0, "USD"), "$0.00");
  assert.equal(Format.formatCurrency(25000, "IDR"), "Rp 250");
  const longNote = "x".repeat(220);
  const imp = Ledger.importLedgerJson(JSON.stringify([{ id: "n1", title: "NoteTest", amountCents: 100, type: "expense", category: "Other", date: "2023-01-10", note: longNote }]));
  assert.equal(imp.ok, true);
  assert.equal(imp.entries[0].note.length, 160);
});

test("BudgetLedger exports RFC-4180 CSV and filters by dateFrom/dateTo", () => {
  const rows = [
    { id: "c1", title: "Coffee, Iced", amountCents: 550, type: "expense", category: "Food", date: "2023-01-05", note: 'With "oat" milk' },
    { id: "c2", title: "Train", amountCents: 1200, type: "expense", category: "Transport", date: "2023-01-15", note: "" },
  ];
  const csv = Ledger.exportLedgerCsv(rows);
  assert.ok(csv.includes('"Coffee, Iced"'));
  assert.ok(csv.includes('"With ""oat"" milk"'));
  const ranged = Ledger.filterEntries(rows, { dateFrom: "2023-01-10", dateTo: "2023-01-20" });
  assert.equal(ranged.length, 1);
  assert.equal(ranged[0].id, "c2");
});
