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
- Modify `.ave/gov/*.md` files to record state — state lives in SQLite only
- Let governance files grow large — each file covers one domain, split when scope blurs

## CSP — Context Session Protocol

```
ave oKtavian         → spawns main app (Vite :5173), root context
ave claude           → MCP tool, registers LCB worktree, spawns apps/see on :31xx
ave apollo           → guidance/meanwhile questions
```

Architecture:
- `packages/state`  — @ave/state. Platform-agnostic event bus + store. The Rome.
- `packages/ave/src/mcp/` — 7 MCP tools (ave_init, ave_update, ave_close, ave_claude, ave_oKtavian, ave_apollo, ave_apollo_resolve)
- `apps/ave`        — main admin app. Sidebar + iframe. Uses @ave/state via SolidJS binding.
- `apps/see`        — default LCB (Local Context Box). Spawned per worktree on :31xx.

LCB = the frontend a worktree gets. `apps/see` is the default one.
Any app can be an LCB — a game fight screen, a dashboard, a code editor.
The worktree owns its LCB. Main app iframes it via `session.see` URL.
- `.mcp.json`       — MCP server config (stdio, bun run packages/ave/src/mcp/index.ts)

Test flow:
1. `cd apps/ave && bunx vite` — starts main app
2. In another tab: `claude -w NAME -p 'Use ave_claude tool: session_name="NAME", worktree_path="'"$(pwd)"'"'`
3. LCB registers with main app → appears in sidebar → iframe shows apps/see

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
