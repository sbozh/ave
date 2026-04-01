/**
 * AVE MCP — session SQLite database
 *
 * Each session gets its own DB at .ave/dbs/{SESSION_NAME}/session.db
 * Follows @ave/memo patterns: WAL mode, named params, append-only events.
 */

import { Database } from "bun:sqlite";
import { mkdirSync, readdirSync, existsSync } from "fs";
import { join } from "path";
import type { SessionRow, SessionEventRow, PhaseRow, SessionStatus } from "./types";

// ---- Schema ----

const SESSION_SCHEMA = `
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tab_port INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    closed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS phases (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    name TEXT NOT NULL,
    owner TEXT,
    chapter TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (session_id) REFERENCES sessions(id)
  );

  CREATE TABLE IF NOT EXISTS session_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    phase_id TEXT,
    type TEXT NOT NULL,
    status TEXT NOT NULL,
    summary TEXT NOT NULL,
    context_used INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (session_id) REFERENCES sessions(id),
    FOREIGN KEY (phase_id) REFERENCES phases(id)
  );

  CREATE INDEX IF NOT EXISTS idx_events_session ON session_events(session_id);
  CREATE INDEX IF NOT EXISTS idx_events_type ON session_events(type);
  CREATE INDEX IF NOT EXISTS idx_phases_session ON phases(session_id);
`;

// ---- Init ----

/**
 * Create or open a session database.
 * Ensures the parent directory exists, sets WAL mode, runs schema.
 */
export function createSessionDb(dbPath: string): Database {
  const dir = dbPath.substring(0, dbPath.lastIndexOf("/"));
  mkdirSync(dir, { recursive: true });

  const db = new Database(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec(SESSION_SCHEMA);
  return db;
}

/**
 * Resolve the DB path for a session name.
 * .ave/dbs/{session_name}/session.db
 */
export function sessionDbPath(projectRoot: string, sessionName: string): string {
  const safeName = sessionName.replace(/[^a-zA-Z0-9_-]/g, "_");
  return join(projectRoot, ".ave", "dbs", safeName, "session.db");
}

// ---- Session Operations ----

export function insertSession(
  db: Database,
  id: string,
  name: string,
  tabPort: number,
): void {
  db.prepare(`
    INSERT INTO sessions (id, name, tab_port, status)
    VALUES ($id, $name, $tab_port, 'open')
  `).run({
    $id: id,
    $name: name,
    $tab_port: tabPort,
  });
}

export function getSession(db: Database, id: string): SessionRow | null {
  return db.prepare("SELECT * FROM sessions WHERE id = ?").get(id) as SessionRow | null;
}

export function closeSession(db: Database, id: string): void {
  db.prepare(`
    UPDATE sessions SET status = 'closed', closed_at = datetime('now')
    WHERE id = $id
  `).run({ $id: id });
}

// ---- Event Operations ----

export function insertEvent(
  db: Database,
  event: Omit<SessionEventRow, "id" | "created_at">,
): number {
  const result = db.prepare(`
    INSERT INTO session_events (session_id, phase_id, type, status, summary, context_used)
    VALUES ($session_id, $phase_id, $type, $status, $summary, $context_used)
  `).run({
    $session_id: event.session_id,
    $phase_id: event.phase_id ?? null,
    $type: event.type,
    $status: event.status,
    $summary: event.summary,
    $context_used: event.context_used ?? null,
  });
  return Number(result.lastInsertRowid);
}

export function getEvents(
  db: Database,
  sessionId: string,
  opts: { type?: string; limit?: number } = {},
): SessionEventRow[] {
  let sql = "SELECT * FROM session_events WHERE session_id = $sid";
  const params: Record<string, string | number> = { $sid: sessionId };

  if (opts.type) {
    sql += " AND type = $type";
    params.$type = opts.type;
  }

  sql += " ORDER BY id ASC";

  if (opts.limit) {
    sql += " LIMIT $limit";
    params.$limit = opts.limit;
  }

  return db.prepare(sql).all(params) as SessionEventRow[];
}

export function getLatestEvent(db: Database, sessionId: string): SessionEventRow | null {
  return db.prepare(
    "SELECT * FROM session_events WHERE session_id = ? ORDER BY id DESC LIMIT 1"
  ).get(sessionId) as SessionEventRow | null;
}

// ---- Phase Operations ----

export function insertPhase(
  db: Database,
  phase: Omit<PhaseRow, "created_at">,
): void {
  db.prepare(`
    INSERT INTO phases (id, session_id, name, owner, chapter, status)
    VALUES ($id, $session_id, $name, $owner, $chapter, $status)
  `).run({
    $id: phase.id,
    $session_id: phase.session_id,
    $name: phase.name,
    $owner: phase.owner ?? null,
    $chapter: phase.chapter ?? null,
    $status: phase.status,
  });
}

export function getPhases(db: Database, sessionId: string): PhaseRow[] {
  return db.prepare(
    "SELECT * FROM phases WHERE session_id = ? ORDER BY created_at ASC"
  ).all(sessionId) as PhaseRow[];
}

// ---- Interrupt Detection ----

/**
 * Scan .ave/dbs/ for sessions that were never closed.
 * For each, insert an "interrupted" event and mark the session closed.
 * Returns the list of interrupted session names.
 */
export function findInterruptedSessions(projectRoot: string): string[] {
  const dbsDir = join(projectRoot, ".ave", "dbs");
  if (!existsSync(dbsDir)) return [];

  const interrupted: string[] = [];

  for (const entry of readdirSync(dbsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;

    const dbFile = join(dbsDir, entry.name, "session.db");
    if (!existsSync(dbFile)) continue;

    const db = new Database(dbFile);
    db.exec("PRAGMA journal_mode = WAL;");

    const openSessions = db.prepare(
      "SELECT * FROM sessions WHERE status = 'open'"
    ).all() as SessionRow[];

    for (const session of openSessions) {
      insertEvent(db, {
        session_id: session.id,
        phase_id: null,
        type: "interrupted",
        status: "blocked",
        summary: "Session was interrupted (no ave_close received)",
        context_used: null,
      });
      closeSession(db, session.id);
      interrupted.push(session.name);
    }

    db.close();
  }

  return interrupted;
}
