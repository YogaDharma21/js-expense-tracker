# js-expense-tracker

Vanilla JavaScript and localStorage personal budget tracker with zero build step.

## Precision and Currencies
- Stores all amounts internally as integer cents (`toCents` / `fromCents`) to avoid floating-point drift.
- Formats USD, EUR, and IDR amounts deterministically with tabular numeric alignment.
