import { createMemo, createSignal, onCleanup } from "solid-js";
import type { StageId } from "../domain/types";
import { EVENTS } from "../domain/types";
import { useSwipeEngine } from "./context";

/** Reactive current stage id. */
export function useCurrentStage(): () => StageId {
  const { state } = useSwipeEngine();
  return () => state.currentStage;
}

/** Reactive typed per-stage data accessor. */
export function useStageData<T>(stageId: StageId): () => T | undefined {
  const { state } = useSwipeEngine();
  return () => state.stageData[stageId] as T | undefined;
}

/** Reactive boolean: can the user currently undo? */
export function useCanUndo(): () => boolean {
  const { engine } = useSwipeEngine();
  const [canUndo, setCanUndo] = createSignal(engine.canUndo);

  const unsub = engine.onAny(() => {
    setCanUndo(engine.canUndo);
  });
  onCleanup(unsub);

  return canUndo;
}

/** Reactive settled state for current stage. */
export function useSettled(): () => boolean {
  const { state } = useSwipeEngine();
  return () => state.settled;
}

/** Reactive index of current stage. */
export function useCurrentIndex(): () => number {
  const { engine, state } = useSwipeEngine();
  return () => engine.stageIds.indexOf(state.currentStage);
}

/** Reactive max reached index. */
export function useMaxReachedIndex(): () => number {
  const { engine, state } = useSwipeEngine();
  return () => engine.stageIds.indexOf(state.maxReached);
}

/** Total number of stages. */
export function useStageCount(): number {
  const { engine } = useSwipeEngine();
  return engine.stageIds.length;
}
