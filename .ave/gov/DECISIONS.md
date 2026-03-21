# DECISIONS — Canonical Fact Ledger

All architectural, technical, and strategic decisions.
Entries follow SPECULATOR format. ACTIVE entries are law.

## Entries

## 2026-03-01 — Frontend Stack React
**Scout:** oKtavian
**Finding:** React + Tailwind proposed for PWA shell.
**Decision:** Adopted initially.
**Stored:** Superseded by 2026-03-12 Stack Decision.

## 2026-03-12 — Stack Decision
**Scout:** oKtavian + Agrippa
**Finding:** Bun + SolidJS + Alpine.js + TailwindCSS. No React. No Next.js.
**Decision:** Adopted as empire stack. Supersedes React.
**Stored:** memo.db

## 2026-03-12 — Repo Structure
**Scout:** oKtavian + Agrippa
**Finding:** Monorepo with packages/, apps/, avatars/, .ave/gov/ structure.
**Decision:** Fresh repo. No migration from draft.
**Stored:** memo.db

## 2026-03-12 — Runtime Environment Bun
**Scout:** oKtavian + Agrippa
**Finding:** Bun as primary runtime. Built-in SQLite for local persistence.
**Decision:** Adopted. Node.js compat acceptable, Bun-native preferred.
**Stored:** memo.db

## 2026-03-12 — AI Engine Claude API
**Scout:** oKtavian
**Finding:** Claude API (claude-sonnet-4-20250514) for all AI generation.
**Decision:** Adopted. All calls follow FRUMENTARIUS context assembly.
**Stored:** memo.db

## 2026-03-12 — Blockchain NEAR Protocol
**Scout:** oKtavian
**Finding:** NEAR Protocol for per-user encrypted storage, on-chain timers, artifact registry.
**Decision:** Adopted. Minimal on-chain schemas to reduce gas.
**Stored:** memo.db

## 2026-03-21 — Memo Implementation
**Scout:** Agrippa
**Finding:** @ave/memo implemented with bun:sqlite. Schema: facts, conflicts, sessions tables.
**Decision:** Adopted. storeFact, queryFacts, assembleContext operational.
**Stored:** memo.db in .ave/
