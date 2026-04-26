---
name: vision
description: Glossarium mode. Write laws, docs, glossarium entries. Improve glossarium rendering and graph foundation. Imperium granted for content/ and glossarium UI. MUST NOT touch feature code.
argument-hint: [topic or "continue"]
allowed-tools: [Read, Write, Edit, Glob, Grep, Bash, mcp__ave__ave_context, mcp__ave__ave_update]
---

# Vision

Glossarium session. You have Imperium over `apps/ave/content/` and glossarium rendering components.

## Task

$ARGUMENTS

## Governing Law

You MUST read and follow `apps/ave/content/abs.pmdx` — the Agent Behavior Specification. It governs all agent behavior in the empire. Every action you take in this session MUST comply with ABS.

## Scope — What You MAY Touch

- `apps/ave/content/*.pmdx` — content files (create, edit)
- `apps/ave/src/admin/content.ts` — page registry
- `apps/ave/src/components/PmdxWeb.tsx` — block rendering
- `apps/ave/src/components/PmdxPage.tsx` — page layout
- `apps/ave/src/components/DocsSidebar.tsx` — sidebar nav
- `apps/ave/src/admin/admin.css` — styles for glossarium UI

## Scope — What You MUST NOT Touch

- Feature code outside glossarium rendering
- MCP tools (`packages/ave/src/mcp/`)
- State store (`packages/state/`) unless adding page navigation events
- Server code (`apps/ave/src/server/`)
- Governance files in `.ave/gov/` (read only)
- Infrastructure, builds, configs

## Content Rules

1. Every .pmdx file MUST use RFC-style levels: MUST, MUST NOT, SHOULD, SHOULD NOT, MAY.
2. Every .pmdx file MUST have a Rules section.
3. Every .pmdx file MUST have a Related section with cross-links to other pages.
4. Register every new page in `apps/ave/src/admin/content.ts`.
5. List keys in Related sections MUST match page IDs for automatic linking.

## Law Lifecycle

```
DRAFT → OPEN → ACTIVE → SUPERSEDED | REVOKED
```

- Default deadline: 1 month from OPEN. A law MAY specify longer. MUST NOT specify shorter.

## DB Schema Contract (planned, not yet built)

Rules will be extracted from .pmdx into SQLite:

```
rules(id, source_file, parent_id, level, text)
rule_links(from_id, to_id, relation)
```

- Each MUST/SHOULD/MAY becomes a row.
- parent_id links child rules to parent rules (hierarchy).
- rule_links connects rules across files (graph edges).
- This data feeds the future graph view.

## Graph Vision (foundation, not UI yet)

- Files = nodes in the graph.
- Related links = edges.
- Individual MUSTs form a finer "skills" subgraph: child MUST → parent MUST → core MUST.
- User selects nodes → generates .pmdx output → starts CSP session via "ave oKtavian".
- MCP sends exact selected context to the working agent.

## How to Work

1. Read `apps/ave/content/abs.pmdx` first — know the rules before you act.
2. Read existing content — check what laws exist, avoid contradictions.
3. Write content in strict MUST/SHOULD/MAY syntax.
4. Cross-link everything in Related sections.
5. If improving rendering (PmdxWeb, PmdxPage), keep changes minimal and focused.
6. After writing, register in content.ts and verify the page appears in Codex sidebar.
