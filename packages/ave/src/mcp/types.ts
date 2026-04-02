/**
 * AVE MCP — shared types
 *
 * Session, Phase, Event rows + MCP tool input shapes.
 */

// ---- DB Row Types ----

export interface SessionRow {
  id: string;
  name: string;
  tab_port: number;
  status: "open" | "closed";
  created_at: string;
  closed_at: string | null;
}

export interface PhaseRow {
  id: string;
  session_id: string;
  name: string;
  owner: string | null;
  chapter: string | null;
  status: string;
  created_at: string;
}

export type EventType = "init" | "update" | "close" | "interrupted" | "lcb_spawn" | "oktavian" | "apollo" | "meanwhile";
export type SessionStatus = "working" | "waiting" | "done" | "blocked";

export interface SessionEventRow {
  id?: number;
  session_id: string;
  phase_id: string | null;
  type: EventType;
  status: SessionStatus;
  summary: string;
  context_used: number | null;
  created_at?: string;
}

// ---- MCP Tool Inputs ----

export interface AveInitInput {
  session_id: string;
  session_name: string;
  tab_port: number;
}

export interface AveUpdateInput {
  session_id: string;
  status: SessionStatus;
  summary: string;
  context_used?: number | null;
}

export interface AveCloseInput {
  session_id: string;
}

// ---- Runtime State ----

export interface ActiveSession {
  id: string;
  name: string;
  tabPort: number;
  provider: string;
  providerHost: string;
  /** Governance role — Roman title or freestyle avatar name. Undefined = peregrini (system default). Set during first phase. */
  role?: string;
  pid?: number;
  db: import("bun:sqlite").Database;
  server?: ReturnType<typeof import("bun").serve>;
}

// ---- CSP Types ----

export interface LcbSession {
  session_id: string;
  session_name: string;
  worktree_path: string;
  lcb_port: number;
  ave_host: string;
  vite_process: import("child_process").ChildProcess | null;
  registered: boolean;
}

export interface CspAction {
  name: string;
  description: string;
  scope: "main" | "lcb";
  handler: string;
}

export interface AveClaudeInput {
  session_name: string;
  worktree_path: string;
  ave_host: string;
}

export interface MeanwhileQuestion {
  id: string;
  session_id: string;
  question: string;
  answer: string | null;
  resolved: boolean;
  created_at: string;
}
