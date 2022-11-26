(function (root) {
  "use strict";

  function isoOffsetDate(daysOffset) {
    const d = new Date(Date.now() + daysOffset * 86400000);
    return d.toISOString().slice(0, 10);
  }

  function initApp() {
    if (typeof document === "undefined") return;
    const Format = root.BudgetFormat;
    const Storage = root.BudgetStorage;
    const Ledger = root.BudgetLedger;
    if (!Format || !Storage || !Ledger) return;

    let entries = Storage.loadEntries().entries;
    let prefs = Storage.loadPreferences();
    let filters = { category: "all", month: "all", type: "all", query: "", sortBy: "date-desc" };
    let lastDeleted = null;

    const kpiIncome = document.getElementById("kpi-income");
    const kpiIncomeCount = document.getElementById("kpi-income-count");
    const kpiExpense = document.getElementById("kpi-expense");
    const kpiExpenseCount = document.getElementById("kpi-expense-count");
    const kpiNet = document.getElementById("kpi-net");
    const kpiTotalCount = document.getElementById("kpi-total-count");
    const kpiCapStatus = document.getElementById("kpi-cap-status");
    const capFill = document.getElementById("cap-fill");
    const entryForm = document.getElementById("entry-form");
    const editingIdEl = document.getElementById("editing-id");
    const formHeadingEl = document.getElementById("form-heading");
    const titleEl = document.getElementById("entry-title");
    const amountEl = document.getElementById("entry-amount");
    const typeEl = document.getElementById("entry-type");
    const categoryEl = document.getElementById("entry-category");
    const dateEl = document.getElementById("entry-date");
    const noteEl = document.getElementById("entry-note");
    const cancelEditEl = document.getElementById("entry-cancel-edit");
    const formErrorEl = document.getElementById("form-error");
    const searchEl = document.getElementById("filter-search");
    const filterCatEl = document.getElementById("filter-category");
    const filterMonthEl = document.getElementById("filter-month");
    const filterSortEl = document.getElementById("filter-sort");
    const typeBtns = Array.from(document.querySelectorAll("[data-type-filter]"));
    const listEl = document.getElementById("entry-list");
    const emptyEl = document.getElementById("empty-state");
    const subtotalEl = document.getElementById("filtered-subtotal");
    const monthlyTbody = document.getElementById("monthly-tbody");
    const catBarsEl = document.getElementById("category-bars");
    const currencyEl = document.getElementById("currency-select");
    const capInputEl = document.getElementById("budget-cap-input");
    const capSaveEl = document.getElementById("budget-cap-save");
    const exportBtn = document.getElementById("export-json-btn");
    const exportCsvBtn = document.getElementById("export-csv-btn");
    const importInput = document.getElementById("import-json-input");
    const sampleBtn = document.getElementById("load-sample-btn");
    const clearBtn = document.getElementById("clear-all-btn");
    const undoBanner = document.getElementById("undo-banner");
    const undoLabel = document.getElementById("undo-label");
    const undoBtn = document.getElementById("undo-btn");
    const todayBtn = document.getElementById("date-today-btn");
    const yesterdayBtn = document.getElementById("date-yesterday-btn");

    function populateCategories() {
      if (categoryEl) {
        categoryEl.innerHTML = "";
        Format.CATEGORIES.forEach((cat) => {
          const opt = document.createElement("option");
          opt.value = cat;
          opt.textContent = cat;
          categoryEl.appendChild(opt);
        });
        categoryEl.value = "Food";
      }
      if (filterCatEl) {
        filterCatEl.innerHTML = '<option value="all">All Categories</option>';
        Format.CATEGORIES.forEach((cat) => {
          const opt = document.createElement("option");
          opt.value = cat;
          opt.textContent = cat;
          filterCatEl.appendChild(opt);
        });
      }
    }
    populateCategories();
    if (dateEl && !dateEl.value) dateEl.value = isoOffsetDate(0);
    if (currencyEl) currencyEl.value = prefs.currency;
    if (capInputEl) capInputEl.value = Format.fromCents(prefs.budgetCapCents);

    function renderKpis(allEntries) {
      const sum = Ledger.summarizeEntries(allEntries);
      if (kpiIncome) kpiIncome.textContent = Format.formatCurrency(sum.totalIncomeCents, prefs.currency);
      if (kpiIncomeCount) kpiIncomeCount.textContent = sum.incomeCount + " entries";
      if (kpiExpense) kpiExpense.textContent = Format.formatCurrency(sum.totalExpenseCents, prefs.currency);
      if (kpiExpenseCount) kpiExpenseCount.textContent = sum.expenseCount + " entries";
      if (kpiNet) {
        const netVal = sum.netCents === 0 ? 0 : sum.netCents;
        kpiNet.textContent = Format.formatCurrency(netVal, prefs.currency);
        kpiNet.className = "kpi-value num " + (netVal < 0 ? "amt-expense" : "amt-income");
      }
      if (kpiTotalCount) kpiTotalCount.textContent = sum.count + " total";
      const capInfo = Ledger.computeBudgetStatus(allEntries, filters.month, prefs.budgetCapCents);
      if (kpiCapStatus) {
        kpiCapStatus.textContent = capInfo.level === "none" ? "No Cap" : capInfo.usedPct + "% used";
      }
      if (capFill) {
        const pct = Math.min(100, Math.max(0, capInfo.usedPct));
        capFill.style.width = (capInfo.level === "none" ? 0 : pct) + "%";
        capFill.className = "cap-fill" + (capInfo.level === "over" ? " is-over" : capInfo.level === "warn" ? " is-warn" : "");
      }
    }
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initApp);
    } else {
      initApp();
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
