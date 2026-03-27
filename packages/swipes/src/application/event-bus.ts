import type {
  EventType,
  EngineEvent,
  EventListener,
  Unsubscribe,
} from "../domain/types";

export class EventBus {
  private listeners = new Map<EventType, Set<EventListener>>();
  private wildcardListeners = new Set<EventListener>();

  /** Subscribe to a specific event type. */
  on<TData = unknown>(
    type: EventType,
    listener: EventListener<TData>,
  ): Unsubscribe {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener as EventListener);
    return () => set!.delete(listener as EventListener);
  }

  /** Subscribe once — auto-unsubscribes after first call. */
  once<TData = unknown>(
    type: EventType,
    listener: EventListener<TData>,
  ): Unsubscribe {
    const unsub = this.on<TData>(type, (event) => {
      unsub();
      listener(event);
    });
    return unsub;
  }

  /** Subscribe to all events. */
  onAny(listener: EventListener): Unsubscribe {
    this.wildcardListeners.add(listener);
    return () => this.wildcardListeners.delete(listener);
  }

  /** Emit an event synchronously to all matching listeners. */
  emit<TData = unknown>(event: EngineEvent<TData>): void {
    const typed = this.listeners.get(event.type);
    if (typed) {
      for (const listener of typed) {
        listener(event as EngineEvent);
      }
    }
    for (const listener of this.wildcardListeners) {
      listener(event as EngineEvent);
    }
  }

  /** Remove all listeners. */
  clear(): void {
    this.listeners.clear();
    this.wildcardListeners.clear();
  }
}
