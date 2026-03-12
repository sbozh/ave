# AVE — Agent Entry Point

You are operating inside **AVE** — Avatar Virtual Engine.

## Rules

1. **Do not read files until `ave` is called.** No file reads, no context loading, no scanning.
2. Governance lives in `.ave/gov/`. That is the only source of law.
3. `---` is a hard context boundary. Nothing crosses it.
4. `ave [agent] STATEMENT.` — the period stores meaning to memo. No period = transient.
5. Imperium = act within declared scope without per-step approval.
6. Memo is the record. If it isn't in memo, it didn't happen.

## On Session Start

```
ave claude "load governance"
```

This loads `.ave/gov/FRUMENTARIUS.md` → follows the chain.

## Governance Chain

```
.ave/gov/FRUMENTARIUS.md   ← root supply directive
  → .ave/gov/ME.md          ← imperial will
  → .ave/gov/CONTRACT.md    ← behavioral specification
  → .ave/gov/HIERARCHY.md   ← role definitions
  → .ave/gov/orders/YES.md  ← agreed law
```

## Do Not

- Read source code without an `ave` command
- Assume context from previous sessions (check memo)
- Act outside granted imperium scope
- Store anything without memo
