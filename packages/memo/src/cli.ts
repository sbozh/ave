/**
 * @ave/memo — CLI
 *
 * memo owns its commands. ave delegates to this module via program.addCommand().
 * All output is pmdx AST → rendered by --ui target.
 *
 * ave memo list [entity] [query]   — list facts / conflicts / actions
 * ave memo get <id>                — full record + context points
 * ave memo add <statement>         — store a direct assertion
 * ave memo scope <scope>           — all facts for a scope
 *
 * Global flags (all commands):
 *   --ui terminal   human-readable pmdx text (default)
 *   --ui json       TypeBox-validated AST as JSON
 *   --ui claude     minimal token-efficient agent context
 */

import { Command } from "commander";
import { resolve } from "path";
import {
  createMemo,
  queryFacts,
  queryByScope,
  queryByFile,
  getFactWithContext,
  storeFact,
  addContextPoint,
  resolveScope,
  getConflicts,
  getActions,
  lineLink,
  type Fact,
  type Action,
  type Conflict,
} from "./index";
import { block, doc, render, type PmdxDocument, type UiTarget } from "@ave/pmdx";

const DB_PATH = resolve(process.cwd(), ".ave/memo.db");

function openDb() {
  return createMemo(DB_PATH);
}

function hashStatement(str: string): string {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36).slice(0, 4).padStart(4, "0");
}

function output(document: PmdxDocument, ui: UiTarget): void {
  console.log(render(document, ui));
}

// ---- Fact → PmdxBlock ----

function factToBlock(f: Fact): ReturnType<typeof block> {
  const links = lineLink(f);
  return block("fact", {
    id:          f.id,
    date:        f.date,
    topic:       f.topic,
    scout:       f.scout,
    finding:     f.finding,
    decision:    f.decision,
    status:      f.status,
    scope:       resolveScope(f.source_file),
    link_file:   links.file,
    link_db:     links.db,
  }, { source_line: f.source_line ?? undefined });
}

function conflictToBlock(c: Conflict): ReturnType<typeof block> {
  return block("conflict", {
    id:       String(c.id ?? ""),
    state:    c.resolved ? "resolved" : "UNRESOLVED",
    use:      c.expected_value,
    not:      c.found_value,
    found_in: c.found_in,
  });
}

function actionToBlock(a: Action): ReturnType<typeof block> {
  return block("action", {
    id:         String(a.id ?? ""),
    type:       a.type,
    agent:      a.agent ?? "—",
    session:    a.session ?? "",
    created_at: a.created_at ?? "",
  });
}

// ---- Command ----

export const memoCommand = new Command("memo")
  .description("Query and write to the empire's memory.")
  .addHelpText("after", `
  --ui terminal   pmdx text (default)
  --ui json       TypeBox-validated AST as JSON
  --ui claude     minimal agent context format`);

// ── ave memo list [entity] [query] ──────────────────────────────────────────

memoCommand
  .command("list [entity] [query]")
  .description("List memo entries. Entity: facts (default), conflicts, actions.")
  .option("--scope <scope>",   "Filter facts by scope context point")
  .option("--status <status>", "Filter by status: ACTIVE, TRANSIENT, SUPERSEDED, REVOKED")
  .option("--file <file>",     "Filter facts by source file path")
  .option("--ui <target>",     "Output target: terminal | json | claude", "terminal")
  .action((entity = "facts", query: string | undefined, opts) => {
    const mem = openDb();
    const ui  = opts.ui as UiTarget;

    if (entity === "facts") {
      let facts: Fact[];
      if (opts.file)        facts = queryByFile(mem, opts.file);
      else if (opts.scope)  facts = queryByScope(mem, opts.scope);
      else if (query)       facts = queryFacts(mem, { keyword: query, status: opts.status as any });
      else                  facts = queryFacts(mem, { status: (opts.status as any) ?? "ACTIVE" });

      if (facts.length === 0) {
        output(doc(block("error", { message: "no facts found" })), ui);
        return;
      }
      output(doc(...facts.map(factToBlock)), ui);

    } else if (entity === "conflicts") {
      const conflicts = getConflicts(mem, false);
      if (conflicts.length === 0) {
        output(doc(block("error", { message: "no conflicts" })), ui);
        return;
      }
      output(doc(...conflicts.map(conflictToBlock)), ui);

    } else if (entity === "actions") {
      const limit   = query ? parseInt(query, 10) : 20;
      const actions = getActions(mem, { limit });
      if (actions.length === 0) {
        output(doc(block("error", { message: "no actions" })), ui);
        return;
      }
      output(doc(...actions.map(actionToBlock)), ui);

    } else {
      output(doc(block("error", { message: `unknown entity: ${entity}. Use: facts, conflicts, actions` })), ui);
    }
  });

// ── ave memo get <id> ────────────────────────────────────────────────────────

memoCommand
  .command("get <id>")
  .description("Full fact record + all context points.")
  .option("--ui <target>", "Output target: terminal | json | claude", "terminal")
  .action((id, opts) => {
    const mem = openDb();
    const ui  = opts.ui as UiTarget;
    const result = getFactWithContext(mem, id);

    if (!result) {
      output(doc(block("error", { message: `not found: ${id}` })), ui);
      process.exit(1);
    }

    const { fact: f, points } = result;
    const links = lineLink(f);

    const b = block("fact", {
      id:          f.id,
      date:        f.date,
      topic:       f.topic,
      scout:       f.scout,
      finding:     f.finding,
      decision:    f.decision,
      stored:      f.stored,
      status:      f.status,
      source:      f.source_file,
      link_file:   links.file,
      link_db:     links.db,
      ...Object.fromEntries(points.map(p => [`ctx_${p.key}`, p.value])),
    }, { source_line: f.source_line ?? undefined });

    output(doc(b), ui);
  });

// ── ave memo add <statement> ─────────────────────────────────────────────────

memoCommand
  .command("add <statement>")
  .description("Store a direct assertion in memo.")
  .option("--scope <scope>",     "Scope context point (e.g. orders, packages/ave)")
  .option("--context <context>", "Source file path or descriptive string")
  .option("--text",              "Validate statement as pmdx format before storing")
  .option("--ui <target>",       "Output target: terminal | json | claude", "terminal")
  .action((statement: string, opts) => {
    if (opts.text && !statement.includes(":::")) {
      const errDoc = doc(block("error", { message: "--text requires pmdx format (must contain ::: blocks)" }));
      output(errDoc, opts.ui as UiTarget);
      process.exit(1);
    }

    const mem        = openDb();
    const today      = new Date().toISOString().slice(0, 10);
    const topic      = statement.replace(/\n/g, " ").slice(0, 60);
    const id         = `M-${hashStatement(today + statement)}`;
    const sourceFile = opts.context ?? "cli:add";

    storeFact(mem, {
      id, date: today, topic,
      scout: "cli", finding: statement, decision: statement,
      stored: "memo.db", status: "ACTIVE", source_file: sourceFile,
    });

    addContextPoint(mem, id, "type",         "assertion");
    addContextPoint(mem, id, "source_file",  sourceFile);
    addContextPoint(mem, id, "scope",        opts.scope ?? resolveScope(sourceFile));
    if (opts.text) addContextPoint(mem, id, "pmdx_validated", "true");

    const links = lineLink({ id, source_file: sourceFile } as any);
    output(doc(block("action", {
      type:    "add",
      id,
      topic,
      scope:   opts.scope ?? resolveScope(sourceFile),
      link_db: links.db,
    })), opts.ui as UiTarget);
  });

// ── ave memo scope <scope> ───────────────────────────────────────────────────

memoCommand
  .command("scope <scope>")
  .description("All facts for a given scope: gov, orders, packages/ave, <avatar>")
  .option("--ui <target>", "Output target: terminal | json | claude", "terminal")
  .action((scope, opts) => {
    const mem   = openDb();
    const facts = queryByScope(mem, scope);
    const ui    = opts.ui as UiTarget;

    if (facts.length === 0) {
      output(doc(block("error", { message: `no facts for scope: ${scope}` })), ui);
      return;
    }
    output(doc(...facts.map(factToBlock)), ui);
  });
