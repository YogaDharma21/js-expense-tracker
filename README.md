# js-expense-tracker

Vanilla JavaScript and localStorage personal budget tracker with zero build step.

## Precision and Currencies
- Stores all amounts internally as integer cents (`toCents` / `fromCents`) to avoid floating-point drift.
- Formats USD, EUR, and IDR amounts deterministically with tabular numeric alignment.

## Persistence
- Saves ledger entries under `localStorage` key `budget_ledger_v1` and user preferences under `budget_prefs_v1`.
- Falls back cleanly to in-memory storage during Node tests or restricted browser sessions.
