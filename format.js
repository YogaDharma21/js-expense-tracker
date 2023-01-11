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
      const clean = String(raw).trim().replace(/,/g, "");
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
    const safe = cents === 0 ? 0 : Math.trunc(cents);
    const sign = safe < 0 ? "-" : "";
    const absCents = Math.abs(safe);
    const wholeUnits = meta.decimals === 0 ? Math.round(absCents / 100) : Math.floor(absCents / 100);
    const wholeStr = String(wholeUnits).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    if (meta.decimals === 0) return sign + meta.symbol + wholeStr;
    const frac = String(absCents % 100).padStart(2, "0");
    return sign + meta.symbol + wholeStr + "." + frac;
  }

  function isValidIsoDate(dateStr) {
    if (typeof dateStr !== "string") return false;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
    if (!match) return false;
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function getMonthKey(dateStr) {
    return isValidIsoDate(dateStr) ? dateStr.slice(0, 7) : "";
  }

  function formatMonthLabel(monthKey) {
    const match = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ""));
    if (!match) return String(monthKey || "");
    const idx = Number(match[2]) - 1;
    return (MONTHS[idx] || match[2]) + " " + match[1];
  }

  function normalizeWhitespace(value) {
    return String(value === undefined || value === null ? "" : value).trim().replace(/\s+/g, " ");
  }

  function clampText(value, maxLen) {
    const clean = normalizeWhitespace(value);
    return clean.length > maxLen ? clean.slice(0, maxLen) : clean;
  }

  function escapeCsvField(value) {
    const text = String(value === undefined || value === null ? "" : value);
    if (/[",\r\n]/.test(text)) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  const api = {
    CATEGORIES,
    CURRENCY_META,
    isValidCategory,
    toCents,
    fromCents,
    formatCurrency,
    isValidIsoDate,
    getMonthKey,
    formatMonthLabel,
    normalizeWhitespace,
    clampText,
    escapeCsvField,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.BudgetFormat = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
