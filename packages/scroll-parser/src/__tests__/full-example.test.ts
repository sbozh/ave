import { describe, test, expect } from "bun:test";
import { parse, compile, findNode, findNodes, queryMemo } from "../index";
import type {
  DialogueNode, CardsNode, ActNode, FreeNode, MemoNode,
} from "../index";
import { readFileSync } from "fs";
import { join } from "path";

const SOURCE = readFileSync(
  join(import.meta.dir, "../../../../.ave/core/example-full.scroll.md"),
  "utf-8",
);

const doc = parse(SOURCE);

describe("full example scroll", () => {
  test("frontmatter", () => {
    expect(doc.config.name).toBe("citizenship-quest");
    expect(doc.config.tier).toBe("peregrini");
    expect(doc.config.description).toContain("Peregrini asks");
  });

  test("3 stages from --- boundaries", () => {
    expect(doc.stages.length).toBe(3);
  });
});

describe("stage 0 — greeting + cards + act", () => {
  const stage = doc.stages[0];

  test("heading with {name} var", () => {
    const h = findNode(stage, "heading")!;
    const varNode = h.children.find((n) => n.type === "var");
    expect(varNode).toBeDefined();
  });

  test("paragraph text", () => {
    const p = findNode(stage, "paragraph")!;
    expect(p.children[0].type).toBe("text");
  });

  test(":::dialogue with 2 lines", () => {
    const d = findNode(stage, "dialogue") as DialogueNode;
    expect(d.lines.length).toBe(2);
    expect(d.lines[0].speaker).toBe("kagurame");
  });

  test(":::cards with 3 items (1 free)", () => {
    const c = findNode(stage, "cards") as CardsNode;
    expect(c.items.length).toBe(3);
    expect(c.items[0].label).toBe("ave Apollo");
    expect(c.items[2].free).toBe(true);
  });

  test(":::act with requirements and grants", () => {
    const a = findNode(stage, "act") as ActNode;
    expect(a.name).toBe("citizenship_request");
    expect(a.attrs.id).toBe("1");
    expect(a.fromTier).toBe("peregrini");
    expect(a.requires).toEqual([
      "provincial_pass equipped",
      "forum_service: 0/1 completed",
    ]);
    expect(a.grantsOnComplete).toEqual([
      "tier: civis",
      "item: toga_civis",
    ]);
  });
});

describe("stage 1 — closed :::free exchange", () => {
  const stage = doc.stages[1];

  test(":::free is closed with agent suggestions", () => {
    const f = findNode(stage, "free") as FreeNode;
    expect(f.closed).toBe(true);
    expect(f.userContent).toBe("How do I gain citizenship? I have completed the greeting.");
    expect(f.agentSuggestions).not.toBeNull();
    expect(f.agentSuggestions!.length).toBe(3);
    expect(f.agentSuggestions![0]).toContain("Complete one Act");
    expect(f.agentSuggestions![2]).toContain("ave oKtavian");
  });
});

describe("stage 2 — :::memo with resolved sub-blocks", () => {
  const stage = doc.stages[2];

  test("memo has 2 query slots", () => {
    const m = findNode(stage, "memo") as MemoNode;
    expect(m.queries.length).toBe(2);
    expect(m.queries[0]).toContain("{name}");
  });

  test("memo has 2 resolved sub-blocks", () => {
    const m = findNode(stage, "memo") as MemoNode;
    expect(m.subBlocks.length).toBe(2);
  });

  test(":::items sub-block — 3 pre-parsed records", () => {
    const m = findNode(stage, "memo") as MemoNode;
    const items = queryMemo(m, "items")!;
    expect(items.length).toBe(3);

    expect(items[0].id).toBe("iron_sword");
    expect(items[0].fields[0].value).toBe("equipped");
    expect(items[0].fields[1].key).toBe("slot");
    expect(items[0].fields[1].value).toBe("right_hand");

    expect(items[2].id).toBe("provincial_pass");
    expect(items[2].fields[0].value).toBe("inventory");
  });

  test(":::history sub-block — 4 records", () => {
    const m = findNode(stage, "memo") as MemoNode;
    const history = queryMemo(m, "history")!;
    expect(history.length).toBe(4);
    expect(history[0].id).toBe("[t=0] lobby entered");
    expect(history[0].fields[0].key).toBe("name");
    expect(history[0].fields[0].value).toBe("Peregrini");
  });
});

describe("compiler", () => {
  test("compiles to SwipeScript with 3 stages", () => {
    const { script } = compile(doc);
    expect(script.name).toBe("citizenship-quest");
    expect(script.stages.length).toBe(3);
    expect(script.stages[0].undoable).toBe(false);
    expect(script.stages[1].undoable).toBe(true);
    expect(script.stages[2].undoable).toBe(true);
  });
});
