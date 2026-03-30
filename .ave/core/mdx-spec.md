---
name: mdx-spec
description: AVE MDX format specification — block types, parse rules, resolution pipeline
type: reference
version: "0.1"
---

# AVE MDX Format Specification v0.1

This document defines all block types used by the AVE context engine.
Parsed before any scene file to establish grammar.

## Block Types

### :::memo — context contract
Declares context slots. Filled by CLI auto-call, not by author.
Sub-blocks (:::items, :::history) are typed by label, one level deep.

```
:::memo
- What items does {name} have equipped?

:::items
- iron_sword | equipped | slot: right_hand
:::

:::history
- [t=0] lobby entered | name=Peregrini
:::
:::
```

Records are pipe-delimited: `id | field | key: value`

### :::free — live exchange block
Two states: open (user written) and closed (agent responded).

```
:::free
User question here.
---
AGENT-SUGGESTIONS:
- Actionable suggestion 1.
- Actionable suggestion 2.
:::
```

Rules:
- `---` is the boundary between user-owned and agent-owned content
- Without `---` = unresolved (queued for agent call)
- `AGENT-SUGGESTIONS:` header required exactly as written

### :::phase — context management (engine-generated)
```
:::phase id="2" from="lobby" act="citizenship_request"
keep:
  - memo.items
drop:
  - dialogue.scripted
pack:
  - free[1] → summary: "User asked about citizenship."
expand:
  - senate_context | load: scenes/senate.mdx
:::
```

### :::act — progression unit (engine-generated)
```
:::act id="1" phase="2" trigger="free[0]"
name: citizenship_request
from_tier: peregrini
to_tier: peregrini
requires:
  - provincial_pass equipped
  - forum_service: 0/1 completed
grants_on_complete:
  - tier: civis
  - item: toga_civis
:::
```

### :::dialogue — scripted exchange
```
:::dialogue
- speaker: "Text here"
:::

:::dialogue trigger
- speaker: "Fires on first user input"
:::
```

### :::cards — navigation block
```
:::cards
- ave claude | Load governance. Begin session.
- {free} | speak freely...
:::
```

`{free}` opens a :::free block, not a route.

## File Structure

```
[frontmatter]      ← name (required), description, tier
[scene body]       ← headings, dialogue, cards
[context section]  ← memo block (always last)
```

`---` between content = stage/act boundary.

## Resolution Pipeline

1. Parse frontmatter
2. Register dialogue + cards (no resolution needed)
3. Extract :::memo slot declarations
4. CLI resolves slots → inject sub-blocks
5. Find open :::free blocks → queue agent calls
6. Agent responds → close :::free with AGENT-SUGGESTIONS
7. Phase engine reads closed :::free + :::memo → generate :::phase + :::act
8. Apply phase directives → assemble next scene context

## Tier Hierarchy (ascending)

peregrini → civis → eques → senator → consul → imperator

## Invariant Rules for Agents

1. :::memo, :::dialogue, :::cards, :::phase, :::act are READ-ONLY
2. Agent writes only inside :::free, below ---
3. Unresolved memo slots = null, not hallucinated data
4. If user.tier < scene.tier → return access denied
5. Acts are informational — agent does not grant tier or items
