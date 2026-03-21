/**
 * @ave/memo — SQLite context memory
 * Append-only institutional memory of the empire.
 * Built on bun:sqlite.
 *
 * storeFact          — write a scouted fact to DB
 * queryFacts         — search by status, keyword, or date range
 * allFacts           — dump everything (admin/debug)
 * getActive          — only ACTIVE facts (for context assembly)
 * addContextPoint    — attach a key/value attribute to a fact
 * getContextPoints   — all context points for a fact
 * getFactWithContext — fact + its context points
 * queryByFile        — facts sourced from a given file path
 * queryByScope       — facts tagged with a scope context point
 * queryByKeyword     — facts tagged with a keyword context point
 * resolveScope       — maps a file path to its canonical scope string
 * logConflict        — record a mismatch between fact and external source
 * getConflicts       — unresolved mismatches
 * assembleContext    — minimal token-efficient context object for AI calls
 * logAction          — append an action record (sequential, never blocked)
 * getActions         — query action log by type / agent / session
 */

import { Database } from "bun:sqlite";

export const MEMO_VERSION = "0.0.1";

// ---- Types ----

export type FactStatus = "ACTIVE" | "SUPERSEDED" | "REVOKED" | "TRANSIENT";

export interface Fact {
  id: string;
  date: string;
  topic: string;
  scout: string;
  finding: string;
  decision: string;
  stored: string;
  status: FactStatus;
  source_file: string;
  supersedes?: string;
  source_fingerprint?: string;
  /** Start line of this entry in source_file (1-based). Null for programmatic facts. */
  source_line?: number | null;
  /** End line of this entry in source_file (1-based, inclusive). */
  source_line_end?: number | null;
  created_at?: string;
}

export interface LineLink {
  /** Editor-native: `path/to/file:L14-L19` or `path/to/file:L14` */
  file?: string;
  /** DB anchor: `memo://S-abc` */
  db: string;
}

/**
 * Build dual line links for a fact.
 * file: source file + line range (omitted for cli:add or missing source_line)
 * db:   memo://id always present
 */
export function lineLink(fact: Fact): LineLink {
  const db = `memo://${fact.id}`;
  const hasFile = fact.source_file && !fact.source_file.startsWith("cli:");
  if (!hasFile || fact.source_line == null) return { db };

  const end = fact.source_line_end ?? fact.source_line;
  const range = end !== fact.source_line ? `L${fact.source_line}-L${end}` : `L${fact.source_line}`;
  return { file: `${fact.source_file}:${range}`, db };
}

export interface Conflict {
  id?: number;
  fact_id: string;
  expected_value: string;
  found_value: string;
  found_in: string;
  resolved: boolean;
  resolved_by?: string;
  created_at?: string;
}

export interface SessionLog {
  id?: number;
  started_at: string;
  facts_loaded: number;
  conflicts_found: number;
  context_tokens: number;
  note: string;
}

export interface MemoContext {
  facts: Array<{ id: string; topic: string; decision: string; date: string }>;
  conflicts: Array<{ fact_id: string; expected: string; found: string; source: string }>;
  session_note: string;
  token_estimate: number;
}

export interface Action {
  id?: number;
  type: string;
  agent: string | null;
  payload: string;
  session: string | null;
  created_at?: string;
}

export interface ContextPoint {
  id?: number;
  fact_id: string;
  key: string;
  value: string;
}

// ---- Schema ----

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS facts (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    topic TEXT NOT NULL,
    scout TEXT NOT NULL,
    finding TEXT NOT NULL,
    decision TEXT NOT NULL,
    stored TEXT NOT NULL DEFAULT 'transient',
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    source_file TEXT NOT NULL,
    supersedes TEXT,
    source_fingerprint TEXT,
    source_line INTEGER,
    source_line_end INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS conflicts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fact_id TEXT NOT NULL,
    expected_value TEXT NOT NULL,
    found_value TEXT NOT NULL,
    found_in TEXT NOT NULL,
    resolved INTEGER NOT NULL DEFAULT 0,
    resolved_by TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (fact_id) REFERENCES facts(id)
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at TEXT NOT NULL DEFAULT (datetime('now')),
    facts_loaded INTEGER NOT NULL DEFAULT 0,
    conflicts_found INTEGER NOT NULL DEFAULT 0,
    context_tokens INTEGER NOT NULL DEFAULT 0,
    note TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS context_points (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fact_id TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    UNIQUE(fact_id, key, value)
  );

  CREATE TABLE IF NOT EXISTS actions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    agent TEXT,
    payload TEXT NOT NULL,
    session TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_facts_status ON facts(status);
  CREATE INDEX IF NOT EXISTS idx_facts_date ON facts(date);
  CREATE INDEX IF NOT EXISTS idx_facts_source_file ON facts(source_file);
  CREATE INDEX IF NOT EXISTS idx_conflicts_resolved ON conflicts(resolved);
  CREATE INDEX IF NOT EXISTS idx_context_points_fact ON context_points(fact_id);
  CREATE INDEX IF NOT EXISTS idx_context_points_key ON context_points(key);
  CREATE INDEX IF NOT EXISTS idx_actions_type ON actions(type);
  CREATE INDEX IF NOT EXISTS idx_actions_created ON actions(created_at);
`;

// ---- Init ----

export function createMemo(dbPath: string): Database {
  const db = new Database(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

/**
 * Migrate existing databases forward.
 * Uses PRAGMA table_info to detect missing columns, then ALTER TABLE ADD COLUMN.
 * Safe for both fresh and existing databases — SQLite fills NULL for new rows.
 */
function migrate(db: Database): void {
  const factCols = db.prepare("PRAGMA table_info(facts)").all() as { name: string }[];
  const factColNames = new Set(factCols.map((c) => c.name));

  if (!factColNames.has("source_fingerprint")) {
    db.exec("ALTER TABLE facts ADD COLUMN source_fingerprint TEXT");
  }
  if (!factColNames.has("source_line")) {
    db.exec("ALTER TABLE facts ADD COLUMN source_line INTEGER");
  }
  if (!factColNames.has("source_line_end")) {
    db.exec("ALTER TABLE facts ADD COLUMN source_line_end INTEGER");
  }

  // Ensure all indexes exist (safe to re-run)
  db.exec("CREATE INDEX IF NOT EXISTS idx_facts_source_file ON facts(source_file)");
  db.exec("CREATE INDEX IF NOT EXISTS idx_context_points_fact ON context_points(fact_id)");
  db.exec("CREATE INDEX IF NOT EXISTS idx_context_points_key ON context_points(key)");
  db.exec("CREATE INDEX IF NOT EXISTS idx_actions_type ON actions(type)");
  db.exec("CREATE INDEX IF NOT EXISTS idx_actions_created ON actions(created_at)");
}

// ---- Fact Operations ----

export function storeFact(db: Database, fact: Fact): void {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO facts (id, date, topic, scout, finding, decision, stored, status, source_file, supersedes, source_fingerprint, source_line, source_line_end)
    VALUES ($id, $date, $topic, $scout, $finding, $decision, $stored, $status, $source_file, $supersedes, $source_fingerprint, $source_line, $source_line_end)
  `);
  stmt.run({
    $id: fact.id,
    $date: fact.date,
    $topic: fact.topic,
    $scout: fact.scout,
    $finding: fact.finding,
    $decision: fact.decision,
    $stored: fact.stored,
    $status: fact.status,
    $source_file: fact.source_file,
    $supersedes: fact.supersedes ?? null,
    $source_fingerprint: fact.source_fingerprint ?? null,
    $source_line: fact.source_line ?? null,
    $source_line_end: fact.source_line_end ?? null,
  });
}

export function queryFacts(db: Database, opts: {
  scope?: string;
  keyword?: string;
  status?: FactStatus;
  since?: string;
  until?: string;
}): Fact[] {
  let sql = "SELECT * FROM facts WHERE 1=1";
  const params: Record<string, string> = {};

  if (opts.status) {
    sql += " AND status = $status";
    params.$status = opts.status;
  }
  if (opts.keyword) {
    sql += " AND (topic LIKE $kw OR finding LIKE $kw OR decision LIKE $kw)";
    params.$kw = `%${opts.keyword}%`;
  }
  if (opts.since) {
    sql += " AND date >= $since";
    params.$since = opts.since;
  }
  if (opts.until) {
    sql += " AND date <= $until";
    params.$until = opts.until;
  }

  sql += " ORDER BY date ASC";
  return db.prepare(sql).all(params) as Fact[];
}

export function allFacts(db: Database): Fact[] {
  return db.prepare("SELECT * FROM facts ORDER BY date ASC").all() as Fact[];
}

export function getActive(db: Database): Fact[] {
  return db.prepare("SELECT * FROM facts WHERE status = 'ACTIVE' ORDER BY date ASC").all() as Fact[];
}

// ---- Context Point Operations ----

/**
 * Attach a key/value attribute to a fact.
 * Idempotent — duplicate (fact_id, key, value) triples are silently ignored.
 */
export function addContextPoint(db: Database, factId: string, key: string, value: string): void {
  db.prepare(
    "INSERT OR IGNORE INTO context_points (fact_id, key, value) VALUES (?, ?, ?)"
  ).run(factId, key, value);
}

export function getContextPoints(db: Database, factId: string): ContextPoint[] {
  return db.prepare(
    "SELECT * FROM context_points WHERE fact_id = ? ORDER BY key ASC"
  ).all(factId) as ContextPoint[];
}

export function getFactWithContext(
  db: Database,
  factId: string,
): { fact: Fact; points: ContextPoint[] } | null {
  const fact = db.prepare("SELECT * FROM facts WHERE id = ?").get(factId) as Fact | null;
  if (!fact) return null;
  return { fact, points: getContextPoints(db, factId) };
}

/**
 * Facts sourced from a given file path (matches against source_file column).
 */
export function queryByFile(db: Database, filePath: string): Fact[] {
  return db.prepare(
    "SELECT * FROM facts WHERE source_file LIKE ? ORDER BY date ASC"
  ).all(`%${filePath}%`) as Fact[];
}

/**
 * Facts tagged with a scope context point.
 * Scopes: "gov", "orders", "packages/ave", "marc", etc.
 */
export function queryByScope(db: Database, scope: string): Fact[] {
  const rows = db.prepare(
    "SELECT DISTINCT fact_id FROM context_points WHERE key = 'scope' AND value LIKE ?"
  ).all(`%${scope}%`) as { fact_id: string }[];

  if (rows.length === 0) return [];

  const placeholders = rows.map(() => "?").join(",");
  return db.prepare(
    `SELECT * FROM facts WHERE id IN (${placeholders}) ORDER BY date ASC`
  ).all(...rows.map(r => r.fact_id)) as Fact[];
}

/**
 * Facts tagged with a keyword context point (must, should, may, etc.).
 */
export function queryByKeyword(db: Database, keyword: string): Fact[] {
  const rows = db.prepare(
    "SELECT DISTINCT fact_id FROM context_points WHERE key = 'keyword' AND value = ?"
  ).all(keyword) as { fact_id: string }[];

  if (rows.length === 0) return [];

  const placeholders = rows.map(() => "?").join(",");
  return db.prepare(
    `SELECT * FROM facts WHERE id IN (${placeholders}) ORDER BY date ASC`
  ).all(...rows.map(r => r.fact_id)) as Fact[];
}

/**
 * Map a file path to its canonical scope string.
 *
 *   .ave/gov/orders/YES.md    → "orders"
 *   .ave/gov/SPECULATOR.md    → "gov"
 *   avatars/marc/ME.md        → "marc"
 *   packages/ave/src/...      → "packages/ave"
 *   anything else             → "root"
 */
export function resolveScope(filePath: string): string {
  const clean = filePath.replace(/^\.?\//, "");
  const parts = clean.split("/");

  if (parts[0] === ".ave" && parts[1] === "gov" && parts[2] === "orders") return "orders";
  if (parts[0] === ".ave" && parts[1] === "gov") return "gov";
  if (parts[0] === "avatars" && parts.length >= 2) return parts[1];
  if (parts[0] === "packages" && parts.length >= 2) return `packages/${parts[1]}`;
  return "root";
}

// ---- Conflict Operations ----

export function logConflict(db: Database, conflict: Omit<Conflict, "id" | "resolved" | "created_at">): void {
  db.prepare(`
    INSERT INTO conflicts (fact_id, expected_value, found_value, found_in)
    VALUES ($fact_id, $expected_value, $found_value, $found_in)
  `).run({
    $fact_id: conflict.fact_id,
    $expected_value: conflict.expected_value,
    $found_value: conflict.found_value,
    $found_in: conflict.found_in,
  });
}

export function getConflicts(db: Database, unresolvedOnly = true): Conflict[] {
  const sql = unresolvedOnly
    ? "SELECT * FROM conflicts WHERE resolved = 0 ORDER BY created_at DESC"
    : "SELECT * FROM conflicts ORDER BY created_at DESC";
  return db.prepare(sql).all() as Conflict[];
}

export function resolveConflict(db: Database, conflictId: number, resolvedBy: string): void {
  db.prepare("UPDATE conflicts SET resolved = 1, resolved_by = $by WHERE id = $id").run({
    $by: resolvedBy,
    $id: conflictId,
  });
}

// ---- Session Operations ----

export function logSession(db: Database, session: Omit<SessionLog, "id" | "started_at">): number {
  const result = db.prepare(`
    INSERT INTO sessions (facts_loaded, conflicts_found, context_tokens, note)
    VALUES ($facts, $conflicts, $tokens, $note)
  `).run({
    $facts: session.facts_loaded,
    $conflicts: session.conflicts_found,
    $tokens: session.context_tokens,
    $note: session.note,
  });
  return Number(result.lastInsertRowid);
}

// ---- Context Assembly ----

export function assembleContext(db: Database, sessionNote: string, keyword?: string): MemoContext {
  const facts = keyword
    ? queryFacts(db, { status: "ACTIVE", keyword })
    : getActive(db);

  const conflicts = getConflicts(db, true);

  const contextFacts = facts.map(f => ({
    id: f.id,
    topic: f.topic,
    decision: f.decision,
    date: f.date,
  }));

  const contextConflicts = conflicts.map(c => ({
    fact_id: c.fact_id,
    expected: c.expected_value,
    found: c.found_value,
    source: c.found_in,
  }));

  const json = JSON.stringify({ facts: contextFacts, conflicts: contextConflicts, note: sessionNote });
  const tokenEstimate = Math.ceil(json.length / 4);

  return {
    facts: contextFacts,
    conflicts: contextConflicts,
    session_note: sessionNote,
    token_estimate: tokenEstimate,
  };
}

// ---- Action Operations ----

/**
 * Append an action record. Actions are sequential and append-only.
 * Simultaneous actions get the same created_at but unique autoincrement ids.
 * Conflict resolution is a future concern — storage is never blocked.
 */
export function logAction(db: Database, action: Omit<Action, "id" | "created_at">): number {
  const result = db.prepare(`
    INSERT INTO actions (type, agent, payload, session)
    VALUES ($type, $agent, $payload, $session)
  `).run({
    $type: action.type,
    $agent: action.agent,
    $payload: action.payload,
    $session: action.session,
  });
  return Number(result.lastInsertRowid);
}

export function getActions(db: Database, opts: {
  type?: string;
  agent?: string;
  session?: string;
  limit?: number;
} = {}): Action[] {
  let sql = "SELECT * FROM actions WHERE 1=1";
  const params: Record<string, string | number> = {};

  if (opts.type) {
    sql += " AND type = $type";
    params.$type = opts.type;
  }
  if (opts.agent) {
    sql += " AND agent = $agent";
    params.$agent = opts.agent;
  }
  if (opts.session) {
    sql += " AND session = $session";
    params.$session = opts.session;
  }

  sql += " ORDER BY id ASC";

  if (opts.limit) {
    sql += " LIMIT $limit";
    params.$limit = opts.limit;
  }

  return db.prepare(sql).all(params) as Action[];
}
