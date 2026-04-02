/**
 * Solid.js reactive binding for @ave/state.
 *
 * Wraps the platform-agnostic AveStore in SolidJS signals.
 * The store itself has no framework dependency — this bridge
 * makes it reactive for the UI layer.
 */

import { createSignal, onCleanup } from "solid-js";
import type { ReadonlyAveState, AveEvent } from "@ave/state";
import { activeIframeUrl } from "@ave/state";
import { store } from "../store";

/**
 * Returns a reactive getter that updates whenever the store changes.
 * Uses SolidJS signals under the hood — components that read from
 * the returned accessor will re-render on store mutations.
 */
export function useAveState(): () => ReadonlyAveState {
  const [state, setState] = createSignal<ReadonlyAveState>(store.getState(), { equals: false });

  const unsub = store.subscribe(() => {
    setState(store.getState());
  });

  onCleanup(unsub);
  return state;
}

/** Dispatch an event to the store. */
export function dispatch(event: AveEvent): void {
  store.dispatch(event);
}

/** Derived: iframe URL for the active tab (from session.see). */
export function useIframeUrl(): () => string | null {
  const state = useAveState();
  return () => activeIframeUrl(state());
}
