/**
 * AVE COWORK — Session Bootstrap
 *
 * Triggered by "ave cowork." — the period makes it law.
 *
 * Sequence:
 * 1. Read .ave/gov/ files in FRUMENTARIUS chain order
 * 2. SPECULATOR validates all entries
 * 3. Ingest facts into SQLite (@ave/memo)
 * 4. Detect mismatches against external context
 * 5. Assemble minimal governance context
 * 6. Report status
 */

import { readFileSync, readdirSync, existsSync } from "fs";
import { join, resolve } from "path";
import { parseEntries, validateFile, detectMismatches, entryToFact, type ValidationResult } from "./speculator";
import { createMemo, storeFact, getActive, logConflict, getConflicts, assembleContext, logSession, addContextPoint, resolveScope } from "@ave/memo";
import type { MemoContext } from "@ave/memo";

// ---- Config ----

const GOV_DIR = resolve(process.cwd(), ".ave/gov");
const DB_PATH = resolve(process.cwd(), ".ave/memo.db");

// FRUMENTARIUS chain order — this is law
const CHAIN_ORDER = [
  "FRUMENTARIUS.md",
  "ME.md",
  "CONTRACT.md",
  "HIERARCHY.md",
  "SPECULATOR.md",
  "REQUEST.md",
];

// ---- Loader ----

function loadGovFiles(): Map<string, string> {
  const files = new Map<string, string>();

  if (!existsSync(GOV_DIR)) {
    console.error(`FAILED: .ave/gov/ not found at ${GOV_DIR}`);
    process.exit(1);
  }

  // Load in chain order first
  for (const filename of CHAIN_ORDER) {
    const filepath = join(GOV_DIR, filename);
    if (existsSync(filepath)) {
      files.set(filename, readFileSync(filepath, "utf-8"));
    }
  }

  // Load any additional .md files
  const allMd = readdirSync(GOV_DIR).filter(f => f.endsWith(".md"));
  for (const filename of allMd) {
    if (!files.has(filename)) {
      files.set(filename, readFileSync(join(GOV_DIR, filename), "utf-8"));
    }
  }

  return files;
}

// ---- External Context Scanner ----

function loadExternalContext(): Record<string, string> {
  const sources: Record<string, string> = {};
  const root = process.cwd();

  // Scan known doc files that might contain stale assumptions
  const candidates = [
    "CLAUDE.md",
    "AVE-MASTER-PLAN.md",
    "README.md",
  ];

  for (const file of candidates) {
    const path = join(root, file);
    if (existsSync(path)) {
      sources[file] = readFileSync(path, "utf-8");
    }
  }

  return sources;
}

// ---- Main ----

export interface CoworkOptions {
  /** Print phase output to stdout. Default: true */
  verbose?: boolean;
  /** Stale tech to flag as conflicting (e.g. ["React", "Next.js"]) */
  oldTech?: string[];
  /** Replacement tech that law mandates (e.g. ["Solid.js", "bun"]) */
  newTech?: string[];
  /** External context file to scan for mismatches */
  inputFile?: string;
}

export interface CoworkResult {
  factsLoaded: number;
  activeFacts: number;
  mismatches: number;
  unresolvedConflicts: number;
  formatErrors: number;
  contextTokens: number;
  status: "OPERATIONAL" | "CONFLICTS" | "FORMAT_ERRORS" | "FAILED";
  /** Assembled context — ready for MCP injection. Contains active facts + unresolved conflicts. */
  context: MemoContext;
}

// ---- pmdx Context Block ----

/**
 * Machine-readable block emitted at the end of every cowork run.
 * The MCP hook parses this block and injects it as agent context.
 * Format: pmdx :::cowork-context ... :::
 */
function renderCoworkContext(
  status: CoworkResult["status"],
  context: MemoContext,
  validationErrors: Array<{ file: string; line: number; field: string; message: string }>,
): string {
  const lines: string[] = [];
  lines.push(":::cowork-context");
  lines.push(`status: ${status}`);
  lines.push(`facts: ${context.facts.length}`);
  lines.push(`token_estimate: ${context.token_estimate}`);
  lines.push("");

  if (context.facts.length > 0) {
    lines.push("active_decisions:");
    for (const f of context.facts) {
      lines.push(`  [${f.date}] ${f.topic} → ${f.decision}`);
    }
    lines.push("");
  }

  if (context.conflicts.length > 0) {
    lines.push("conflicts:");
    for (const c of context.conflicts) {
      lines.push(`  use ${c.expected}, not ${c.found}  (found in: ${c.source})`);
    }
    lines.push("");
    lines.push("directive: do not introduce conflicting tech. enforce active_decisions above.");
  } else if (status === "FORMAT_ERRORS" && validationErrors.length > 0) {
    lines.push("format_errors:");
    for (const e of validationErrors) {
      lines.push(`  ${e.file} L${e.line} [${e.field}]: ${e.message}`);
    }
    lines.push("");
    lines.push("directive: fix format errors. facts from invalid files are not trusted.");
  } else {
    lines.push("directive: proceed. active_decisions are law for this session.");
  }

  lines.push(":::");
  return lines.join("\n");
}

export function cowork(options: CoworkOptions = {}): CoworkResult {
  const { verbose = true, oldTech, newTech, inputFile } = options;
  const log = verbose ? console.log.bind(console) : () => {};

  log("");
  log("═══════════════════════════════════════════════");
  log("  AVE COWORK — Session Bootstrap");
  log("  Ave, Imperator. Morituri te salutant.");
  log("═══════════════════════════════════════════════");
  log("");

  // Phase 1: Load governance
  log("Phase 1: Governance chain...");
  const govFiles = loadGovFiles();
  for (const [name] of govFiles) {
    log(`  ✓ ${name}`);
  }
  log("");

  // Phase 2: SPECULATOR validation
  log("Phase 2: SPECULATOR validation...");
  const validationResults: ValidationResult[] = [];
  let totalEntries = 0;
  let totalErrors = 0;
  const allValidationErrors: Array<{ file: string; line: number; field: string; message: string }> = [];

  for (const [filename, content] of govFiles) {
    const result = validateFile(filename, content);
    validationResults.push(result);

    if (result.entries.length > 0) {
      totalEntries += result.entries.length;
      if (result.valid) {
        log(`  ✓ ${filename} — ${result.entries.length} entries, valid`);
      } else {
        totalErrors += result.errors.length;
        log(`  ✗ ${filename} — ${result.errors.length} errors:`);
        for (const err of result.errors) {
          log(`    L${err.line} [${err.field}]: ${err.message}`);
          allValidationErrors.push(err);
        }
      }
    }
  }
  if (totalEntries === 0) {
    log("  (no SPECULATOR-format entries found in non-SPECULATOR files)");
  }
  log("");

  // Phase 3: SQLite ingest
  log("Phase 3: Memo ingest...");
  const db = createMemo(DB_PATH);
  let factsLoaded = 0;

  for (const [filename, content] of govFiles) {
    const entries = parseEntries(content);
    for (const entry of entries) {
      const fact = entryToFact(entry, `.ave/gov/${filename}`);
      storeFact(db, fact);
      // Context points — idempotent, safe to re-run on every cowork
      addContextPoint(db, fact.id, "scope", resolveScope(fact.source_file));
      addContextPoint(db, fact.id, "source_file", fact.source_file);
      addContextPoint(db, fact.id, "type", "decision");
      factsLoaded++;
    }
  }

  const activeFacts = getActive(db);
  log(`  ✓ ${factsLoaded} facts ingested, ${activeFacts.length} active`);
  log(`  ✓ DB: ${DB_PATH}`);
  log("");

  // Phase 4: Mismatch detection
  log("Phase 4: Mismatch detection...");
  const externalContext = loadExternalContext();

  // --file: add external context doc to scan
  if (inputFile) {
    if (existsSync(inputFile)) {
      externalContext[inputFile] = readFileSync(inputFile, "utf-8");
      log(`  + Input file loaded: ${inputFile}`);
    } else {
      log(`  ✗ Input file not found: ${inputFile}`);
    }
  }

  const allEntries = Array.from(govFiles.values()).flatMap(c => parseEntries(c));
  const mismatches = detectMismatches(allEntries, externalContext);

  if (mismatches.length > 0) {
    log(`  ⚠ ${mismatches.length} auto-detected mismatch(es):`);
    for (const m of mismatches) {
      log(`    [${m.entryDate}] "${m.entryTopic}" says ${m.expected}, but "${m.source}" mentions ${m.found}`);
      const entry = allEntries.find(e => e.date === m.entryDate && e.topic === m.entryTopic);
      if (entry) {
        const fact = entryToFact(entry, "mismatch-scan");
        logConflict(db, {
          fact_id: fact.id,
          expected_value: m.expected,
          found_value: m.found,
          found_in: m.source,
        });
      }
    }
  } else {
    log("  ✓ No auto-detected mismatches");
  }

  // --old / --new: explicit conflict injection
  let injectedConflicts = 0;
  if (oldTech?.length && newTech?.length) {
    for (let i = 0; i < oldTech.length; i++) {
      const stale = oldTech[i].trim();
      const replacement = (newTech[i] ?? newTech[newTech.length - 1]).trim();
      logConflict(db, {
        fact_id: "CLI-INJECT",
        expected_value: replacement,
        found_value: stale,
        found_in: inputFile ?? "--old flag",
      });
      log(`  ⚠ Injected: "${stale}" → "${replacement}"`);
      injectedConflicts++;
    }
  }

  const totalMismatches = mismatches.length + injectedConflicts;
  log("");

  // Phase 5: Context assembly
  log("Phase 5: Context assembly...");
  const context = assembleContext(db, "ave cowork bootstrap");
  const unresolvedConflicts = getConflicts(db, true);

  log(`  ✓ Active decisions: ${context.facts.length}`);
  log(`  ✓ Unresolved conflicts: ${unresolvedConflicts.length}`);
  log(`  ✓ Token estimate: ~${context.token_estimate}`);
  log("");

  // Log session
  logSession(db, {
    facts_loaded: factsLoaded,
    conflicts_found: totalMismatches,
    context_tokens: context.token_estimate,
    note: "ave cowork bootstrap",
  });

  // Status
  let status: CoworkResult["status"] = "OPERATIONAL";
  if (totalErrors > 0) status = "FORMAT_ERRORS";
  else if (totalMismatches > 0) status = "CONFLICTS";

  log("═══════════════════════════════════════════════");
  log(`  STATUS: ${status}`);
  log(`  Facts: ${factsLoaded} loaded, ${activeFacts.length} active`);
  log(`  Conflicts: ${totalMismatches} detected`);
  log(`  Format: ${totalErrors} errors`);
  log(`  Context: ~${context.token_estimate} tokens`);
  log("═══════════════════════════════════════════════");
  log("");

  // Machine-readable block — parsed by MCP hook for context injection
  const contextBlock = renderCoworkContext(status, context, allValidationErrors);
  log(contextBlock);
  log("");

  return {
    factsLoaded,
    activeFacts: activeFacts.length,
    mismatches: totalMismatches,
    unresolvedConflicts: unresolvedConflicts.length,
    formatErrors: totalErrors,
    contextTokens: context.token_estimate,
    status,
    context,
  };
}
