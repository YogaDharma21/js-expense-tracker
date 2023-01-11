(function (root) {
  "use strict";

  function isoOffsetDate(daysOffset) {
    const d = new Date(Date.now() + daysOffset * 86400000);
    return d.toISOString().slice(0, 10);
  }

  function renderEmptyState(emptyEl, visibleCount, totalCount) {
    if (!emptyEl) return;
    emptyEl.hidden = visibleCount > 0;
    emptyEl.textContent = totalCount === 0 ? "No entries recorded yet." : "No entries match the current filter.";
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

    function syncMonthDropdown() {
      if (!filterMonthEl) return;
      const months = Ledger.listAvailableMonths(entries);
      const prev = filters.month;
      filterMonthEl.innerHTML = '<option value="all">All Months</option>';
      months.forEach((m) => {
        const opt = document.createElement("option");
        opt.value = m;
        opt.textContent = Format.formatMonthLabel(m);
        filterMonthEl.appendChild(opt);
      });
      filters.month = prev === "all" || months.includes(prev) ? prev : "all";
      filterMonthEl.value = filters.month;
    }

    function renderMonthlyTable() {
      if (!monthlyTbody) return;
      monthlyTbody.innerHTML = "";
      const rows = Ledger.computeMonthlyTotals(entries);
      rows.forEach((r) => {
        const tr = document.createElement("tr");
        const tdM = document.createElement("td");
        tdM.textContent = Format.formatMonthLabel(r.month);
        const tdI = document.createElement("td");
        tdI.className = "num amt-income";
        tdI.textContent = Format.formatCurrency(r.incomeCents, prefs.currency);
        const tdE = document.createElement("td");
        tdE.className = "num amt-expense";
        tdE.textContent = Format.formatCurrency(r.expenseCents, prefs.currency);
        const tdN = document.createElement("td");
        tdN.className = "num";
        tdN.textContent = Format.formatCurrency(r.netCents, prefs.currency);
        tr.append(tdM, tdI, tdE, tdN);
        monthlyTbody.appendChild(tr);
      });
    }

    function renderCategoryBars(scopedEntries) {
      if (!catBarsEl) return;
      catBarsEl.innerHTML = "";
      const rows = Ledger.computeCategoryBreakdown(scopedEntries, "expense");
      rows.forEach((row) => {
        const wrap = document.createElement("div");
        wrap.className = "bar-item";
        const head = document.createElement("div");
        head.className = "bar-head";
        const lbl = document.createElement("span");
        lbl.textContent = row.category;
        const val = document.createElement("span");
        val.className = "num";
        val.textContent = Format.formatCurrency(row.totalCents, prefs.currency) + " (" + row.sharePct + "%)";
        head.append(lbl, val);
        const track = document.createElement("div");
        track.className = "bar-track";
        const fill = document.createElement("div");
        fill.className = "bar-fill";
        const clamped = Math.min(100, Math.max(0, row.sharePct));
        fill.style.width = clamped + "%";
        track.setAttribute("aria-label", row.category + " " + clamped + "%");
        track.appendChild(fill);
        wrap.append(head, track);
        catBarsEl.appendChild(wrap);
      });
    }

    function resetEditMode() {
      if (editingIdEl) editingIdEl.value = "";
      if (formHeadingEl) formHeadingEl.textContent = "Add Entry";
      if (cancelEditEl) cancelEditEl.hidden = true;
    }

    function renderAll() {
      syncMonthDropdown();
      const filtered = Ledger.sortEntries(Ledger.filterEntries(entries, filters), filters.sortBy);
      renderKpis(entries);
      renderMonthlyTable();
      renderCategoryBars(filtered);
      if (subtotalEl) {
        const sub = Ledger.summarizeEntries(filtered);
        subtotalEl.textContent = "Showing " + filtered.length + " entries | Net " + Format.formatCurrency(sub.netCents, prefs.currency);
      }
      if (listEl) {
        listEl.innerHTML = "";
        filtered.forEach((item) => {
          const li = document.createElement("li");
          li.className = "entry-row";
          const left = document.createElement("div");
          const title = document.createElement("div");
          title.className = "entry-title";
          title.textContent = item.title;
          const meta = document.createElement("div");
          meta.className = "entry-meta num";
          const cat = document.createElement("span");
          cat.className = "badge-cat";
          cat.textContent = item.category;
          meta.appendChild(cat);
          meta.appendChild(document.createTextNode(item.date + (item.note ? " | " + item.note : "")));
          left.append(title, meta);
          const right = document.createElement("div");
          right.className = "row-actions";
          const amt = document.createElement("span");
          amt.className = "num " + (item.type === "income" ? "amt-income" : "amt-expense");
          const prefix = item.type === "income" ? "+" : "-";
          amt.textContent = prefix + Format.formatCurrency(item.amountCents, prefs.currency);
          const editBtn = document.createElement("button");
          editBtn.type = "button";
          editBtn.className = "btn btn-sm";
          editBtn.textContent = "Edit";
          editBtn.addEventListener("click", () => {
            if (editingIdEl) editingIdEl.value = item.id;
            if (formHeadingEl) formHeadingEl.textContent = "Edit Entry";
            if (cancelEditEl) cancelEditEl.hidden = false;
            if (titleEl) titleEl.value = item.title;
            if (amountEl) amountEl.value = Format.fromCents(item.amountCents);
            if (typeEl) typeEl.value = item.type;
            if (categoryEl) categoryEl.value = item.category;
            if (dateEl) dateEl.value = item.date;
            if (noteEl) noteEl.value = item.note || "";
          });
          const delBtn = document.createElement("button");
          delBtn.type = "button";
          delBtn.className = "btn btn-sm";
          delBtn.textContent = "Delete";
          delBtn.addEventListener("click", () => {
            const res = Ledger.deleteEntry(entries, item.id);
            entries = res.entries;
            lastDeleted = res.removed;
            if (editingIdEl && editingIdEl.value === item.id) resetEditMode();
            Storage.saveEntries(entries);
            if (undoBanner && undoLabel && lastDeleted) {
              undoBanner.hidden = false;
              undoLabel.textContent = "Deleted: " + lastDeleted.title;
            }
            renderAll();
          });
          right.append(amt, editBtn, delBtn);
          li.append(left, right);
          listEl.appendChild(li);
        });
      }
      if (typeof renderEmptyState === "function") renderEmptyState(emptyEl, filtered.length, entries.length);
      else if (emptyEl) emptyEl.hidden = filtered.length > 0;
    }

    if (entryForm) {
      entryForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (formErrorEl) formErrorEl.textContent = "";
        const payload = {
          title: titleEl ? titleEl.value : "",
          amount: amountEl ? amountEl.value : "",
          type: typeEl ? typeEl.value : "expense",
          category: categoryEl ? categoryEl.value : "Food",
          date: dateEl ? dateEl.value : "",
          note: noteEl ? noteEl.value : "",
        };
        const editId = editingIdEl ? editingIdEl.value : "";
        const res = editId ? Ledger.updateEntry(entries, editId, payload) : Ledger.addEntry(entries, payload);
        if (!res.ok) {
          if (formErrorEl) formErrorEl.textContent = res.errors.join(" ");
          return;
        }
        entries = res.entries;
        Storage.saveEntries(entries);
        entryForm.reset();
        if (dateEl) dateEl.value = isoOffsetDate(0);
        resetEditMode();
        renderAll();
      });
    }
    if (cancelEditEl) {
      cancelEditEl.addEventListener("click", () => {
        if (entryForm) entryForm.reset();
        if (dateEl) dateEl.value = isoOffsetDate(0);
        resetEditMode();
      });
    }

    if (searchEl) searchEl.addEventListener("input", () => { filters.query = searchEl.value; renderAll(); });
    if (filterCatEl) filterCatEl.addEventListener("change", () => { filters.category = filterCatEl.value; renderAll(); });
    if (filterMonthEl) filterMonthEl.addEventListener("change", () => { filters.month = filterMonthEl.value; renderAll(); });
    if (filterSortEl) filterSortEl.addEventListener("change", () => { filters.sortBy = filterSortEl.value; renderAll(); });
    typeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        filters.type = btn.getAttribute("data-type-filter") || "all";
        typeBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        renderAll();
      });
    });

    if (exportBtn) {
      exportBtn.addEventListener("click", () => {
        const json = Ledger.exportLedgerJson(entries, { currency: prefs.currency });
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "expense-ledger-" + isoOffsetDate(0) + ".json";
        a.click();
        URL.revokeObjectURL(url);
      });
    }
    if (importInput) {
      importInput.addEventListener("change", () => {
        const file = importInput.files && importInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const res = Ledger.importLedgerJson(String(reader.result || ""), entries, "merge");
          if (!res.ok) {
            if (formErrorEl) formErrorEl.textContent = res.errors.join(" ");
          } else {
            entries = res.entries;
            Storage.saveEntries(entries);
            renderAll();
          }
          importInput.value = "";
        };
        reader.readAsText(file);
      });
    }

    if (exportCsvBtn) {
      exportCsvBtn.addEventListener("click", () => {
        const csv = Ledger.exportLedgerCsv(entries);
        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "expense-ledger-" + isoOffsetDate(0) + ".csv";
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    if (currencyEl) {
      currencyEl.addEventListener("change", () => {
        prefs = { ...prefs, currency: currencyEl.value };
        Storage.savePreferences(prefs);
        renderAll();
      });
    }
    if (capSaveEl && capInputEl) {
      capSaveEl.addEventListener("click", () => {
        const cents = Format.toCents(capInputEl.value);
        if (cents === null || cents < 0) {
          if (formErrorEl) formErrorEl.textContent = "Cap must be zero or positive.";
          return;
        }
        prefs = { ...prefs, budgetCapCents: cents };
        Storage.savePreferences(prefs);
        renderAll();
      });
    }

    if (sampleBtn) {
      sampleBtn.addEventListener("click", () => {
        const samples = [
          { title: "Monthly Allowance", amount: "1200.00", type: "income", category: "Income", date: isoOffsetDate(-12) },
          { title: "Campus Rent", amount: "450.00", type: "expense", category: "Housing", date: isoOffsetDate(-10) },
          { title: "Groceries", amount: "68.40", type: "expense", category: "Food", date: isoOffsetDate(-3) },
          { title: "Bus Pass", amount: "24.00", type: "expense", category: "Transport", date: isoOffsetDate(-1) },
        ];
        samples.forEach((s) => {
          const added = Ledger.addEntry(entries, s);
          if (added.ok) entries = added.entries;
        });
        Storage.saveEntries(entries);
        renderAll();
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        entries = [];
        lastDeleted = null;
        Storage.clearEntries();
        if (undoBanner) undoBanner.hidden = true;
        renderAll();
      });
    }

    if (undoBtn) {
      undoBtn.addEventListener("click", () => {
        if (!lastDeleted) return;
        entries = Ledger.restoreDeletedEntry(entries, lastDeleted);
        lastDeleted = null;
        if (undoBanner) undoBanner.hidden = true;
        Storage.saveEntries(entries);
        renderAll();
      });
    }

    if (todayBtn && dateEl) todayBtn.addEventListener("click", () => { dateEl.value = isoOffsetDate(0); });
    if (yesterdayBtn && dateEl) yesterdayBtn.addEventListener("click", () => { dateEl.value = isoOffsetDate(-1); });
    renderAll();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initApp);
    } else {
      initApp();
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
