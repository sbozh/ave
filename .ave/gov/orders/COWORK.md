# ORDER — AVE COWORK

*Issued: 2026-03-21. This is law.*

---

## What `ave cowork.` Is

`ave cowork.` is the session bootstrap ritual.
The period makes it law — the session is recorded, facts are stored.

It answers: **what does Claude know before it touches a single line of code?**

Claude's role in AVE is FRUMENTARIUS — supply agent.
A frumentarius does not explore. It delivers what was already scouted.
`ave cowork.` is how the scouting becomes supply.

---

## The Five Phases

```
Phase 1 — Governance chain load
  .ave/gov/FRUMENTARIUS.md → ME.md → CONTRACT.md → HIERARCHY.md → SPECULATOR.md → REQUEST.md
  Files read in order. Chain is law.

Phase 2 — SPECULATOR validation
  Every .md file with entries is checked against SPECULATOR format.
  Missing Scout / Finding / Decision / Stored = FAILED result.
  Non-monotonic dates = FAILED result.
  Failed files are reported. Session does not halt — conflicts surface.

Phase 3 — SQLite ingest
  All valid entries → storeFact() → .ave/memo.db
  Status: ACTIVE (default), TRANSIENT (if Stored: transient), SUPERSEDED (if newer fact replaces)
  SQLite is the record. If it isn't in memo, it didn't happen.

Phase 4 — Mismatch detection
  Auto-detect: scan external files for tech contradictions against active facts
  Explicit inject: --old React,Next.js --new Solid.js,bun
  File scan: --file path/to/external-context.md
  All conflicts → logConflict() → memo.db (unresolved)

Phase 5 — Context assembly
  assembleContext() → minimal JSON: { facts[], conflicts[], token_estimate }
  This is what Claude gets injected per AI call.
  Not the raw files. Not the full codebase. The assembled facts.
```

---

## Token Efficiency Is Law

The context injected per AI call is the output of `assembleContext()`.
Shape:
```json
{
  "facts": [
    { "id": "S-abc", "topic": "Stack Decision", "decision": "Bun + SolidJS. No React.", "date": "2026-03-12" }
  ],
  "conflicts": [
    { "fact_id": "S-abc", "expected": "Solid.js", "found": "React", "source": "cowork-input.md" }
  ],
  "session_note": "ave cowork bootstrap",
  "token_estimate": 140
}
```

Claude reads this. Not the gov files. Not the source tree.
The frumentarius assembles supply. The agent consumes supply.

---

## Mismatch Injection Pattern

When a project context document contains stale assumptions, inject explicitly:

```bash
ave cowork --old React,Next.js --new Solid.js,bun --file path/to/context-doc.md
```

This:
1. Loads the context doc as an external scan target (auto-detection)
2. Injects explicit CLI-INJECT conflicts into memo for React → Solid.js, Next.js → bun
3. Reports STATUS: CONFLICTS
4. Claude sees the conflicts in assembleContext() output and acts accordingly

The context doc itself is not stored. The conflict record is stored.

---

## SPECULATOR Entry Format

Any `.md` file in `.ave/gov/` that contains entries MUST follow this format exactly:

```markdown
## YYYY-MM-DD — Topic In 1-8 Words
**Scout:** who investigated
**Finding:** what was found
**Decision:** what was decided
**Stored:** memo.db
```

`Stored:` is a destination, not a status. Once an entry exists, cowork stores it.
Do not write "Pending" — that is a status and belongs in SQLite only.

---

## CLI Reference

```bash
# Standard bootstrap
ave cowork

# With explicit mismatch injection
ave cowork --old React,Next.js --new Solid.js,bun

# With external file scan
ave cowork --file docs/project-context.md

# Combined
ave cowork --old React --new Solid.js --file docs/project-context.md

# Silent (JSON output, for scripts)
ave cowork --quiet

# Via Makefile
make cowork
```

Exit codes: `0` = OPERATIONAL, `1` = CONFLICTS or FORMAT_ERRORS.

---

## Status Reference

| Status | Meaning |
|---|---|
| `OPERATIONAL` | All entries valid. No conflicts. Context assembled. |
| `CONFLICTS` | Valid entries but mismatches detected. Unresolved in memo. |
| `FORMAT_ERRORS` | Entry format violations. Must fix before facts are trusted. |
| `FAILED` | Gov directory missing or fatal error. |

---

Ave, Imperator. The empire remembers only what is stored.
