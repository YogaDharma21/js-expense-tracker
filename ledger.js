(function (root) {
  "use strict";

  const Format =
    typeof module !== "undefined" && module.exports
      ? require("./format.js")
      : root.BudgetFormat;

  let idCounter = 0;
  function defaultIdGen() {
    idCounter += 1;
    return "exp_" + Date.now().toString(36) + "_" + idCounter;
  }

  function validateEntryInput(input) {
    const src = input || {};
    const errors = [];
    const title = Format.clampText(src.title, 80);
    const note = Format.clampText(src.note || "", 160);
    if (!title) errors.push("Title is required.");
    const amountCents = Number.isInteger(src.amountCents)
      ? src.amountCents
      : Format.toCents(src.amount);
    if (amountCents === null || !Number.isInteger(amountCents) || amountCents <= 0) {
      errors.push("Amount must be greater than zero.");
    }
    const type = src.type === "income" || src.type === "expense" ? src.type : null;
    if (!type) errors.push("Type must be income or expense.");
    const category = Format.isValidCategory(src.category) ? src.category : null;
    if (!category) errors.push("Select a valid category.");
    if (type === "income" && category !== "Income" && category !== "Other") {
      errors.push("Income entries must use Income or Other category.");
    }
    const date = Format.isValidIsoDate(src.date) ? src.date : null;
    if (!date) errors.push("Date must use YYYY-MM-DD format.");
    return {
      ok: errors.length === 0,
      errors,
      value: { title, amountCents, type, category, date, note },
    };
  }

  function normalizeEntryRecord(raw, fallbackId) {
    const check = validateEntryInput(raw);
    if (!check.ok) return { ok: false, errors: check.errors, entry: null };
    const id = raw && typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : fallbackId;
    const createdAt = raw && typeof raw.createdAt === "number" ? raw.createdAt : Date.now();
    return {
      ok: true,
      errors: [],
      entry: { id, ...check.value, createdAt },
    };
  }

  function createEntry(input, idGen) {
    const gen = typeof idGen === "function" ? idGen : defaultIdGen;
    const res = normalizeEntryRecord(input, gen());
    if (!res.ok) return { ok: false, errors: res.errors, entry: null };
    return res;
  }

  function addEntry(entries, input, idGen) {
    const res = createEntry(input, idGen);
    if (!res.ok) return { ok: false, entries, entry: null, errors: res.errors };
    return { ok: true, entries: entries.concat(res.entry), entry: res.entry, errors: [] };
  }

  function deleteEntry(entries, id) {
    const removed = entries.find((item) => item.id === id) || null;
    const next = entries.filter((item) => item.id !== id);
    return { entries: next, removed };
  }

  function restoreDeletedEntry(entries, deletedEntry) {
    if (!deletedEntry || entries.some((e) => e.id === deletedEntry.id)) return entries;
    return entries.concat(deletedEntry);
  }

  function updateEntry(entries, id, patch) {
    const idx = entries.findIndex((item) => item.id === id);
    if (idx === -1) return { ok: false, entries, errors: ["Entry not found."] };
    const merged = { ...entries[idx], ...patch };
    if (patch && patch.amount !== undefined && patch.amountCents === undefined) {
      delete merged.amountCents;
    }
    const check = validateEntryInput(merged);
    if (!check.ok) return { ok: false, entries, errors: check.errors };
    const next = entries.slice();
    next[idx] = { ...entries[idx], ...check.value };
    return { ok: true, entries: next, entry: next[idx], errors: [] };
  }

  function summarizeEntries(entries) {
    let totalIncomeCents = 0;
    let totalExpenseCents = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    for (let i = 0; i < entries.length; i += 1) {
      const item = entries[i];
      if (item.type === "income") {
        totalIncomeCents += item.amountCents;
        incomeCount += 1;
      } else {
        totalExpenseCents += item.amountCents;
        expenseCount += 1;
      }
    }
    return {
      totalIncomeCents,
      totalExpenseCents,
      netCents: totalIncomeCents - totalExpenseCents,
      count: entries.length,
      incomeCount,
      expenseCount,
    };
  }

  function filterEntries(entries, filters) {
    const f = filters || {};
    const q = String(f.query || "").trim().toLowerCase();
    return entries.filter((item) => {
      if (f.category && f.category !== "all" && item.category !== f.category) return false;
      if (f.type && f.type !== "all" && item.type !== f.type) return false;
      if (f.month && f.month !== "all" && Format.getMonthKey(item.date) !== f.month) return false;
      if (f.dateFrom && item.date < f.dateFrom) return false;
      if (f.dateTo && item.date > f.dateTo) return false;
      if (q) {
        const hay = (item.title + " " + (item.note || "") + " " + item.category).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function sortEntries(entries, sortBy) {
    const copy = entries.slice();
    const mode = sortBy || "date-desc";
    copy.sort((a, b) => {
      let diff = 0;
      if (mode === "date-asc") diff = a.date.localeCompare(b.date);
      else if (mode === "date-desc") diff = b.date.localeCompare(a.date);
      else if (mode === "amount-asc") diff = a.amountCents - b.amountCents;
      else if (mode === "amount-desc") diff = b.amountCents - a.amountCents;
      if (diff !== 0) return diff;
      return (b.createdAt || 0) - (a.createdAt || 0) || a.id.localeCompare(b.id);
    });
    return copy;
  }

  function computeMonthlyTotals(entries) {
    const buckets = new Map();
    for (let i = 0; i < entries.length; i += 1) {
      const item = entries[i];
      const month = Format.getMonthKey(item.date);
      if (!month) continue;
      if (!buckets.has(month)) {
        buckets.set(month, { month, incomeCents: 0, expenseCents: 0, netCents: 0, count: 0 });
      }
      const b = buckets.get(month);
      if (item.type === "income") b.incomeCents += item.amountCents;
      else b.expenseCents += item.amountCents;
      b.netCents = b.incomeCents - b.expenseCents;
      b.count += 1;
    }
    return Array.from(buckets.values()).sort((a, b) => a.month.localeCompare(b.month));
  }

  function listAvailableMonths(entries) {
    const months = new Set();
    entries.forEach((e) => {
      const key = Format.getMonthKey(e.date);
      if (key) months.add(key);
    });
    return Array.from(months).sort((a, b) => b.localeCompare(a));
  }

  function computeCategoryBreakdown(entries, typeFilter) {
    const targetType = typeFilter || "expense";
    const totals = new Map();
    let grandTotal = 0;
    entries.forEach((item) => {
      if (targetType !== "all" && item.type !== targetType) return;
      const prev = totals.get(item.category) || { category: item.category, totalCents: 0, count: 0 };
      prev.totalCents += item.amountCents;
      prev.count += 1;
      totals.set(item.category, prev);
      grandTotal += item.amountCents;
    });
    if (grandTotal === 0) return [];
    return Array.from(totals.values())
      .map((row) => ({
        ...row,
        sharePct: grandTotal > 0 ? Math.round((row.totalCents / grandTotal) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.totalCents - a.totalCents);
  }

  function computeBudgetStatus(entries, monthKey, capCents) {
    const scoped = monthKey && monthKey !== "all" ? filterEntries(entries, { month: monthKey, type: "expense" }) : filterEntries(entries, { type: "expense" });
    const spentCents = scoped.reduce((sum, item) => sum + item.amountCents, 0);
    if (!Number.isInteger(capCents) || capCents <= 0) {
      return { month: monthKey || "all", spentCents, capCents: 0, remainingCents: 0, usedPct: 0, level: "none" };
    }
    const remainingCents = capCents - spentCents;
    const usedPct = Math.round((spentCents / capCents) * 100);
    const level = spentCents > capCents ? "over" : usedPct >= 80 ? "warn" : "ok";
    return { month: monthKey || "all", spentCents, capCents, remainingCents, usedPct, level };
  }

  function exportLedgerJson(entries, meta) {
    const summary = summarizeEntries(entries);
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      meta: meta || {},
      count: entries.length,
      summary,
      entries,
    };
    return JSON.stringify(payload, null, 2);
  }

  function exportLedgerCsv(entries) {
    const header = ["id", "date", "type", "category", "title", "amount", "note"].join(",");
    const rows = entries.map((item) => {
      return [
        Format.escapeCsvField(item.id),
        Format.escapeCsvField(item.date),
        Format.escapeCsvField(item.type),
        Format.escapeCsvField(item.category),
        Format.escapeCsvField(item.title),
        Format.escapeCsvField(Format.fromCents(item.amountCents)),
        Format.escapeCsvField(item.note || ""),
      ].join(",");
    });
    return [header].concat(rows).join("\n") + "\n";
  }

  function importLedgerJson(rawJson, existingEntries, mode) {
    let parsed;
    try {
      parsed = JSON.parse(rawJson);
    } catch (_err) {
      return { ok: false, entries: existingEntries || [], importedCount: 0, skippedDuplicates: 0, errors: ["Invalid JSON syntax."] };
    }
    const rawList = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.entries) ? parsed.entries : null;
    if (!rawList) {
      return { ok: false, entries: existingEntries || [], importedCount: 0, skippedDuplicates: 0, errors: ["JSON must contain an entries array."] };
    }
    const existingIds = new Set((existingEntries || []).map((e) => e.id));
    const useMerge = mode === "merge";
    const accepted = [];
    const errors = [];
    let skippedDuplicates = 0;
    for (let i = 0; i < rawList.length; i += 1) {
      const item = rawList[i];
      const cleanItem = item && typeof item === "object" ? { ...item, note: Format.clampText(item.note || "", 160) } : item;
      const res = typeof normalizeEntryRecord === "function"
        ? normalizeEntryRecord(cleanItem, defaultIdGen())
        : createEntry(cleanItem, defaultIdGen);
      if (!res.ok) {
        errors.push("Row " + (i + 1) + ": " + res.errors.join(" "));
        continue;
      }
      const entry = res.entry;
      if (useMerge && existingIds.has(entry.id)) {
        skippedDuplicates += 1;
        continue;
      }
      accepted.push(entry);
    }
    if (errors.length > 0 && accepted.length === 0 && rawList.length > 0) {
      return { ok: false, entries: existingEntries || [], importedCount: 0, skippedDuplicates, errors };
    }
    const finalEntries = (typeof useMerge !== "undefined" && useMerge) ? (existingEntries || []).concat(accepted) : accepted;
    return { ok: true, entries: finalEntries, importedCount: accepted.length, skippedDuplicates, errors };
  }

  const api = {
    validateEntryInput,
    normalizeEntryRecord,
    createEntry,
    addEntry,
    deleteEntry,
    restoreDeletedEntry,
    updateEntry,
    summarizeEntries,
    filterEntries,
    sortEntries,
    computeMonthlyTotals,
    listAvailableMonths,
    computeCategoryBreakdown,
    computeBudgetStatus,
    exportLedgerJson,
    exportLedgerCsv,
    importLedgerJson,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.BudgetLedger = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
