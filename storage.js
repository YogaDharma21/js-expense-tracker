(function (root) {
  "use strict";

  const DEFAULT_STORAGE_KEY = "budget_ledger_v1";
  const DEFAULT_PREFS_KEY = "budget_prefs_v1";

  function createMemoryStorage() {
    const map = new Map();
    return {
      getItem(k) { return map.has(k) ? map.get(k) : null; },
      setItem(k, v) { map.set(k, String(v)); },
      removeItem(k) { map.delete(k); },
    };
  }

  function resolveStorage(customStorage) {
    if (customStorage) return customStorage;
    try {
      if (typeof localStorage !== "undefined") return localStorage;
    } catch (_err) {
      return createMemoryStorage();
    }
    return createMemoryStorage();
  }

  function safeJsonParse(raw) {
    try {
      return { ok: true, value: JSON.parse(raw) };
    } catch (_err) {
      return { ok: false, value: null };
    }
  }

  function loadEntries(storage, key) {
    const store = resolveStorage(storage);
    const targetKey = key || DEFAULT_STORAGE_KEY;
    try {
      const raw = store.getItem(targetKey);
      if (!raw) return { entries: [], warning: null };
      const parsed = safeJsonParse(raw);
      if (!parsed.ok) return { entries: [], warning: "Corrupt storage JSON ignored." };
      if (!Array.isArray(parsed.value)) return { entries: [], warning: "Invalid ledger array payload." };
      return { entries: parsed.value, warning: null };
    } catch (_err) {
      return { entries: [], warning: "Failed to parse stored entries." };
    }
  }

  function saveEntries(entries, storage, key) {
    const store = resolveStorage(storage);
    const targetKey = key || DEFAULT_STORAGE_KEY;
    if (!Array.isArray(entries)) {
      return { ok: false, error: "Entries must be an array." };
    }
    try {
      store.setItem(targetKey, JSON.stringify(entries));
      return { ok: true, error: null };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : "Storage write failed." };
    }
  }

  function clearEntries(storage, key) {
    const store = resolveStorage(storage);
    store.removeItem(key || DEFAULT_STORAGE_KEY);
  }

  function loadPreferences(storage, key) {
    const store = resolveStorage(storage);
    const defaults = { currency: "USD", budgetCapCents: 0 };
    try {
      const raw = store.getItem(key || DEFAULT_PREFS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return defaults;
      const currency = ["USD", "EUR", "IDR"].includes(parsed.currency) ? parsed.currency : "USD";
      const rawCap = Number(parsed.budgetCapCents);
      const budgetCapCents = Number.isInteger(rawCap) && rawCap >= 0 ? rawCap : 0;
      return { currency, budgetCapCents };
    } catch (_err) {
      return defaults;
    }
  }

  function savePreferences(prefs, storage, key) {
    const store = resolveStorage(storage);
    const clean = {
      currency: prefs && ["USD", "EUR", "IDR"].includes(prefs.currency) ? prefs.currency : "USD",
      budgetCapCents: prefs && Number.isInteger(prefs.budgetCapCents) && prefs.budgetCapCents >= 0 ? prefs.budgetCapCents : 0,
    };
    try {
      store.setItem(key || DEFAULT_PREFS_KEY, JSON.stringify(clean));
      return { ok: true };
    } catch (_err) {
      return { ok: false };
    }
  }

  const api = {
    DEFAULT_STORAGE_KEY,
    DEFAULT_PREFS_KEY,
    createMemoryStorage,
    resolveStorage,
    loadEntries,
    saveEntries,
    clearEntries,
    loadPreferences,
    savePreferences,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.BudgetStorage = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
