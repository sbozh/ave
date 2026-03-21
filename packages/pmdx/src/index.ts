/**
 * @ave/pmdx — Unified Context Bridge
 *
 * pmdx is AST-first. Every ave output is a PmdxDocument before it reaches any renderer.
 * Renderers are pluggable: terminal, json, claude, web (future), hooks.
 *
 * AST is validated by TypeBox at parse time.
 * New block types can be registered without touching the core parser.
 *
 * Block format:
 *   :::type
 *   key: value
 *   key2: value2
 *   :::
 */

import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

export const PMDX_VERSION = "0.1.0";

// ---- AST Schema (TypeBox) ----

export const PmdxFieldSchema = Type.Object({
  key: Type.String(),
  value: Type.String(),
});

export const PmdxBlockSchema = Type.Object({
  /** Block type — e.g. "fact", "conflict", "action", "file", "instructions" */
  type: Type.String(),
  /** Ordered key/value fields inside the block */
  fields: Type.Array(PmdxFieldSchema),
  /** Original raw text of this block (for round-trip fidelity) */
  raw: Type.Optional(Type.String()),
  /** Source line in the originating pmdx text (1-based) */
  source_line: Type.Optional(Type.Number()),
});

export const PmdxDocumentSchema = Type.Array(PmdxBlockSchema);

export type PmdxField    = Static<typeof PmdxFieldSchema>;
export type PmdxBlock    = Static<typeof PmdxBlockSchema>;
export type PmdxDocument = Static<typeof PmdxDocumentSchema>;

// ---- Known block types ----
// Renderers can act on these semantically.

export const KNOWN_BLOCK_TYPES = [
  "fact",
  "conflict",
  "action",
  "file",
  "stable",
  "instructions",
  "cowork-context",
  "apply",
  "error",
] as const;

export type KnownBlockType = typeof KNOWN_BLOCK_TYPES[number];

// ---- Builder helpers ----

export function block(type: string, fields: Record<string, string | number | undefined>, opts: { raw?: string; source_line?: number } = {}): PmdxBlock {
  const fieldArr: PmdxField[] = Object.entries(fields)
    .filter(([, v]) => v !== undefined)
    .map(([key, value]) => ({ key, value: String(value) }));
  return { type, fields: fieldArr, ...opts };
}

export function field(b: PmdxBlock, key: string): string | undefined {
  return b.fields.find(f => f.key === key)?.value;
}

export function doc(...blocks: PmdxBlock[]): PmdxDocument {
  return blocks;
}

// ---- Parser ----

/**
 * Parse pmdx text into a validated PmdxDocument.
 * Blocks outside :::...::: delimiters are ignored.
 * Throws if TypeBox validation fails.
 */
export function parse(text: string): PmdxDocument {
  const lines = text.split("\n");
  const blocks: PmdxBlock[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const headerMatch = line.match(/^:::(\S+)\s*$/);
    if (!headerMatch) { i++; continue; }

    const type = headerMatch[1];
    const startLine = i + 1; // 1-based
    const rawLines: string[] = [line];
    const fields: PmdxField[] = [];
    i++;

    while (i < lines.length) {
      const inner = lines[i];
      rawLines.push(inner);
      if (inner.trim() === ":::") { i++; break; }

      const fieldMatch = inner.match(/^(\w[\w_-]*):\s*(.*)$/);
      if (fieldMatch) {
        fields.push({ key: fieldMatch[1], value: fieldMatch[2].trim() });
      }
      i++;
    }

    blocks.push({
      type,
      fields,
      raw: rawLines.join("\n"),
      source_line: startLine,
    });
  }

  if (!Value.Check(PmdxDocumentSchema, blocks)) {
    const errors = [...Value.Errors(PmdxDocumentSchema, blocks)];
    throw new Error(`pmdx validation failed:\n${errors.map(e => `  ${e.path}: ${e.message}`).join("\n")}`);
  }

  return blocks;
}

// ---- Renderers ----

export type UiTarget = "terminal" | "json" | "claude";

export function render(doc: PmdxDocument, ui: UiTarget = "terminal"): string {
  if (ui === "json")    return renderJson(doc);
  if (ui === "claude")  return renderClaude(doc);
  return renderTerminal(doc);
}

/** terminal: reconstruct pmdx blocks as human-readable text */
function renderTerminal(doc: PmdxDocument): string {
  return doc.map(b => {
    const lines = [`:::${b.type}`];
    for (const f of b.fields) lines.push(`${f.key}: ${f.value}`);
    lines.push(":::");
    return lines.join("\n");
  }).join("\n");
}

/** json: TypeBox-validated AST as compact JSON */
function renderJson(doc: PmdxDocument): string {
  // Strip raw field from JSON output — it's for internal use only
  const clean = doc.map(({ raw: _raw, ...rest }) => rest);
  return JSON.stringify(clean, null, 2);
}

/**
 * claude: minimal token-efficient format for agent context injection.
 * Known block types get compact single-line treatment.
 * Unknown types fall back to terminal format.
 */
function renderClaude(doc: PmdxDocument): string {
  const lines: string[] = [];

  for (const b of doc) {
    if (b.type === "fact") {
      const id       = field(b, "id") ?? "?";
      const topic    = field(b, "topic") ?? "";
      const decision = field(b, "decision") ?? field(b, "finding") ?? "";
      const date     = field(b, "date") ?? "";
      const link     = field(b, "link_file") ?? field(b, "link_db") ?? "";
      lines.push(`[${date}] ${id} ${topic} → ${decision}${link ? `  (${link})` : ""}`);

    } else if (b.type === "conflict") {
      const expected = field(b, "expected") ?? field(b, "use") ?? "";
      const found    = field(b, "found") ?? field(b, "not") ?? "";
      const source   = field(b, "source") ?? "";
      lines.push(`CONFLICT: use ${expected}, not ${found}  (${source})`);

    } else if (b.type === "cowork-context") {
      lines.push(`STATUS: ${field(b, "status") ?? "?"}`);
      lines.push(`DIRECTIVE: ${field(b, "directive") ?? "proceed"}`);

    } else if (b.type === "instructions") {
      for (const f of b.fields) lines.push(`NOTE: ${f.value}`);

    } else if (b.type === "stable") {
      lines.push(`STABLE: ${field(b, "note") ?? ""}`);

    } else {
      // Unknown type: compact key: value list
      lines.push(`[${b.type}]`);
      for (const f of b.fields) lines.push(`  ${f.key}: ${f.value}`);
    }
  }

  return lines.join("\n");
}
