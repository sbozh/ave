import type {
  ScrollDocument,
  StageNode,
  MemoNode,
  MemoSubBlock,
  MemoRecord,
  MemoField,
  FreeNode,
} from "./types";

// ─── Memo Resolution API ───────────────────────────────────────

/**
 * Resolve a memo node by injecting sub-block data.
 * Mutates the MemoNode in-place (matches the spec: CLI fills slots before agent sees them).
 *
 * @param memo - The MemoNode to resolve
 * @param label - Sub-block label (e.g., "items", "history")
 * @param records - Pre-parsed records to inject
 */
export function resolveMemoSlot(
  memo: MemoNode,
  label: string,
  records: MemoRecord[],
): void {
  // Replace existing sub-block with same label, or add new
  const existing = memo.subBlocks.findIndex((b) => b.label === label);
  if (existing !== -1) {
    memo.subBlocks[existing] = { label, records };
  } else {
    memo.subBlocks.push({ label, records });
  }
}

/**
 * Convenience: resolve a memo slot from raw pipe-delimited strings.
 *
 * @example
 * resolveMemoSlotRaw(memo, "items", [
 *   "iron_sword | equipped | slot: right_hand",
 *   "legion_cloak | equipped | slot: body",
 * ]);
 */
export function resolveMemoSlotRaw(
  memo: MemoNode,
  label: string,
  rawRecords: string[],
): void {
  const records = rawRecords.map(parseRawRecord);
  resolveMemoSlot(memo, label, records);
}

/**
 * Clear a resolved sub-block from a memo node.
 */
export function clearMemoSlot(memo: MemoNode, label: string): void {
  const idx = memo.subBlocks.findIndex((b) => b.label === label);
  if (idx !== -1) memo.subBlocks.splice(idx, 1);
}

/**
 * Query resolved data from a memo node by sub-block label.
 * Returns null if the slot is not resolved (per spec: agent handles gracefully).
 */
export function queryMemo(
  memo: MemoNode,
  label: string,
): MemoRecord[] | null {
  const block = memo.subBlocks.find((b) => b.label === label);
  return block?.records ?? null;
}

// ─── Free Block Resolution ─────────────────────────────────────

/**
 * Close a free exchange block by appending agent suggestions.
 * Mutates the FreeNode in-place (open → closed).
 */
export function closeFreeBlock(
  free: FreeNode,
  suggestions: string[],
): void {
  free.agentSuggestions = suggestions;
  free.closed = true;
}

// ─── Document-Level Queries ────────────────────────────────────

/**
 * Find all memo nodes across all stages in a document.
 */
export function findAllMemos(doc: ScrollDocument): { stageId: string; memo: MemoNode }[] {
  const result: { stageId: string; memo: MemoNode }[] = [];
  for (const stage of doc.stages) {
    for (const child of stage.children) {
      if (child.type === "memo") {
        result.push({ stageId: stage.id, memo: child });
      }
    }
  }
  return result;
}

/**
 * Find all free blocks across all stages.
 */
export function findAllFreeBlocks(doc: ScrollDocument): { stageId: string; free: FreeNode }[] {
  const result: { stageId: string; free: FreeNode }[] = [];
  for (const stage of doc.stages) {
    for (const child of stage.children) {
      if (child.type === "free") {
        result.push({ stageId: stage.id, free: child });
      }
    }
  }
  return result;
}

/**
 * Find all open (unresolved) free blocks — these are the agent's work queue.
 */
export function findOpenFreeBlocks(doc: ScrollDocument): { stageId: string; free: FreeNode }[] {
  return findAllFreeBlocks(doc).filter((f) => !f.free.closed);
}

// ─── Helpers ───────────────────────────────────────────────────

function parseRawRecord(raw: string): MemoRecord {
  const parts = raw.split("|").map((s) => s.trim());
  const id = parts[0] || "";
  const fields: MemoField[] = [];

  for (let i = 1; i < parts.length; i++) {
    const part = parts[i];
    const kvMatch = part.match(/^(\w[\w-]*):\s*(.+)$/);
    if (kvMatch) {
      fields.push({ key: kvMatch[1], value: kvMatch[2] });
    } else {
      fields.push({ value: part });
    }
  }

  return { id, fields };
}
