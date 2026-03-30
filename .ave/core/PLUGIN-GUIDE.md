---
name: plugin-guide
description: How to add a custom :::directive parser plugin and UI renderer to AVE
type: reference
version: "0.1"
---

# AVE Plugin Guide — Adding Custom Block Types

This guide explains how to extend the AVE scroll system with new `:::directive` block types.
A plugin has two parts: a **parser plugin** (AST) and a **UI renderer** (Solid.js component).

---

## Architecture Overview

```
.scroll.md file
    ↓
Tokenizer (packages/scroll-parser/src/tokenizer.ts)
    ↓ Token[]
Parser (packages/scroll-parser/src/parser.ts)
    ↓ registers plugins → routes :::directive to plugin.parse()
    ↓ ScrollDocument AST
Compiler (packages/scroll-parser/src/compiler.ts)
    ↓ SwipeScript (for engine)
StageRenderer (apps/ave/src/scroll/StageRenderer.tsx)
    ↓ walks AST nodes → routes to UI component per node.type
Solid.js Component
    ↓ renders to DOM
```

**Key principle:** Unknown `:::directive` blocks do NOT crash the parser. They become `CustomNode` with `type: "custom"` and the raw body lines stored in `props.rawLines`. The UI can detect these and prompt the user: "This block type has no renderer. Want to build one?"

---

## Part 1: Parser Plugin

### Step 1 — Define your AST node type

File: `packages/scroll-parser/src/types.ts`

Add your interface to the types file. It must be a valid `ContentNode`.

```typescript
// Example: :::entry block (CV/job entry)
export interface EntryNode {
  type: "entry";
  company: string;
  companyUrl?: string;
  role: string;
  dates: string;
  location?: string;
  children: string[];   // bullet points
  position?: Position;
}
```

Then add it to the `ContentNode` union:

```typescript
export type ContentNode =
  | HeadingNode
  | ParagraphNode
  | DialogueNode
  | CardsNode
  | MemoNode
  | FreeNode
  | ActNode
  | PhaseNode
  | ListNode
  | EntryNode       // ← add here
  | CustomNode;
```

### Step 2 — Write the parser function

Your parser receives three arguments from the directive router:

```typescript
parse(
  modifier: string | undefined,   // text after ":::entry" on the same line
  body: Token[],                  // all tokens between :::entry and :::
  startLine: number,              // line number of :::entry
) => ContentNode | null
```

**What `modifier` contains:**

For `:::entry Rock.estate | Vue.js Developer | Nov 2024 - Oct 2025`:
- `modifier` = `"Rock.estate | Vue.js Developer | Nov 2024 - Oct 2025"`

For `:::fight-scene TEAM:YOU 100/120 | ENEMY:RAT 5/5`:
- `modifier` = `"TEAM:YOU 100/120 | ENEMY:RAT 5/5"`

**What `body` contains:**

Array of Token objects for every line inside the block (between `:::entry` and `:::`).
Each token has:
- `type`: usually `"directive_line"`, `"blank"`, or `"list_item"`
- `value`: the raw line string
- `line`: line number in source

**Example parser for :::entry:**

```typescript
function parseEntry(
  modifier: string | undefined,
  body: Token[],
  startLine: number,
): EntryNode {
  // modifier = "Rock.estate | Vue.js Developer | Nov 2024 - Oct 2025 | Remote"
  const parts = (modifier ?? "").split("|").map(s => s.trim());

  const children: string[] = [];
  for (const t of body) {
    if (t.type === "blank") continue;
    const raw = t.value.replace(/^-\s+/, "").trim();
    if (raw) children.push(raw);
  }

  return {
    type: "entry",
    company: parts[0] ?? "",
    role: parts[1] ?? "",
    dates: parts[2] ?? "",
    location: parts[3],
    children,
    position: { start: { line: startLine, column: 1 }, end: { line: startLine, column: 1 } },
  };
}
```

### Step 3 — Register the plugin

**Option A: Built-in (add to parser.ts switch)**

File: `packages/scroll-parser/src/parser.ts`

In the `parseDirective` function, add your case:

```typescript
function parseDirective(directive, modifier, body, startLine, plugins) {
  switch (directive) {
    case "dialogue": return parseDialogue(modifier, body, startLine);
    case "cards":    return parseCards(body, startLine);
    case "memo":     return parseMemo(body, startLine);
    case "free":     return parseFree(body, startLine);
    case "act":      return parseAct(modifier, body, startLine);
    case "phase":    return parsePhase(modifier, body, startLine);
    case "entry":    return parseEntry(modifier, body, startLine);  // ← add
  }
  // ... falls through to plugin registry, then CustomNode
}
```

**Option B: External plugin (no parser.ts modification)**

From anywhere (app code, a plugin package, a config file):

```typescript
import { registerBlockParser } from "@ave/scroll-parser";

registerBlockParser({
  name: "entry",
  parse(modifier, body, startLine) {
    // ... same logic as above
    return { type: "custom", directive: "entry", props: { ... }, position: ... };
  },
});
```

**Option C: Per-instance plugin (chainable, no global mutation)**

```typescript
import { createParser } from "@ave/scroll-parser";

const parser = createParser()
  .extend({
    name: "entry",
    parse(modifier, body, startLine) { /* ... */ },
  })
  .extend({
    name: "fight-scene",
    parse(modifier, body, startLine) { /* ... */ },
  });

const doc = parser.parse(scrollSource);
```

### Step 4 — Nested sub-blocks (optional)

If your block contains `:::sub-block` inside it (like `:::memo` contains `:::items`), set `nested: true`:

```typescript
registerBlockParser({
  name: "inventory",
  nested: true,     // ← tells tokenizer not to close on inner :::
  parse(modifier, body, startLine) {
    // body will contain the inner :::sub ::: tokens as directive_line
    // Parse them manually (see parseMemo in parser.ts for reference)
  },
});
```

### Step 5 — Export types

Add your new type to `packages/scroll-parser/src/index.ts`:

```typescript
export type { EntryNode } from "./types";
```

---

## Part 2: UI Renderer

### Step 1 — Create the component

File: `apps/ave/src/scroll/renderers/EntryRenderer.tsx` (or inline in StageRenderer)

```typescript
import { For, type JSX } from "solid-js";

interface EntryNode {
  type: "entry";
  company: string;
  role: string;
  dates: string;
  location?: string;
  children: string[];
}

export function EntryRenderer(props: { node: EntryNode }): JSX.Element {
  return (
    <div class="flex flex-col gap-2 w-full px-4 py-3 rounded-xl"
         style="background: rgba(201,168,76,0.025); border: 1px solid rgba(201,168,76,0.08)">
      <div class="flex items-baseline justify-between gap-4">
        <span class="font-cinzel text-sm text-gold tracking-widest">
          {props.node.company}
        </span>
        <span class="font-body text-[10px] text-muted tracking-wider">
          {props.node.dates}
        </span>
      </div>
      <span class="font-body text-xs text-parchment italic">
        {props.node.role}
      </span>
      <For each={props.node.children}>
        {(item) => (
          <div class="flex gap-2 items-start">
            <span class="text-gold/30 text-xs mt-0.5">·</span>
            <p class="font-body text-xs leading-relaxed" style="color: rgba(232,220,190,0.5)">
              {item}
            </p>
          </div>
        )}
      </For>
    </div>
  );
}
```

### Step 2 — Register in ContentRenderer

File: `apps/ave/src/scroll/StageRenderer.tsx`

Find the `ContentRenderer` function at the bottom. Add your case:

```typescript
function ContentRenderer(props: { node: ContentNode; vars: Record<string, string>; stageId?: string }): JSX.Element {
  switch (props.node.type) {
    case "heading":   return <h1 ...>...</h1>;
    case "paragraph": return <p ...>...</p>;
    case "free":      return <FreeBlockView ...>;
    case "act":       return <ActIndicator ...>;
    case "entry":     return <EntryRenderer node={props.node} />;  // ← add
    case "custom":    return <UnknownBlockFallback node={props.node} />;  // ← see below
    default:          return <></>;
  }
}
```

### Step 3 — Handle unknown blocks (the fallback)

When a scroll contains `:::fight-scene` but no plugin is registered, the parser produces:

```typescript
{
  type: "custom",
  directive: "fight-scene",
  modifier: "TEAM:YOU 100/120 | ENEMY:RAT 5/5",
  props: {
    rawLines: ["...body lines..."]
  }
}
```

The UI should handle this gracefully:

```typescript
function UnknownBlockFallback(props: { node: CustomNode }): JSX.Element {
  return (
    <div class="flex flex-col gap-2 w-full px-4 py-3 rounded-xl"
         style="background: rgba(201,168,76,0.015); border: 1px dashed rgba(201,168,76,0.15)">
      <div class="flex items-center gap-2">
        <span class="font-cinzel text-[9px] tracking-[0.3em] uppercase"
              style="color: rgba(201,168,76,0.3)">
          Unknown: :::{props.node.directive}
        </span>
      </div>
      <p class="font-body text-xs italic" style="color: rgba(232,220,190,0.3)">
        This block type has no renderer. Build a plugin to display it.
      </p>
    </div>
  );
}
```

---

## Part 3: Full Example — :::fight-scene

### The scroll syntax

```mdx
:::fight-scene TEAM:YOU 100/120 | ENEMY:RAT 5/5
turn: 1
status: active
:::
```

### The parser plugin

```typescript
registerBlockParser({
  name: "fight-scene",
  parse(modifier, body, startLine) {
    // Parse modifier: "TEAM:YOU 100/120 | ENEMY:RAT 5/5"
    const combatants = (modifier ?? "").split("|").map(s => {
      const match = s.trim().match(/^(\w+):(\w+)\s+(\d+)\/(\d+)$/);
      if (!match) return null;
      return { side: match[1], name: match[2], hp: +match[3], maxHp: +match[4] };
    }).filter(Boolean);

    // Parse body for key:value fields
    const fields: Record<string, string> = {};
    for (const t of body) {
      if (t.type === "blank") continue;
      const kv = t.value.match(/^(\w+):\s*(.+)$/);
      if (kv) fields[kv[1]] = kv[2];
    }

    return {
      type: "custom",
      directive: "fight-scene",
      props: { combatants, ...fields },
      position: { start: { line: startLine, column: 1 }, end: { line: startLine, column: 1 } },
    };
  },
});
```

### The UI renderer

```typescript
function FightSceneRenderer(props: { node: CustomNode }): JSX.Element {
  const combatants = () => props.node.props.combatants as any[];

  return (
    <div class="flex justify-between gap-4 w-full px-4 py-4 rounded-xl"
         style="background: rgba(180,40,40,0.03); border: 1px solid rgba(180,40,40,0.12)">
      <For each={combatants()}>
        {(c) => (
          <div class="flex flex-col items-center gap-1">
            <span class="font-cinzel text-xs tracking-widest"
                  style={`color: ${c.side === "TEAM" ? "rgba(201,168,76,0.7)" : "rgba(180,80,80,0.7)"}`}>
              {c.name}
            </span>
            <div class="w-20 h-1.5 rounded-full" style="background: rgba(255,255,255,0.05)">
              <div class="h-full rounded-full transition-all"
                   style={`width: ${(c.hp / c.maxHp) * 100}%; background: ${c.side === "TEAM" ? "rgba(201,168,76,0.5)" : "rgba(180,80,80,0.5)"}`} />
            </div>
            <span class="font-body text-[9px]" style="color: rgba(232,220,190,0.3)">
              {c.hp}/{c.maxHp}
            </span>
          </div>
        )}
      </For>
    </div>
  );
}
```

Register in ContentRenderer:

```typescript
case "custom":
  if (props.node.directive === "fight-scene") return <FightSceneRenderer node={props.node} />;
  return <UnknownBlockFallback node={props.node} />;
```

---

## Checklist for Adding a Plugin

```
[ ] 1. Define AST node interface in types.ts (or use CustomNode)
[ ] 2. Add to ContentNode union (if new interface, not CustomNode)
[ ] 3. Write parse function (modifier + body tokens → AST node)
[ ] 4. Register: built-in (switch case) OR external (registerBlockParser) OR per-instance (.extend)
[ ] 5. Set nested: true if block contains :::sub-blocks
[ ] 6. Export type from index.ts
[ ] 7. Create Solid.js renderer component
[ ] 8. Add case to ContentRenderer switch (or custom directive check)
[ ] 9. Write test: parse scroll with your block → verify AST
[ ] 10. Write test: verify in full-example scroll alongside other blocks
```

---

## File Map

| What | Where |
|------|-------|
| AST types (add your interface) | `packages/scroll-parser/src/types.ts` |
| Built-in parsers (add switch case) | `packages/scroll-parser/src/parser.ts` → `parseDirective()` |
| Plugin registration API | `packages/scroll-parser/src/parser.ts` → `registerBlockParser()`, `createParser().extend()` |
| Nested block support | `packages/scroll-parser/src/tokenizer.ts` → `registerNestedBlock()` |
| Plugin interface definition | `packages/scroll-parser/src/types.ts` → `BlockParserPlugin` |
| CustomNode fallback (unknown blocks) | `packages/scroll-parser/src/parser.ts` → bottom of `parseDirective()` |
| UI renderers (add component) | `apps/ave/src/scroll/StageRenderer.tsx` → `ContentRenderer()` |
| Stage-level routing (optional) | `apps/ave/src/scroll/StageRenderer.tsx` → `StageRenderer()` |
| Inline parsing (text/bold/vars) | `packages/scroll-parser/src/inline.ts` → `parseInline()` |
| Resolution API (memo/free) | `packages/scroll-parser/src/resolve.ts` |
| Tests | `packages/scroll-parser/src/__tests__/` |
| Example scrolls | `.ave/core/*.scroll.md` |

---

## Token Reference

When writing a parser, these are the token types you'll encounter in `body`:

| Token Type | When | Example |
|---|---|---|
| `directive_line` | Any line inside `:::block ... :::` | `"- item text"`, `"key: value"` |
| `list_item` | Lines starting with `- ` (outside directives) | `"item text"` (dash stripped) |
| `blank` | Empty lines | `""` |
| `text` | Anything else | `"plain text content"` |

Inside directive bodies, ALL lines come as `directive_line` regardless of content.
Your parser must handle the raw `.value` string manually — e.g., strip `- ` prefixes,
parse `key: value` patterns, split on `|`, etc.

---

## How the Fallback Works

```
Scroll contains :::fight-scene
    ↓
Parser: no built-in case for "fight-scene"
    ↓
Parser: checks pluginRegistry → not found
    ↓
Parser: creates CustomNode { type: "custom", directive: "fight-scene", props: { rawLines } }
    ↓
StageRenderer → ContentRenderer → switch hits "custom"
    ↓
UI shows: "Unknown block :::fight-scene — no renderer. Build a plugin?"
```

This means ANY `:::whatever` in a scroll file is safe. It will never crash.
It just degrades to a visible placeholder until a plugin is registered.
