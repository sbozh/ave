/**
 * Adapter interfaces — Strategy pattern for I/O.
 *
 * The store never touches I/O directly. Adapters are injected
 * at construction time and are fully substitutable (Liskov).
 *
 * PersistenceAdapter: save/load state snapshots.
 * TransportAdapter:   send/receive events across boundaries.
 *
 * Both are optional. A store with no adapters is a pure
 * in-memory event bus — valid for tests and ephemeral contexts.
 */

import type { AveEvent } from "./events";

// ─── State Snapshot ─────────────────────────────────────────────

/**
 * Serializable snapshot of the store's state.
 * What gets persisted. What gets hydrated on init.
 */
export interface StateSnapshot {
  activeTab: string | null;
  activePage?: string | null;
  sessions: import("./events").LcbSession[];
  apollo: import("./events").ApolloNotification[];
  sidebarOpen: boolean;
}

// ─── Persistence ────────────────────────────────────────────────

export interface PersistenceAdapter {
  /** Load the last saved snapshot. Returns null if nothing stored. */
  load(): Promise<StateSnapshot | null>;
  /** Save a snapshot. Called after every state mutation. */
  save(snapshot: StateSnapshot): Promise<void>;
}

// ─── Transport ──────────────────────────────────────────────────

export interface TransportAdapter {
  /** Send an event to the other side (Worker ↔ main, Node ↔ IPC). */
  send(event: AveEvent): void;
  /** Register a callback for events arriving from the other side. */
  onReceive(cb: (event: AveEvent) => void): void;
  /** Tear down the transport channel. */
  destroy(): void;
}

// ─── Null adapters (for tests / standalone) ─────────────────────

export class NullPersistence implements PersistenceAdapter {
  async load(): Promise<null> { return null; }
  async save(): Promise<void> {}
}

export class NullTransport implements TransportAdapter {
  send(): void {}
  onReceive(): void {}
  destroy(): void {}
}
