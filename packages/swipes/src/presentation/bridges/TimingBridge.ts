import { onCleanup } from "solid-js";
import { EVENTS } from "../../domain/types";
import type { StageId, Unsubscribe } from "../../domain/types";
import { Settle } from "../../domain/commands";
import { useSwipeEngine } from "../context";

export interface TransitionConfig {
  /** CSS class applied on enter. */
  enterClass?: string;
  /** CSS class applied on exit. */
  exitClass?: string;
  /** Fallback duration (ms) if animationend doesn't fire. */
  fallbackMs?: number;
}

/**
 * Listens to engine stage events and applies/removes CSS transition classes.
 * Auto-settles when the enter animation completes (via animationend).
 * Replaces all setTimeout-based animation coordination.
 */
export function useTimingBridge(
  transitions: Record<StageId, TransitionConfig>,
  getSlideEl: (stageId: StageId) => HTMLElement | undefined,
): void {
  const { engine, dispatch } = useSwipeEngine();
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    engine.on(EVENTS.STAGE_EXITED, (e) => {
      if (!e.stageId) return;
      const config = transitions[e.stageId];
      const el = getSlideEl(e.stageId);
      if (!config?.exitClass || !el) return;

      el.classList.add(config.exitClass);

      // Remove after animation
      function onEnd() {
        el!.classList.remove(config!.exitClass!);
        el!.removeEventListener("animationend", onEnd);
      }
      el.addEventListener("animationend", onEnd, { once: true });

      // Fallback
      if (config.fallbackMs) {
        setTimeout(() => {
          el.classList.remove(config.exitClass!);
          el.removeEventListener("animationend", onEnd);
        }, config.fallbackMs);
      }
    }),
  );

  unsubs.push(
    engine.on(EVENTS.STAGE_ENTERED, (e) => {
      if (!e.stageId) return;
      const config = transitions[e.stageId];
      const el = getSlideEl(e.stageId);
      if (!config?.enterClass || !el) return;

      el.classList.add(config.enterClass);

      function onEnd() {
        el!.classList.remove(config!.enterClass!);
        el!.removeEventListener("animationend", onEnd);
        dispatch(Settle());
      }
      el.addEventListener("animationend", onEnd, { once: true });

      // Fallback: settle even if animation doesn't fire
      if (config.fallbackMs) {
        setTimeout(() => {
          el.classList.remove(config.enterClass!);
          el.removeEventListener("animationend", onEnd);
          dispatch(Settle());
        }, config.fallbackMs);
      }
    }),
  );

  onCleanup(() => unsubs.forEach((u) => u()));
}
