/**
 * AveEvent — the command vocabulary of the empire.
 *
 * Every state change is an event. Events are:
 *   - Serializable (JSON-safe, no functions/symbols)
 *   - Replayable (event log can reconstruct any state)
 *   - Portable (cross Worker, Node, browser boundary)
 *
 * Naming: domain:verb (e.g. session:register, apollo:notify)
 */

// ─── Session events ─────────────────────────────────────────────

export interface LcbSession {
  session_id: string;
  session_name: string;
  lcb_port: number;
  /** LCB app name — which frontend this worktree uses (e.g. "see", "fight", "dashboard"). */
  provider: string;
  /** Iframe target URL for this LCB's frontend. */
  providerHost: string;
  registered_at: string;
}

export interface SessionRegisterEvent {
  type: "session:register";
  session: LcbSession;
}

export interface SessionRemoveEvent {
  type: "session:remove";
  sessionId: string;
}

export interface SessionSelectEvent {
  type: "session:select";
  sessionId: string | null;
}

export interface SessionSyncEvent {
  type: "session:sync";
  sessions: LcbSession[];
}

// ─── Apollo events ──────────────────────────────────────────────

export interface ApolloNotification {
  id: string;
  session_id: string;
  question: string;
  context: string | null;
  received_at: string;
}

export interface ApolloNotifyEvent {
  type: "apollo:notify";
  notification: ApolloNotification;
}

export interface ApolloDismissEvent {
  type: "apollo:dismiss";
  id: string;
}

export interface ApolloSyncEvent {
  type: "apollo:sync";
  notifications: ApolloNotification[];
}

// ─── UI events ──────────────────────────────────────────────────

export interface SidebarToggleEvent {
  type: "sidebar:toggle";
}

// ─── Page events ────────────────────────────────────────────────

export interface PageNavigateEvent {
  type: "page:navigate";
  pageId: string | null;
}

// ─── Union ──────────────────────────────────────────────────────

export type AveEvent =
  | SessionRegisterEvent
  | SessionRemoveEvent
  | SessionSelectEvent
  | SessionSyncEvent
  | ApolloNotifyEvent
  | ApolloDismissEvent
  | ApolloSyncEvent
  | SidebarToggleEvent
  | PageNavigateEvent;

export type AveEventType = AveEvent["type"];

// ─── Event log entry (for replay) ──────────────────────────────

export interface EventLogEntry {
  event: AveEvent;
  timestamp: number;
  seq: number;
}
