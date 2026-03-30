import { describe, test, expect } from "bun:test";
import {
  parse,
  resolveMemoSlot,
  resolveMemoSlotRaw,
  clearMemoSlot,
  queryMemo,
  closeFreeBlock,
  findAllMemos,
  findOpenFreeBlocks,
  findNode,
} from "../index";
import type { MemoNode, FreeNode } from "../index";

describe("memo resolution", () => {
  const memoSource = `---
name: test
---
:::memo
- What items does user have?
- What is the current history?
:::`;

  test("resolveMemoSlot injects sub-block", () => {
    const doc = parse(memoSource);
    const memo = findNode(doc.stages[0], "memo") as MemoNode;

    resolveMemoSlot(memo, "items", [
      { id: "sword", fields: [{ value: "equipped" }, { key: "slot", value: "right_hand" }] },
    ]);

    expect(memo.subBlocks.length).toBe(1);
    expect(memo.subBlocks[0].label).toBe("items");
    expect(memo.subBlocks[0].records[0].id).toBe("sword");
  });

  test("resolveMemoSlot replaces existing sub-block", () => {
    const doc = parse(memoSource);
    const memo = findNode(doc.stages[0], "memo") as MemoNode;

    resolveMemoSlot(memo, "items", [{ id: "sword", fields: [] }]);
    resolveMemoSlot(memo, "items", [{ id: "axe", fields: [] }]);

    expect(memo.subBlocks.length).toBe(1);
    expect(memo.subBlocks[0].records[0].id).toBe("axe");
  });

  test("resolveMemoSlotRaw parses pipe-delimited strings", () => {
    const doc = parse(memoSource);
    const memo = findNode(doc.stages[0], "memo") as MemoNode;

    resolveMemoSlotRaw(memo, "items", [
      "iron_sword | equipped | slot: right_hand",
      "legion_cloak | equipped | slot: body",
    ]);

    expect(memo.subBlocks[0].records.length).toBe(2);
    expect(memo.subBlocks[0].records[0].id).toBe("iron_sword");
    expect(memo.subBlocks[0].records[0].fields[1].key).toBe("slot");
    expect(memo.subBlocks[0].records[0].fields[1].value).toBe("right_hand");
  });

  test("queryMemo returns records or null", () => {
    const doc = parse(memoSource);
    const memo = findNode(doc.stages[0], "memo") as MemoNode;

    expect(queryMemo(memo, "items")).toBeNull();

    resolveMemoSlot(memo, "items", [{ id: "sword", fields: [] }]);
    const result = queryMemo(memo, "items");
    expect(result).not.toBeNull();
    expect(result!.length).toBe(1);
  });

  test("clearMemoSlot removes sub-block", () => {
    const doc = parse(memoSource);
    const memo = findNode(doc.stages[0], "memo") as MemoNode;

    resolveMemoSlot(memo, "items", [{ id: "sword", fields: [] }]);
    expect(memo.subBlocks.length).toBe(1);

    clearMemoSlot(memo, "items");
    expect(memo.subBlocks.length).toBe(0);
  });

  test("findAllMemos finds memo nodes across stages", () => {
    const doc = parse(memoSource);
    const memos = findAllMemos(doc);
    expect(memos.length).toBe(1);
    expect(memos[0].stageId).toBe("stage-0");
  });
});

describe("free block resolution", () => {
  test("closeFreeBlock mutates in-place", () => {
    const source = `---\nname: t\n---\n:::free\nHow do I gain citizenship?\n:::`;
    const doc = parse(source);
    const free = findNode(doc.stages[0], "free") as FreeNode;

    expect(free.closed).toBe(false);
    expect(free.agentSuggestions).toBeNull();

    closeFreeBlock(free, [
      "Complete one Act of service.",
      "Equip a provincial_pass.",
    ]);

    expect(free.closed).toBe(true);
    expect(free.agentSuggestions!.length).toBe(2);
  });

  test("findOpenFreeBlocks returns only unresolved blocks", () => {
    const source = `---\nname: t\n---\n:::free\nQuestion 1\n:::\n---\n:::free\nQuestion 2\n---\nAGENT-SUGGESTIONS:\n- Answer\n:::`;
    const doc = parse(source);

    const open = findOpenFreeBlocks(doc);
    expect(open.length).toBe(1);
    expect(open[0].free.userContent).toBe("Question 1");
  });
});
