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

  const api = {
    DEFAULT_STORAGE_KEY,
    DEFAULT_PREFS_KEY,
    createMemoryStorage,
    resolveStorage,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.BudgetStorage = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
