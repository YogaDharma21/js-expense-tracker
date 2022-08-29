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
    return customStorage || createMemoryStorage();
  }

  function loadEntries(storage, key) {
    const store = resolveStorage(storage);
    const targetKey = key || DEFAULT_STORAGE_KEY;
    try {
      const raw = store.getItem(targetKey);
      if (!raw) return { entries: [], warning: null };
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return { entries: [], warning: "Invalid ledger payload." };
      return { entries: Array.isArray(parsed) ? parsed : [], warning: null };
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

  const api = {
    DEFAULT_STORAGE_KEY,
    DEFAULT_PREFS_KEY,
    createMemoryStorage,
    resolveStorage,
    loadEntries,
    saveEntries,
    clearEntries,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.BudgetStorage = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
