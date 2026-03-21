/**
 * AVE MEMO COWORK --preview
 *
 * For each .ave/gov/ file: query memo for its current facts, diff against
 * what the file declares now. Render in pmdx block format. Store as action.
 *
 * Fact actions:
 *   NEW       — fact is in the file but not in memo
 *   UNCHANGED — fact is in memo and all fields match
 *   UPDATED   — fact is in memo but one or more fields differ
 */

import { readFileSync, existsSync, readdirSync } from "fs";
import { join, resolve } from "path";
import type { Database } from "bun:sqlite";
import { createMemo, logAction, getActions } from "@ave/memo";
import type { Fact } from "@ave/memo";
import { parseEntries, entryToFact } from "./speculator";

// ---- Types ----

export type FactAction = "NEW" | "UNCHANGED" | "UPDATED";

export interface FieldDiff {
  field: string;
  from: string;
  to: string;
}

export interface FactDiff {
  id: string;
  topic: string;
  action: FactAction;
  incoming: Fact;
  existing?: Fact;
  changedFields?: FieldDiff[];
}

export interface FileDiff {
  filename: string;
  sourcePath: string;
  diffs: FactDiff[];
  newCount: number;
  updatedCount: number;
  unchangedCount: number;
}

export interface PreviewResult {
  files: FileDiff[];
  totalNew: number;
  totalUpdated: number;
  totalUnchanged: number;
  actionId: number;
  pmdx: string;
}

// ---- Config ----

const GOV_DIR = resolve(process.cwd(), ".ave/gov");
const DB_PATH = resolve(process.cwd(), ".ave/memo.db");

const CHAIN_ORDER = [
  "FRUMENTARIUS.md",
  "ME.md",
  "CONTRACT.md",
  "HIERARCHY.md",
  "SPECULATOR.md",
  "REQUEST.md",
];

// Fields compared for UPDATED detection (excludes created_at, source_fingerprint)
const DIFF_FIELDS: (keyof Fact)[] = ["topic", "scout", "finding", "decision", "stored", "status"];

// ---- Loader ----

function loadGovFiles(): Map<string, string> {
  const files = new Map<string, string>();

  if (!existsSync(GOV_DIR)) return files;

  for (const filename of CHAIN_ORDER) {
    const filepath = join(GOV_DIR, filename);
    if (existsSync(filepath)) {
      files.set(filename, readFileSync(filepath, "utf-8"));
    }
  }

  const allMd = readdirSync(GOV_DIR).filter(f => f.endsWith(".md"));
  for (const filename of allMd) {
    if (!files.has(filename)) {
      files.set(filename, readFileSync(join(GOV_DIR, filename), "utf-8"));
    }
  }

  return files;
}

// ---- Diff Engine ----

function diffFact(incoming: Fact, existing: Fact | undefined): FactDiff {
  if (!existing) {
    return { id: incoming.id, topic: incoming.topic, action: "NEW", incoming };
  }

  const changedFields: FieldDiff[] = [];
  for (const field of DIFF_FIELDS) {
    const from = String(existing[field] ?? "");
    const to = String(incoming[field] ?? "");
    if (from !== to) {
      changedFields.push({ field, from, to });
    }
  }

  if (changedFields.length === 0) {
    return { id: incoming.id, topic: incoming.topic, action: "UNCHANGED", incoming, existing };
  }

  return { id: incoming.id, topic: incoming.topic, action: "UPDATED", incoming, existing, changedFields };
}

function diffFile(filename: string, content: string, db: Database): FileDiff {
  const entries = parseEntries(content);
  const diffs: FactDiff[] = [];

  for (const entry of entries) {
    const incoming = entryToFact(entry, `.ave/gov/${filename}`);
    const existing = db.prepare("SELECT * FROM facts WHERE id = ?").get(incoming.id) as Fact | undefined;
    diffs.push(diffFact(incoming, existing));
  }

  return {
    filename,
    sourcePath: `.ave/gov/${filename}`,
    diffs,
    newCount: diffs.filter(d => d.action === "NEW").length,
    updatedCount: diffs.filter(d => d.action === "UPDATED").length,
    unchangedCount: diffs.filter(d => d.action === "UNCHANGED").length,
  };
}

// ---- pmdx Renderer ----

function renderFactDiff(d: FactDiff): string {
  const lines: string[] = [];
  lines.push(":::fact");
  lines.push(`id: ${d.id}`);
  lines.push(`topic: ${d.topic}`);
  lines.push(`action: ${d.action}`);

  if (d.action === "NEW") {
    lines.push(`date: ${d.incoming.date}`);
    lines.push(`scout: ${d.incoming.scout}`);
    lines.push(`decision: ${d.incoming.decision}`);
    lines.push(`stored: ${d.incoming.stored}`);
  }

  if (d.action === "UPDATED" && d.changedFields) {
    lines.push("changed:");
    for (const f of d.changedFields) {
      lines.push(`  ${f.field}: "${f.from}" → "${f.to}"`);
    }
  }

  lines.push(":::");
  return lines.join("\n");
}

function renderFileDiff(fd: FileDiff): string {
  if (fd.diffs.length === 0) return "";

  const lines: string[] = [];
  lines.push(":::file");
  lines.push(`source: ${fd.sourcePath}`);
  lines.push(`total: ${fd.diffs.length}`);
  lines.push(`new: ${fd.newCount}`);
  lines.push(`updated: ${fd.updatedCount}`);
  lines.push(`unchanged: ${fd.unchangedCount}`);
  lines.push(":::");

  for (const d of fd.diffs) {
    // Only emit UNCHANGED facts in verbose; always emit NEW and UPDATED
    if (d.action !== "UNCHANGED") {
      lines.push(renderFactDiff(d));
    }
  }

  return lines.join("\n");
}

function renderStableFacts(fileDiffs: FileDiff[]): string {
  const stable = fileDiffs.flatMap(fd =>
    fd.diffs.filter(d => d.action === "UNCHANGED").map(d => `  ${d.id} | ${d.topic}`)
  );
  if (stable.length === 0) return "";

  const lines = [":::stable"];
  lines.push("note: already in memo — no change on next cowork");
  lines.push(...stable);
  lines.push(":::");
  return lines.join("\n");
}

function renderPreview(fileDiffs: FileDiff[], sessionId: string): string {
  const totalNew = fileDiffs.reduce((s, f) => s + f.newCount, 0);
  const totalUpdated = fileDiffs.reduce((s, f) => s + f.updatedCount, 0);
  const totalUnchanged = fileDiffs.reduce((s, f) => s + f.unchangedCount, 0);

  const lines: string[] = [];

  // Header
  lines.push(":::action");
  lines.push("type: cowork-preview");
  lines.push("agent: claude");
  lines.push(`session: ${sessionId}`);
  lines.push(`new: ${totalNew}`);
  lines.push(`updated: ${totalUpdated}`);
  lines.push(`unchanged: ${totalUnchanged}`);
  lines.push(":::");

  // Agent instructions — what to do with this output
  lines.push(":::instructions");
  lines.push("NEW: incoming law — not yet in memo. Will be ingested on next `ave cowork`.");
  lines.push("UPDATED: field change pending. Review before applying. Will replace existing record on next `ave cowork`.");
  lines.push("stable: already in memo. These are the current active facts for this session.");
  lines.push("to apply: run `ave cowork`");
  lines.push("to discard: do not run `ave cowork`");
  lines.push(":::");

  // Per-file diff blocks (NEW and UPDATED only)
  for (const fd of fileDiffs) {
    const block = renderFileDiff(fd);
    if (block) lines.push(block);
  }

  // Stable facts — compact list so agent knows what's already enforced
  const stableBlock = renderStableFacts(fileDiffs);
  if (stableBlock) lines.push(stableBlock);

  return lines.join("\n");
}

// ---- Main ----

export function previewCowork(verbose = true): PreviewResult {
  const log = verbose ? console.log.bind(console) : () => {};
  const db = createMemo(DB_PATH);
  const govFiles = loadGovFiles();
  const sessionId = new Date().toISOString();

  const fileDiffs: FileDiff[] = [];

  for (const [filename, content] of govFiles) {
    const fd = diffFile(filename, content, db);
    if (fd.diffs.length > 0) fileDiffs.push(fd);
  }

  const totalNew = fileDiffs.reduce((s, f) => s + f.newCount, 0);
  const totalUpdated = fileDiffs.reduce((s, f) => s + f.updatedCount, 0);
  const totalUnchanged = fileDiffs.reduce((s, f) => s + f.unchangedCount, 0);

  const pmdx = renderPreview(fileDiffs, sessionId);

  // Store as action — sequential, append-only
  const actionId = logAction(db, {
    type: "cowork-preview",
    agent: "claude",
    payload: pmdx,
    session: sessionId,
  });

  if (verbose) {
    console.log(pmdx);
    console.log("");
    console.log(`action stored → id: ${actionId}`);
    console.log(`new: ${totalNew}  updated: ${totalUpdated}  unchanged: ${totalUnchanged}`);
  }

  return { files: fileDiffs, totalNew, totalUpdated, totalUnchanged, actionId, pmdx };
}
