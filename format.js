(function (root) {
  "use strict";

  const CATEGORIES = ["Housing", "Food", "Transport", "Utilities", "Study", "Health", "Income", "Other"];
  const CURRENCY_META = {
    USD: { symbol: "$", decimals: 2 },
    EUR: { symbol: "EUR ", decimals: 2 },
    IDR: { symbol: "Rp ", decimals: 0 },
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

  function formatCurrency(cents, code) {
    const meta = CURRENCY_META[code] || CURRENCY_META.USD;
    const safe = Math.trunc(cents);
    const absStr = (Math.abs(safe) / 100).toFixed(meta.decimals);
    return (safe < 0 ? "-" : "") + meta.symbol + absStr;
  }

  function isValidIsoDate(dateStr) {
    return typeof dateStr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
  }

  const api = {
    CATEGORIES,
    CURRENCY_META,
    isValidCategory,
    toCents,
    fromCents,
    formatCurrency,
    isValidIsoDate,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.BudgetFormat = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
