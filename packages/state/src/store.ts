/**
 * AveStore — the Mediator.
 *
 * All roads lead to Rome. Every component, every runtime, every
 * Worker talks through this single store. No component talks to
 * another directly.
 *
 * Patterns:
 *   - Mediator (GoF):  all communication flows through dispatch()
 *   - Observer (GoF):  subscribe() for reactive notifications
 *   - Command (GoF):   events are serializable, replayable commands
 *   - Strategy (GoF):  persistence + transport are injected adapters
 *
 * SOLID:
 *   - SRP:  store = state + events. No I/O, no DOM, no network.
 *   - OCP:  new event types extend AveEvent union, no store changes.
 *   - LSP:  any PersistenceAdapter / TransportAdapter is substitutable.
 *   - ISP:  consumers see ReadonlyAveState + dispatch(). Only store sees mutate().
 *   - DIP:  store depends on adapter interfaces, never on implementations.
 *
 * Platform: runs in Node, browser main thread, WebWorker, Bun — anywhere
 * with a JS runtime. Zero platform dependencies.
 */

import type {
  AveEvent,
  AveEventType,
  EventLogEntry,
  LcbSession,
  ApolloNotification,
} from "./events";
import type {
  PersistenceAdapter,
  TransportAdapter,
  StateSnapshot,
} from "./adapters";
import { NullPersistence, NullTransport } from "./adapters";

// ─── State shape ────────────────────────────────────────────────

export interface AveState {
  /** Currently selected tab — null = root (oKtavian scroll app). */
  activeTab: string | null;
  /** Currently active page — null = greeting, string = page ID (e.g. "glossarium"). */
  activePage: string | null;
  /** Registered LCB sessions. Each carries its own `see` URL. */
  sessions: LcbSession[];
  apollo: ApolloNotification[];
  sidebarOpen: boolean;
}

/** Derived: iframe URL for the active tab. Not stored — computed from activeTab + session.see. */
export function activeIframeUrl(state: ReadonlyAveState): string | null {
  if (!state.activeTab) return null;
  const session = state.sessions.find(s => s.session_id === state.activeTab);
  return session?.providerHost ?? null;
}

/** Readonly projection for consumers. */
export type ReadonlyAveState = Readonly<AveState>;

// ─── Listener types ─────────────────────────────────────────────

type EventListener = (event: AveEvent, state: ReadonlyAveState) => void;
type FilteredListener<T extends AveEventType> = (
  event: Extract<AveEvent, { type: T }>,
  state: ReadonlyAveState,
) => void;

// ─── Store config ───────────────────────────────────────────────

export interface AveStoreConfig {
  persistence?: PersistenceAdapter;
  transport?: TransportAdapter;
  /** Max events to keep in the replay log. Default: 500. */
  maxLogSize?: number;
}

// ─── Store ──────────────────────────────────────────────────────

export class AveStore {
  private state: AveState;
  private listeners = new Map<AveEventType | "*", Set<EventListener>>();
  private log: EventLogEntry[] = [];
  private seq = 0;
  private readonly maxLogSize: number;
  private readonly persistence: PersistenceAdapter;
  private readonly transport: TransportAdapter;
  private bridged = false;

  constructor(config: AveStoreConfig = {}) {
    this.persistence = config.persistence ?? new NullPersistence();
    this.transport = config.transport ?? new NullTransport();
    this.maxLogSize = config.maxLogSize ?? 500;

    this.state = {
      activeTab: null,
      activePage: null,
      sessions: [],
      apollo: [],
      sidebarOpen: true,
    };
  }

  // ─── Init ───────────────────────────────────────────────────

  /** Hydrate from persistence + wire transport. Call once. */
  async init(): Promise<void> {
    const snapshot = await this.persistence.load();
    if (snapshot) this.hydrate(snapshot);
    this.bridge(this.transport);
  }

  private hydrate(snapshot: StateSnapshot): void {
    this.state.activeTab = snapshot.activeTab ?? null;
    this.state.activePage = snapshot.activePage ?? null;
    this.state.sessions = snapshot.sessions ?? [];
    this.state.apollo = snapshot.apollo ?? [];
    this.state.sidebarOpen = snapshot.sidebarOpen ?? true;
  }

  // ─── Read ───────────────────────────────────────────────────

  /** Readonly state projection. */
  getState(): ReadonlyAveState {
    return this.state;
  }

  /** Serializable snapshot for persistence. */
  snapshot(): StateSnapshot {
    return {
      activeTab: this.state.activeTab,
      activePage: this.state.activePage,
      sessions: [...this.state.sessions],
      apollo: [...this.state.apollo],
      sidebarOpen: this.state.sidebarOpen,
    };
  }

  /** Event log for replay/debugging. */
  getLog(): readonly EventLogEntry[] {
    return this.log;
  }

  // ─── Dispatch (Command) ─────────────────────────────────────

  /**
   * Dispatch an event. This is the only way to change state.
   *
   * Flow: reduce → log → persist → notify listeners → transport
   */
  dispatch(event: AveEvent): void {
    // 1. Reduce
    this.reduce(event);

    // 2. Log
    const entry: EventLogEntry = {
      event,
      timestamp: Date.now(),
      seq: this.seq++,
    };
    this.log.push(entry);
    if (this.log.length > this.maxLogSize) {
      this.log = this.log.slice(-this.maxLogSize);
    }

    // 3. Persist (fire-and-forget, non-blocking)
    this.persistence.save(this.snapshot()).catch(() => {});

    // 4. Notify listeners
    this.emit(event);

    // 5. Forward to transport (other side of the boundary)
    this.transport.send(event);
  }

  // ─── Reducer ────────────────────────────────────────────────

  private reduce(event: AveEvent): void {
    switch (event.type) {
      case "session:register": {
        const idx = this.state.sessions.findIndex(
          s => s.session_id === event.session.session_id,
        );
        if (idx >= 0) this.state.sessions[idx] = event.session;
        else this.state.sessions = [...this.state.sessions, event.session];
        break;
      }

      case "session:remove": {
        this.state.sessions = this.state.sessions.filter(
          s => s.session_id !== event.sessionId,
        );
        if (this.state.activeTab === event.sessionId) {
          this.state.activeTab = null;
        }
        break;
      }

      case "session:select": {
        this.state.activeTab = event.sessionId;
        this.state.activePage = null;
        break;
      }

      case "session:sync": {
        this.state.sessions = event.sessions;
        break;
      }

      case "apollo:notify": {
        const exists = this.state.apollo.some(a => a.id === event.notification.id);
        if (!exists) this.state.apollo = [...this.state.apollo, event.notification];
        break;
      }

      case "apollo:dismiss": {
        this.state.apollo = this.state.apollo.filter(a => a.id !== event.id);
        break;
      }

      case "apollo:sync": {
        this.state.apollo = event.notifications;
        break;
      }

      case "sidebar:toggle": {
        this.state.sidebarOpen = !this.state.sidebarOpen;
        break;
      }

      case "page:navigate": {
        this.state.activePage = event.pageId;
        this.state.activeTab = null;
        break;
      }
    }
  }

  // ─── Subscribe (Observer) ───────────────────────────────────

  /** Subscribe to all events. */
  subscribe(handler: EventListener): () => void {
    return this.on("*", handler);
  }

  /** Subscribe to a specific event type. */
  on<T extends AveEventType>(
    type: T,
    handler: FilteredListener<T>,
  ): () => void;
  on(type: "*", handler: EventListener): () => void;
  on(type: AveEventType | "*", handler: EventListener): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(handler);
    return () => set!.delete(handler);
  }

  private emit(event: AveEvent): void {
    const state = this.getState();

    // Type-specific listeners
    const typed = this.listeners.get(event.type);
    if (typed) for (const fn of typed) { try { fn(event, state); } catch {} }

    // Wildcard listeners
    const wild = this.listeners.get("*");
    if (wild) for (const fn of wild) { try { fn(event, state); } catch {} }
  }

  // ─── Transport bridge ───────────────────────────────────────

  /** Wire a transport adapter. Events from the other side get dispatched locally. */
  bridge(transport: TransportAdapter): void {
    if (this.bridged) return;
    this.bridged = true;
    transport.onReceive((event) => {
      // Reduce + notify locally, but don't re-send to transport (avoid loop)
      this.reduce(event);
      this.emit(event);
    });
  }

  // ─── Replay ─────────────────────────────────────────────────

  /** Replay events from the log, from a given sequence number. */
  replay(fromSeq = 0): void {
    for (const entry of this.log) {
      if (entry.seq >= fromSeq) {
        this.reduce(entry.event);
      }
    }
  }

  // ─── Teardown ─────────────────────────────────────────────

  destroy(): void {
    this.listeners.clear();
    this.transport.destroy();
  }
}
