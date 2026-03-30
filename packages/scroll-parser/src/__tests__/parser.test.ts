import { describe, test, expect } from "bun:test";
import { parse, compile, tokenize, findNode, findNodes, hasInput, getInputNames, createParser } from "../index";
import type {
  HeadingNode, DialogueNode, CardsNode, MemoNode,
  FreeNode, ActNode, PhaseNode, CustomNode,
} from "../index";
import { readFileSync } from "fs";
import { join } from "path";

const LOBBY = readFileSync(
  join(import.meta.dir, "../../../../.ave/core/lobby.scroll.md"),
  "utf-8",
);

// ─── Tokenizer ─────────────────────────────────────────────────

describe("tokenizer", () => {
  test("tokenizes frontmatter", () => {
    const tokens = tokenize("---\nname: test\n---\n");
    expect(tokens[0].type).toBe("frontmatter_start");
    expect(tokens[1].type).toBe("frontmatter_field");
    expect(tokens[1].meta?.key).toBe("name");
    expect(tokens[1].meta?.value).toBe("test");
    expect(tokens[2].type).toBe("frontmatter_end");
  });

  test("tokenizes stage breaks", () => {
    const tokens = tokenize("---\nname: x\n---\nHello\n---\nWorld");
    const breaks = tokens.filter((t) => t.type === "stage_break");
    expect(breaks.length).toBe(1);
  });

  test("tokenizes directive blocks", () => {
    const tokens = tokenize(":::dialogue\n- ave: hello\n:::\n");
    expect(tokens[0].type).toBe("directive_start");
    expect(tokens[0].meta?.directive).toBe("dialogue");
    expect(tokens[1].type).toBe("directive_line");
    expect(tokens[2].type).toBe("directive_end");
  });

  test("tokenizes headings", () => {
    const tokens = tokenize("# Ave {input:name}\n");
    const heading = tokens.find((t) => t.type === "heading");
    expect(heading).toBeDefined();
    expect(heading!.value).toBe("Ave {input:name}");
    expect(heading!.meta?.level).toBe("1");
  });

  test("tokenizes nested sub-blocks inside memo", () => {
    const source = `:::memo
- Query slot
:::items
- sword | equipped
:::
:::`;
    const tokens = tokenize(source);
    // Should NOT close at the inner ::: — only at the outer :::
    const ends = tokens.filter((t) => t.type === "directive_end");
    expect(ends.length).toBe(1); // Only the outer close
    const lines = tokens.filter((t) => t.type === "directive_line");
    expect(lines.length).toBeGreaterThanOrEqual(4); // query, :::items, record, :::
  });
});

// ─── Parser — Lobby Scroll ─────────────────────────────────────

describe("parser (lobby)", () => {
  test("parses lobby scroll frontmatter", () => {
    const doc = parse(LOBBY);
    expect(doc.config.name).toBe("lobby");
    expect(doc.config.tier).toBe("peregrini");
  });

  test("parses 3 stages from lobby scroll", () => {
    const doc = parse(LOBBY);
    expect(doc.stages.length).toBe(3);
  });

  test("stage 0: heading with input expression", () => {
    const doc = parse(LOBBY);
    const heading = findNode(doc.stages[0], "heading") as HeadingNode;
    expect(heading).toBeDefined();
    const input = heading.children.find((n) => n.type === "input");
    expect(input).toBeDefined();
    if (input?.type === "input") {
      expect(input.name).toBe("name");
      expect(input.attrs.placeholder).toBe("Peregrini");
    }
  });

  test("stage 0: dialogue blocks (main + trigger)", () => {
    const doc = parse(LOBBY);
    const dialogues = findNodes(doc.stages[0], "dialogue") as DialogueNode[];
    expect(dialogues.length).toBe(2);
    expect(dialogues[0].lines.length).toBe(4);
    expect(dialogues[1].modifier).toBe("trigger");
  });

  test("stage 1: cards block", () => {
    const doc = parse(LOBBY);
    const cards = findNode(doc.stages[1], "cards") as CardsNode;
    expect(cards.items.length).toBe(4);
    expect(cards.items[0].label).toBe("ave claude");
    expect(cards.items[3].free).toBe(true);
  });

  test("stage 2: memo block with queries", () => {
    const doc = parse(LOBBY);
    const memo = findNode(doc.stages[2], "memo") as MemoNode;
    expect(memo.queries.length).toBe(2);
    expect(memo.queries[0]).toContain("{name}");
    expect(memo.subBlocks).toEqual([]);
  });
});

// ─── Parser — :::free block ───────────────────────────────────

describe("parser (:::free)", () => {
  test("parses open free block", () => {
    const doc = parse(`---\nname: t\n---\n:::free\nHow do I gain citizenship?\n:::`);
    const free = findNode(doc.stages[0], "free") as FreeNode;
    expect(free).toBeDefined();
    expect(free.closed).toBe(false);
    expect(free.userContent).toBe("How do I gain citizenship?");
    expect(free.agentSuggestions).toBeNull();
  });

  test("parses closed free block", () => {
    const source = `---\nname: t\n---\n:::free
How do I gain citizenship?
---
AGENT-SUGGESTIONS:
- Complete one Act of service.
- Equip a provincial_pass.
:::`;
    const doc = parse(source);
    const free = findNode(doc.stages[0], "free") as FreeNode;
    expect(free.closed).toBe(true);
    expect(free.userContent).toBe("How do I gain citizenship?");
    expect(free.agentSuggestions).toEqual([
      "Complete one Act of service.",
      "Equip a provincial_pass.",
    ]);
  });
});

// ─── Parser — :::act block ────────────────────────────────────

describe("parser (:::act)", () => {
  test("parses act block with requirements and grants", () => {
    const source = `---\nname: t\n---\n:::act id="1" phase="2" trigger="free[0]"
name: citizenship_request
from_tier: peregrini
to_tier: peregrini
requires:
  - provincial_pass equipped
  - forum_service: 0/1 completed
grants_on_complete:
  - tier: civis
  - item: toga_civis
:::`;
    const doc = parse(source);
    const act = findNode(doc.stages[0], "act") as ActNode;
    expect(act).toBeDefined();
    expect(act.attrs.id).toBe("1");
    expect(act.attrs.phase).toBe("2");
    expect(act.name).toBe("citizenship_request");
    expect(act.fromTier).toBe("peregrini");
    expect(act.requires.length).toBe(2);
    expect(act.requires[0]).toBe("provincial_pass equipped");
    expect(act.grantsOnComplete.length).toBe(2);
    expect(act.grantsOnComplete[0]).toBe("tier: civis");
  });
});

// ─── Parser — :::phase block ──────────────────────────────────

describe("parser (:::phase)", () => {
  test("parses phase block with keep/drop/pack/expand", () => {
    const source = `---\nname: t\n---\n:::phase id="2" from="lobby" act="citizenship_request"
keep:
  - memo.items
  - memo.history
drop:
  - dialogue.scripted
pack:
  - free[1] → summary: "User asked about citizenship."
expand:
  - senate_context | load: scenes/senate.mdx
:::`;
    const doc = parse(source);
    const phase = findNode(doc.stages[0], "phase") as PhaseNode;
    expect(phase).toBeDefined();
    expect(phase.attrs.id).toBe("2");
    expect(phase.attrs.from).toBe("lobby");
    expect(phase.keep).toEqual(["memo.items", "memo.history"]);
    expect(phase.drop).toEqual(["dialogue.scripted"]);
    expect(phase.pack.length).toBe(1);
    expect(phase.pack[0].ref).toBe("free[1]");
    expect(phase.pack[0].summary).toBe("User asked about citizenship.");
    expect(phase.expand.length).toBe(1);
    expect(phase.expand[0].label).toBe("senate_context");
    expect(phase.expand[0].load).toBe("scenes/senate.mdx");
  });
});

// ─── Parser — :::memo with resolved sub-blocks ────────────────

describe("parser (:::memo resolved)", () => {
  test("parses memo with sub-blocks", () => {
    const source = `---\nname: t\n---\n:::memo
- What items does user have?

:::items
- iron_sword | equipped | slot: right_hand
- legion_cloak | equipped | slot: body
:::

:::history
- [t=0] lobby entered | name: Peregrini
:::
:::`;
    const doc = parse(source);
    const memo = findNode(doc.stages[0], "memo") as MemoNode;
    expect(memo.queries.length).toBe(1);
    expect(memo.subBlocks.length).toBe(2);

    const items = memo.subBlocks[0];
    expect(items.label).toBe("items");
    expect(items.records.length).toBe(2);
    expect(items.records[0].id).toBe("iron_sword");
    expect(items.records[0].fields[0].value).toBe("equipped");
    expect(items.records[0].fields[1].key).toBe("slot");
    expect(items.records[0].fields[1].value).toBe("right_hand");

    const history = memo.subBlocks[1];
    expect(history.label).toBe("history");
    expect(history.records.length).toBe(1);
  });
});

// ─── Extensible Parser (Plugin System) ─────────────────────────

describe("extensible parser", () => {
  test("custom block parser via createParser().extend()", () => {
    const parser = createParser().extend({
      name: "budget",
      parse(_mod, body, startLine) {
        const lines = body.filter((t) => t.type !== "blank").map((t) => t.value);
        return {
          type: "custom" as const,
          directive: "budget",
          props: { remaining: lines[0]?.replace(/^remaining:\s*/, "") },
          position: { start: { line: startLine, column: 1 }, end: { line: startLine, column: 1 } },
        };
      },
    });

    const doc = parser.parse(`---\nname: t\n---\n:::budget\nremaining: 5000\n:::`);
    const budget = findNode(doc.stages[0], "custom") as CustomNode;
    expect(budget).toBeDefined();
    expect(budget.directive).toBe("budget");
    expect(budget.props.remaining).toBe("5000");
  });

  test("unknown directives become CustomNode with raw lines", () => {
    const doc = parse(`---\nname: t\n---\n:::inventory\n- sword\n- shield\n:::`);
    const node = findNode(doc.stages[0], "custom") as CustomNode;
    expect(node).toBeDefined();
    expect(node.directive).toBe("inventory");
    expect((node.props.rawLines as string[]).length).toBe(2);
  });
});

// ─── Compiler ──────────────────────────────────────────────────

describe("compiler", () => {
  test("compiles lobby scroll to SwipeScript", () => {
    const { script } = compile(parse(LOBBY));
    expect(script.name).toBe("lobby");
    expect(script.stages.length).toBe(3);
    expect(script.stages[0].undoable).toBe(false);
    expect(script.stages[1].undoable).toBe(true);
  });
});

// ─── Utilities ─────────────────────────────────────────────────

describe("utilities", () => {
  test("hasInput detects input expressions", () => {
    const doc = parse(LOBBY);
    expect(hasInput(doc.stages[0])).toBe(true);
    expect(hasInput(doc.stages[1])).toBe(false);
  });

  test("getInputNames extracts names", () => {
    const doc = parse(LOBBY);
    expect(getInputNames(doc.stages[0])).toEqual(["name"]);
  });
});

// ─── Inline Parsing ────────────────────────────────────────────

describe("inline", () => {
  test("parses bold text", () => {
    const doc = parse("---\nname: t\n---\n**bold text**");
    const para = doc.stages[0].children[0];
    if (para.type === "paragraph") {
      expect(para.children[0].type).toBe("strong");
    }
  });

  test("parses links", () => {
    const doc = parse("---\nname: t\n---\n[click here](https://example.com)");
    const para = doc.stages[0].children[0];
    if (para.type === "paragraph") {
      expect(para.children[0].type).toBe("link");
    }
  });
});
