import { onCleanup, onMount } from "solid-js";
import { SwipeNext, SwipePrev } from "../../domain/commands";
import { useSwipeEngine } from "../context";

export interface KeyBinding {
  /** Key to match (e.g. "ArrowUp"). */
  key: string;
  /** Modifier requirements. */
  shift?: boolean;
  ctrl?: boolean;
  meta?: boolean;
  /** Command factory to dispatch. */
  command: () => ReturnType<typeof SwipeNext>;
}

const DEFAULT_BINDINGS: KeyBinding[] = [
  { key: "ArrowUp", shift: true, command: SwipePrev },
  { key: "ArrowDown", shift: true, command: SwipeNext },
];

/**
 * Listens to keyboard events and dispatches commands.
 * Replaces useGlobalKeys — decoupled from state, driven by command bus.
 */
export function useKeyboardBridge(bindings?: KeyBinding[]): void {
  const { dispatch } = useSwipeEngine();
  const active = bindings ?? DEFAULT_BINDINGS;

  function onKeyDown(e: KeyboardEvent) {
    for (const binding of active) {
      if (e.key !== binding.key) continue;
      if (binding.shift && !e.shiftKey) continue;
      if (binding.ctrl && !e.ctrlKey) continue;
      if (binding.meta && !e.metaKey) continue;

      e.preventDefault();
      dispatch(binding.command());
      return;
    }
  }

  onMount(() => window.addEventListener("keydown", onKeyDown));
  onCleanup(() => window.removeEventListener("keydown", onKeyDown));
}
