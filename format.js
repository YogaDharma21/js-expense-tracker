(function (root) {
  "use strict";

  const CATEGORIES = ["Housing", "Food", "Transport", "Utilities", "Study", "Health", "Income", "Other"];
  const CURRENCY_META = {
    USD: { symbol: "$", decimals: 2 },
  };

  function isValidCategory(category) {
    return CATEGORIES.includes(category);
  }

  function toCents(raw) {
    if (typeof raw === "number") {
      if (!Number.isFinite(raw)) return null;
      return Math.sign(raw) * Math.round((Math.abs(raw) + Number.EPSILON) * 100);
    }
    if (typeof raw === "string") {
      const clean = String(raw).trim();
      if (!/^-?\d+(\.\d{1,2})?$/.test(clean)) return null;
      const num = Number(clean);
      if (!Number.isFinite(num)) return null;
      return Math.sign(num) * Math.round((Math.abs(num) + Number.EPSILON) * 100);
    }
    return null;
  }

  function fromCents(cents) {
    if (!Number.isFinite(cents)) return "0.00";
    return (cents / 100).toFixed(2);
  }

  const api = {
    CATEGORIES,
    CURRENCY_META,
    isValidCategory,
    toCents,
    fromCents,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.BudgetFormat = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
