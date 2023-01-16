# js-expense-tracker

Vanilla JavaScript and localStorage personal budget tracker with zero build step.

## Precision and Currencies
- Stores all amounts internally as integer cents (`toCents` / `fromCents`) to avoid floating-point drift.
- Formats USD, EUR, and IDR amounts deterministically with tabular numeric alignment.

## Persistence
- Saves ledger entries under `localStorage` key `budget_ledger_v1` and user preferences under `budget_prefs_v1`.
- Falls back cleanly to in-memory storage during Node tests or restricted browser sessions.

## Filtering, Rollups, and JSON Export
- Filter by category, month (`YYYY-MM`), transaction type, or search query.
- Computes chronological monthly income/expense/net summaries and category share percentages.
- Exports and imports validated JSON snapshots with merge or replace modes.

## Keyboard and Accessibility
- All form inputs expose explicit labels and inline validation feedback.
- Single-step Undo bar restores the most recently deleted ledger entry.

## Structure and Testing
- `format.js`: currency formatting, cent math, and calendar date checks.
- `storage.js`: safe JSON persistence and memory storage mock.
- `ledger.js`: CRUD, filters, monthly rollups, budget cap status, and JSON export/import.
- `app.js`: DOM wiring and file export/import triggers.

```bash
node --test tests/ledger.test.js
```

## CSV Export and Date Ranges
- Exports RFC-4180 escaped CSV (`exportLedgerCsv`) alongside structured JSON backups.
- Supports `dateFrom` and `dateTo` bounds in `filterEntries`.
