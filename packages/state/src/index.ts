/**
 * @ave/state — the Rome of AVE.
 *
 * Platform-agnostic event-driven pub/sub store.
 * Runs in Node, browser, WebWorker, Bun — anywhere JS runs.
 *
 * All roads lead here. Every app, every MCP tool, every Worker
 * talks through AveStore. No component talks to another directly.
 */

// Store
export { AveStore, activeIframeUrl } from "./store";
export type { AveState, ReadonlyAveState, AveStoreConfig } from "./store";

// Events
export type {
  AveEvent,
  AveEventType,
  EventLogEntry,
  LcbSession,
  ApolloNotification,
  SessionRegisterEvent,
  SessionRemoveEvent,
  SessionSelectEvent,
  SessionSyncEvent,
  ApolloNotifyEvent,
  ApolloDismissEvent,
  ApolloSyncEvent,
  SidebarToggleEvent,
  PageNavigateEvent,
} from "./events";

// Adapters
export type {
  PersistenceAdapter,
  TransportAdapter,
  StateSnapshot,
} from "./adapters";
export { NullPersistence, NullTransport } from "./adapters";
