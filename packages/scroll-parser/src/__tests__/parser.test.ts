import { describe, test, expect } from "bun:test";
import { parse, compile, tokenize, findNode, hasInput, getInputNames } from "../index";
import type { HeadingNode, DialogueNode, CardsNode, MemoNode } from "../index";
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
});

// ─── Parser ────────────────────────────────────────────────────

describe("parser", () => {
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
    const stage = doc.stages[0];
    const heading = findNode(stage, "heading") as HeadingNode;
    expect(heading).toBeDefined();
    expect(heading.level).toBe(1);

    const input = heading.children.find((n) => n.type === "input");
    expect(input).toBeDefined();
    if (input?.type === "input") {
      expect(input.name).toBe("name");
      expect(input.attrs.placeholder).toBe("Peregrini");
    }
  });

  test("stage 0: dialogue block", () => {
    const doc = parse(LOBBY);
    const stage = doc.stages[0];
    const dialogues = stage.children.filter(
      (n) => n.type === "dialogue",
    ) as DialogueNode[];

    // Main dialogue + trigger dialogue
    expect(dialogues.length).toBe(2);
    expect(dialogues[0].lines.length).toBe(4);
    expect(dialogues[0].lines[0].speaker).toBe("kagurame");
    expect(dialogues[1].modifier).toBe("trigger");
    expect(dialogues[1].lines.length).toBe(2);
  });

  test("stage 0: paragraph text", () => {
    const doc = parse(LOBBY);
    const stage = doc.stages[0];
    const para = stage.children.find((n) => n.type === "paragraph");
    expect(para).toBeDefined();
  });

  test("stage 1: heading with var expression", () => {
    const doc = parse(LOBBY);
    const stage = doc.stages[1];
    const heading = findNode(stage, "heading") as HeadingNode;
    expect(heading).toBeDefined();

    const varNode = heading.children.find((n) => n.type === "var");
    expect(varNode).toBeDefined();
    if (varNode?.type === "var") {
      expect(varNode.name).toBe("name");
    }
  });

  test("stage 1: cards block", () => {
    const doc = parse(LOBBY);
    const stage = doc.stages[1];
    const cards = findNode(stage, "cards") as CardsNode;
    expect(cards).toBeDefined();
    expect(cards.items.length).toBe(4);
    expect(cards.items[0].label).toBe("ave claude");
    expect(cards.items[0].subtitle).toContain("Load governance");
    expect(cards.items[3].free).toBe(true);
    expect(cards.items[3].label).toBe("");
  });

  test("stage 2: memo block with queries", () => {
    const doc = parse(LOBBY);
    const stage = doc.stages[2];
    const memo = findNode(stage, "memo") as MemoNode;
    expect(memo).toBeDefined();
    expect(memo.queries.length).toBe(2);
    expect(memo.queries[0]).toContain("{name}");
  });
});

// ─── Compiler ──────────────────────────────────────────────────

describe("compiler", () => {
  test("compiles lobby scroll to SwipeScript", () => {
    const doc = parse(LOBBY);
    const { script } = compile(doc);
    expect(script.name).toBe("lobby");
    expect(script.stages.length).toBe(3);
    expect(script.stages[0].id).toBe("stage-0");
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

  test("parses mixed inline content", () => {
    const doc = parse("---\nname: t\n---\nHello **{name}** world");
    const para = doc.stages[0].children[0];
    if (para.type === "paragraph") {
      expect(para.children.length).toBeGreaterThan(1);
      const strong = para.children.find((n) => n.type === "strong");
      expect(strong).toBeDefined();
    }
  });
});
