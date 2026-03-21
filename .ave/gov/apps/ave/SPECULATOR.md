# SPECULATOR — apps/ave

Decisions for the AVE greeting app and all future app/ave screens.

## Format

Each entry:
```
## YYYY-MM-DD — Topic In 1-8 Words
**Scout:** who investigated
**Finding:** what was found
**Decision:** what was decided
**Stored:** memo.db
```

## Entries

## 2026-03-21 — Mobile-First Layout
**Scout:** oKtavian
**Finding:** Greeting screen layout reviewed on mobile viewport. Feels natural and clean. Desktop inherits mobile styles upward.
**Decision:** All layouts in apps/ave are mobile-first. Tailwind breakpoints scale up from base (mobile). No desktop-first overrides.
**Stored:** memo.db
