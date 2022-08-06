(function (root) {
  "use strict";

  const CATEGORIES = ["Housing", "Food", "Transport", "Utilities", "Study", "Health", "Income", "Other"];
  const CURRENCY_META = {
    USD: { symbol: "$", decimals: 2 },
  };

  function isValidCategory(category) {
    return CATEGORIES.includes(category);
  }

  const api = {
    CATEGORIES,
    CURRENCY_META,
    isValidCategory,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.BudgetFormat = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
