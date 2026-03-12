# AVE — Master Plan
### Avatar Virtual Engine · Roman Imperial Architecture
*Mr Yo / oKtavian · Full Rebuild · 2026*

---

## What AVE Is

One sentence: **AVE is a context control layer between a human emperor and AI agents — structured, gamified, token-efficient.**

Three layers:

| Layer | What it does |
|---|---|
| **Governance** | Defines law. Who owns what context, what rules apply, what agents exist. |
| **Engine** | Runs the law. CLI dispatches commands, memo stores facts, agents execute orders. |
| **UI** | Shows the empire. `see` inspects. `oKtavian` governs. `pmdx` renders everything. |

---

## Stack Decision

**Bun + SolidJS + Alpine.js + TailwindCSS**

- Bun: runtime, package manager, SQLite, test runner — everything
- SolidJS: primary reactive UI (oKtavian, see)
- Alpine.js: lightweight UI for simple context views, zero-build surfaces
- TailwindCSS: styling throughout
- No React. No Next.js. No framework sprawl.

---

## Monorepo Structure (Rebuilt from Scratch)

```
ave/
├── .ave/
│   ├── gov/                    ← ALL governance files live here
│   │   ├── FRUMENTARIUS.md     ← root supply agent directive
│   │   ├── ME.md               ← imperial will
│   │   ├── CONTRACT.md         ← behavioral specification
│   │   ├── REQUEST.md          ← ABS v1.0 behavioral spec
│   │   ├── SPECULATOR.md       ← reconnaissance log
│   │   ├── HIERARCHY.md        ← role definitions
│   │   └── orders/             ← open orders
│   │       ├── README.md
│   │       ├── YES.md          ← agreed law
│   │       └── [ORDER-NAME].md
│   └── memo.db                 ← SQLite fact store (gitignored)
│
├── apps/
│   ├── see/                    ← `ave see` — Curia inspector
│   └── oKtavian/               ← `ave oKtavian` — emperor UI
│
├── packages/
│   ├── ave/                    ← core CLI
│   ├── memo/                   ← SQLite context memory
│   ├── pmdx/                   ← context format renderer (SolidJS)
│   └── avatar/                 ← avatar base class + interface
│
├── avatars/
│   ├── marc/                   ← avatar: marcus
│   ├── oKtavian/               ← avatar: oKtavian
│   ├── quint/                  ← avatar: quintus
│   └── praefecti/              ← avatar: praefecti
│
├── CLAUDE.md                   ← agent entry point (points to .ave/gov/)
├── Makefile
├── package.json
├── bun.lock
└── turbo.json
```

**Key principle: project root stays clean. All law lives in `.ave/gov/`.**

---

## The Five Packages

### `packages/ave` — CLI

The spine. Every `ave [command]` routes through here.

Commands:

| Command | What it does |
|---|---|
| `ave see` | Launch Curia inspector app |
| `ave oKtavian` | Launch emperor UI (singleton + thread) |
| `ave memo [statement]` | Store fact to SQLite |
| `ave memo query [term]` | Query facts |
| `ave commit` | Guided commit workflow |
| `ave imperium [scope]` | Grant imperium for scope |
| `ave [avatar] [order]` | Dispatch to named avatar |
| `ave claude [task]` | Full chain load → execute |

---

### `packages/memo` — Context Memory

SQLite-backed. Append-only. Bun-native.

Schema:
- `facts` — statement, agent, issuer, title, source_path, source_line, created_at
- `context_points` — key/value metadata per fact (agent, scope, keyword, type)

The institutional memory of the empire. What was agreed, produced, queried, routed.

---

### `packages/pmdx` — Context Format Renderer

**This is the most important package to get right.**

pmdx is a format, not just a parser. A pmdx string is any text — prompt, response, history, order — that can be rendered with UI customization and can be generated on the fly based on context content.

Core concept:
```
string (any context text)
  → pmdx parser
  → AST
  → SolidJS component (with pluggable renderers)
  → rendered UI block
```

Pluggable renderers mean: the same string renders differently in `see` (graph node) vs `oKtavian` (conversation bubble) vs a token counter (raw text).

Built in SolidJS. No React dependency.

Extended syntax beyond markdown:
- `:::directive` blocks for structured context
- `#tag` for skill/role tagging
- `{*}` spark marker
- `---` as context separator (per LEX-SYNTAXIS)
- `ave [agent] STATEMENT.` as quoted-back context reference

---

### `packages/avatar` — Avatar Base

Interface + base class every avatar implements:

```typescript
interface Avatar {
  name: string
  register(program: Command): void    // register CLI subcommand
  context(): string                   // return avatar's context string
  orders(): Order[]                   // return open orders
}
```

Avatars are discovered dynamically from `avatars/` directory at CLI startup.

---

### `packages/typescript-config`

Shared TS configs. Stays minimal.

---

## The Two Apps

### `apps/see` — Curia

Launched by: `ave see`

**What it is:** The senate. A living graph of the empire's governance — who said what, why, and how rules connect. Obsidian-style visualization of the `.ave/gov/` hierarchy.

Views:
- **Graph** — nodes are files, edges are references. Click a node = read the law.
- **Chain** — linear hierarchy chain (FRUMENTARIUS → ME → CONTRACT → YES)
- **Orders** — open orders board, status, scope
- **Memo** — searchable fact log with filter by agent/scope/keyword
- **Avatars** — discovered avatars, their context, their open orders

Tech: SolidJS + TailwindCSS. Launched as a local Bun server. Lightweight — this is an inspector, not an app.

---

### `apps/oKtavian` — Emperor UI

Launched by: `ave oKtavian`

**What it is:** The throne room. Gamified. Baldur's Gate aesthetic — dark, dramatic, purposeful. When Claude Code needs a decision, it calls `ave oKtavian`. The app opens. You choose.

Core mechanics:
- **Singleton process** — one app, always running. New calls add threads, don't restart.
- **Thread = context session** — each `ave oKtavian` call opens a new thread with its own context scope.
- **4-option picker** — the primary interaction. Each option is a pre-loaded `ave` command with context already assembled. You pick, it executes.
- **Thread history** — all threads persist via memo. Reviewable. Queryable.

Opening screen: `Ave, [User Name].` — then the 4 options.

Example flow:
```
Claude Code: "Ready to commit. Consulting oKtavian."
→ ave oKtavian "commit: feat/context-schema"
→ app opens new thread, shows:
   [1] Commit as-is
   [2] Edit commit message
   [3] Review diff first
   [4] Abort
→ User picks [1]
→ app signals back: ave commit confirmed
→ Claude Code proceeds
```

Tech: SolidJS + TailwindCSS. Bun server. pmdx renders context in threads.

---

## Governance Relocation

All current root-level `.md` files move to `.ave/gov/`:

| Current location | New location |
|---|---|
| `FRUMENTARIUS.md` | `.ave/gov/FRUMENTARIUS.md` |
| `ME.md` | `.ave/gov/ME.md` |
| `CONTRACT.md` | `.ave/gov/CONTRACT.md` |
| `REQUEST.md` | `.ave/gov/REQUEST.md` |
| `SPECULATOR.md` | `.ave/gov/SPECULATOR.md` |
| `HIERARCHY.md` | `.ave/gov/HIERARCHY.md` |
| `PRAEFECTUS.md` | `.ave/gov/PRAEFECTUS.md` |
| `orders/` | `.ave/gov/orders/` |

`CLAUDE.md` stays at root — it's the agent entry point. It declares: *"Governance lives in `.ave/gov/`. Read nothing until `ave` is called."*

Each avatar keeps its own `ME.md` inside `avatars/[name]/`. Avatar-scoped law stays with the avatar.

---

## Build Phases

### Phase 0 — New Repo + Structure (1 session)
- Init fresh repo: `ave` (not `ave-frontend`)
- Create full directory structure
- Write `CLAUDE.md` pointing to `.ave/gov/`
- Migrate governance files to `.ave/gov/`
- Write `package.json`, `turbo.json`, `Makefile`
- Commit: `structure: init`

### Phase 1 — `packages/memo` (1 session)
- Bun-native SQLite
- `storeFact`, `queryFacts`, `allFacts`, `addContextPoint`
- `storeLaw`, `queryByScope`, `queryByKeyword`
- CLI: `ave memo`, `ave memo query`, `ave memo scope`, `ave memo keyword`
- Tests via Bun test runner
- Commit: `feat(memo): init`

### Phase 2 — `packages/pmdx` (2 sessions)
- Session A: Parser — tokenizer, AST, directive blocks, inline syntax, `---` separator
- Session B: Renderer — SolidJS components, pluggable renderer interface, `compile(string) → SolidJS component`
- Tests for both
- Commit: `feat(pmdx): init`

### Phase 3 — `packages/avatar` + avatars (1 session)
- Avatar interface + base class
- Port `marc`, `oKtavian`, `quint`, `praefecti` to new structure
- Dynamic scanner
- Commit: `feat(avatar): init`

### Phase 4 — `packages/ave` CLI (1 session)
- Commander setup
- All commands wired
- Avatar dynamic registration
- `ave see` and `ave oKtavian` launch their respective apps
- Commit: `feat(ave): init`

### Phase 5 — `apps/see` Curia (2 sessions)
- Session A: Chain view + file preview + memo tab (port from draft, clean)
- Session B: Graph view — nodes, edges, click-to-read
- Commit: `feat(see): init`

### Phase 6 — `apps/oKtavian` Emperor UI (3 sessions)
- Session A: Skeleton — singleton process, thread management, opening screen
- Session B: 4-option picker + thread context display via pmdx
- Session C: Polish — Baldur's Gate aesthetic, transitions, keyboard shortcuts
- Commit: `feat(oktavian): init`

---

## Token Efficiency Rules (from ME.md)

These govern every session with every agent:

1. No file reads until `ave` is called
2. `---` = hard context boundary. Nothing bleeds across it.
3. `ave [agent] STATEMENT.` = the `.` stores meaning. Transient statements have no period.
4. Imperium = act without per-step approval within declared scope
5. Memo is the record. If it isn't in memo, it didn't happen.

---

## What the Draft Gave Us

The ideas are preserved. The code is discarded. Specifically carried forward:

- The Roman naming system — it works. Keep it.
- The `ave` syntax — `ave [agent] [order]` — correct and clean.
- The memo schema — well-designed. Rebuild it cleanly in new repo.
- The hierarchy chain concept — FRUMENTARIUS → ME → CONTRACT → YES — keep.
- The pmdx concept — rewrite in SolidJS, extend for AVE context use.
- The 4-option oKtavian picker — the best UI idea in the whole draft.

---

*Plan established: 2026-03-12*
*Issued by: oKtavian — in consultation with Agrippa*
