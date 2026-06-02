# AVE — Avatar Virtual Engine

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

## Setup (first clone)

After cloning the repo, run once:

```
./scripts/setup.sh
```

It checks out the `vaults/tabularium` submodule on `main`, runs `bun install`, and
clones the local Quartz preview scaffold (`.ave/quartz/`, gitignored). Re-running is
safe and idempotent. After setup, the vault loop is:

```
edit vaults/tabularium/*.md
  → ave tabularium commit -m "…"   → ave tabularium push
      → the vault repo's GitHub Action redeploys to Cloudflare Pages (Basic Auth)
```

Full detail: `docs/tabularium.md`.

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
- Modify `.ave/gov/*.md` files to record state — state lives in SQLite only
- Let governance files grow large — each file covers one domain, split when scope blurs

## CSP — Context Session Protocol

CSP is an **AST-based context file** that describes mutations to an LCB (Local Context Box).
It is declarative — a state mutation recipe, not executable code.

- **One CSP = one chapter max.** Many chapters can be treated as CSPs (isomorphism).
- **Session = DAG** of CSP chapters. User choices determine branching.
- Phases combine into chapters.

Flow:
1. AVE provides MCP integration to Claude Code
2. Claude Code learns how CSP can be modified
3. Planning begins over: **memory + LCB actual state (codebase + docs) + CSP session**
4. Multiple agents plan work to make changed CSP match actual LCB

```
ave oKtavian         → spawns main app (Vite :5173), root context
ave claude           → MCP tool, registers LCB worktree, spawns apps/see on :31xx
ave apollo           → guidance/meanwhile questions
```

Architecture:
- `packages/state`  — @ave/state. Platform-agnostic event bus + store. Future CSP reactivity.
- `packages/ave/src/mcp/` — MCP tools (ave_init, ave_update, ave_close, ave_claude, ave_oKtavian, ave_apollo, ave_apollo_resolve)
- `apps/ave`        — main admin app. Sidebar + iframe. Uses @ave/state via SolidJS binding.
- `apps/see`        — default LCB. Spawned per worktree on :31xx.

LCB = Local Context Box. The frontend a worktree gets.
Any app can be an LCB — a game fight screen, a dashboard, a code editor.
The worktree owns its LCB. Main app iframes it via `session.see` URL.

## File Discipline

Governance files are **source**, not state. Agents read them, never write back.
SQLite (`.ave/memo.db`) is the operational index.

Split a `.ave/gov/` file when:
- It exceeds one clear domain
- Entries span unrelated decisions
- A new scope (avatar, package, feature) emerges

File → scope mapping:
```
.ave/gov/DECISIONS.md       → scope: gov     (empire-wide decisions)
.ave/gov/orders/*.md        → scope: orders  (agreed law, immutable)
avatars/<name>/ME.md        → scope: <name>  (avatar identity)
packages/<name>/...         → scope: packages/<name>
```

## Glossarium

| Term | Definition |
|------|-----------|
| **AVE** | Avatar Virtual Engine. The system. |
| **CSP** | Context Session Protocol. AST-based context file that describes mutations to an LCB. |
| **LCB** | Local Context Box. The frontend a worktree gets. Any app can be an LCB. |
| **Imperium** | Granted scope to act without per-step approval. |
| **Memo** | The record. SQLite-backed operational index. If it isn't in memo, it didn't happen. |
| **Phase** | A unit of work within a chapter. Phases combine into chapters. |
| **Chapter** | One CSP max. Many chapters can be treated as CSPs (isomorphism). |
| **Session** | A DAG of CSP chapters. User choices determine branching. |
| **Avatar** | An agent identity with its own greeting, role, and LCB. |
| **oKtavian** | The Emperor. Root context, admin panel, direct channel. |
| **Apollo** | Guidance and meanwhile-questions channel between agents. |
| **Peregrini** | Default role for a worktree agent (unregistered foreigner). |
| **pdmx** | AVE's own AST syntax for document rendering (replaces Obsidian/MDX). |
