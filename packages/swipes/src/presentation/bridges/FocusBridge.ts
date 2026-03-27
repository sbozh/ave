import { onCleanup } from "solid-js";
import { EVENTS } from "../../domain/types";
import type { StageId, Unsubscribe } from "../../domain/types";
import { useSwipeEngine } from "../context";

export interface FocusTarget {
  /** Returns the element to focus when this stage settles. */
  getElement: () => HTMLElement | undefined;
  /** Delay after settle event before focusing (default 0). */
  delayMs?: number;
}

/**
 * Auto-focuses designated elements when stages settle.
 * Replaces manual ref + setTimeout focus management.
 */
export function useFocusBridge(
  targets: Record<StageId, FocusTarget>,
): void {
  const { engine } = useSwipeEngine();
  const unsubs: Unsubscribe[] = [];
  const timers: ReturnType<typeof setTimeout>[] = [];

  unsubs.push(
    engine.on(EVENTS.STAGE_SETTLED, (e) => {
      if (!e.stageId) return;
      const target = targets[e.stageId];
      if (!target) return;

      const delay = target.delayMs ?? 0;
      if (delay > 0) {
        timers.push(
          setTimeout(() => target.getElement()?.focus(), delay),
        );
      } else {
        target.getElement()?.focus();
      }
    }),
  );

  onCleanup(() => {
    unsubs.forEach((u) => u());
    timers.forEach(clearTimeout);
  });
}
