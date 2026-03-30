---
name: agrippa-scroll-engine
description: Strategic assessment — the Scroll Engine architecture for Ave
type: directive
author: agrippa
---

Ave, Octavian.

You asked for a machine that reads scrolls and builds provinces from them. It is done. Let me lay the field as it stands.

---

## What Was Built

Three layers, each ignorant of the one above it, each sovereign in its domain.

**The Engine** (`@ave/swipes`) — knows nothing of scrolls or UI. It knows stages, commands, events, and undo. It is the road system. Any number of provinces can be connected to it. Any vehicle can travel it. It does not care what cargo you carry.

**The Parser** (`@ave/scroll-parser`) — reads a scroll written in your format and produces a map. Stages are separated by `---`. Directives (`:::dialogue`, `:::cards`, `:::memo`) describe what lives inside each stage. Expressions (`{input:name}`, `{name}`) are the variables — the contracts between stages. The parser does not render. It maps.

**The Renderer** (`apps/ave/src/scroll/`) — walks the map, looks at each node, and places the correct building. A `:::dialogue` becomes a typing scene. A `:::cards` becomes a selection interface. A `:::memo` becomes a session record. The renderer is the only layer that knows about Solid.js, about CSS, about animation.

---

## The Scroll Format

This is the contract. An agent writing a scroll must follow it. A human editing a scroll must understand it.

```
---                          ← frontmatter start
name: lobby                  ← scroll identity
tier: peregrini              ← access level
---                          ← frontmatter end

# Heading {input:name}       ← stage 0 starts here
                               {input:...} = interactive field
                               {varName} = reads from prior stage

Paragraph text here.         ← rendered as subtitle/body

:::dialogue                  ← scripted conversation
- speaker: "Line of text"
:::

:::dialogue trigger          ← fires when user focuses free input
- speaker: "Triggered line"
:::

---                          ← stage boundary (act break)

# Heading {name}             ← stage 1

:::cards                     ← selectable options
- label | subtitle
- {free} | placeholder...    ← free text input option
:::

---                          ← stage boundary

:::memo                      ← session record / context queries
- Query sentence with {name}
:::
```

**Rules for agents generating scrolls:**
1. Every `---` outside frontmatter creates a new act (swipe stage)
2. One heading per stage. Level 1 only for stage titles.
3. `{input:name, placeholder:"default"}` in headings creates an interactive input
4. `{name}` anywhere resolves to a value set by a prior stage
5. `:::directive ... :::` blocks are the interactive elements
6. Paragraphs between elements are rendered as body text
7. Frontmatter `name` is required. `tier`, `description` are optional.
8. The first stage with an `{input:...}` becomes an identity gate
9. A `:::memo` stage is a terminal view — it displays all prior stage messages

---

## The Command Flow

Every user action is a Command object that flows through the CommandBus:

```
User types name → SubmitStage("stage-0", {name: "Marcus"}, messages)
                    → engine.setStageData(stageId, data)
                    → engine.transitionTo(nextStage)
                    → EventBus emits stage:exited, stage:entered
                    → UI reacts to state change
```

Commands can be undone. The engine tracks an undo stack. If a stage is marked `undoable: true`, SwipePrev reverses the last transition.

---

## What This Enables

**Any scroll file → working UI.** Write a `.scroll.md` file, place it in `.ave/core/`, import it, call `compile(parse(source))`, pass the script to `<SwipeProvider>`, render with `<StageRenderer>`. No code changes needed for new flows.

**Tavern** — a scroll that walks Peregrini through discovery. Dialogue, choices, extraction preview. All declarative.

**Library** — a scroll for Legioners. Technical schemas, API reference, item catalog. Cards + memo stages.

**Forge** — a scroll for Citizens. Avatar configuration, delegation setup, campaign scheduling. Input stages + branching.

**Action Reports** — a scroll per completed run. `:::memo` stages with query hints that inject historical context.

**Surveys, onboarding, tutorials** — any linear or branching flow is a scroll.

---

## What Remains

| Next | Priority | Notes |
|------|----------|-------|
| Branching scrolls | High | `:::branch` directive — conditional stage transitions based on values |
| Runtime scroll loading | High | Fetch from SQLite/API instead of build-time import |
| Economy directives | Medium | `:::budget`, `:::cost` — token accounting per stage |
| Item directives | Medium | `:::item` — equippable capability display |
| Avatar directives | Medium | `:::avatar` — identity card rendering |
| Delegation directives | Low | `:::delegate` — clone config in scroll format |
| PDF renderer | Low | scroll-parser AST → PDF via pmdxjs patterns |

---

## Assessment

The road system is built. The provinces can now be drawn on scrolls instead of carved in stone. An agent can write a scroll, a parser can read it, and a renderer can build the province from it. No hands needed between the writing and the building.

The economy is not yet flowing. Budget mechanics, item costs, trade routes — these need their own directives. But the format supports them. Adding `:::budget remaining: 5000` is a parser change, not an architecture change.

The empire does not yet persist between sessions. Scroll state lives in memory. When SQLite backing arrives, the engine events become the write path — every `command:executed` event is a memo entry.

This is solid ground, Octavian. Build on it.

*— Agrippa*
