import { type JSX } from "solid-js";
import { SwipeNext, SwipePrev } from "../domain/commands";
import { useSwipeEngine } from "./context";
import { useCurrentIndex } from "./hooks";

interface SwipeNavProps {
  /** Total phases (may differ from stage count if flow is multi-phase). */
  total?: number;
  /** Label renderer. Receives current 1-based step and total. */
  label?: (step: number, total: number) => JSX.Element;
  class?: string;
}

/**
 * Generic navigation bar. Replaces PhaseBar.
 * Dispatches SwipePrev/SwipeNext commands — no direct state mutation.
 */
export function SwipeNav(props: SwipeNavProps): JSX.Element {
  const { engine, dispatch } = useSwipeEngine();
  const currentIndex = useCurrentIndex();
  const total = () => props.total ?? engine.stageIds.length;
  const step = () => currentIndex() + 1;

  return (
    <div class={`flex items-center justify-center gap-4 py-6 w-full ${props.class ?? ""}`}>
      {props.label ? (
        props.label(step(), total())
      ) : (
        <span class="font-cinzel text-xs text-muted tracking-[0.25em] uppercase">
          {step()} / {total()}
        </span>
      )}
      <div class="flex items-center gap-2">
        <button
          class="swipe-btn"
          onClick={() => dispatch(SwipePrev())}
          title="Shift + ↑"
        >
          <kbd>⇧</kbd><kbd>↑</kbd>
        </button>
        <button
          class="swipe-btn"
          onClick={() => dispatch(SwipeNext())}
          title="Shift + ↓"
        >
          <kbd>⇧</kbd><kbd>↓</kbd>
        </button>
      </div>
    </div>
  );
}
