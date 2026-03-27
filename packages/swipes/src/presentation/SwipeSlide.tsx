import { createEffect, onCleanup, type JSX, type ParentProps } from "solid-js";
import { EVENTS } from "../domain/types";
import { useSwipeEngine } from "./context";

interface SwipeSlideProps extends ParentProps {
  /** Stage id this slide represents. */
  stageId: string;
  /** CSS class for the slide wrapper. */
  class?: string;
  /** Called when this stage is entered. */
  onEnter?: () => void;
  /** Called when this stage is exited. */
  onExit?: () => void;
  /** Called when this stage is settled (animations done). */
  onSettle?: () => void;
}

/**
 * Visibility-gated slide wrapper. Only visible once the stage
 * has been reached (maxReached >= this stage's index).
 */
export function SwipeSlide(props: SwipeSlideProps): JSX.Element {
  const { engine, state } = useSwipeEngine();

  const myIndex = engine.stageIds.indexOf(props.stageId);
  const maxIndex = () => engine.stageIds.indexOf(state.maxReached);

  // Wire lifecycle callbacks to engine events
  const unsubs: (() => void)[] = [];

  unsubs.push(
    engine.on(EVENTS.STAGE_ENTERED, (e) => {
      if (e.stageId === props.stageId) props.onEnter?.();
    }),
  );
  unsubs.push(
    engine.on(EVENTS.STAGE_EXITED, (e) => {
      if (e.stageId === props.stageId) props.onExit?.();
    }),
  );
  unsubs.push(
    engine.on(EVENTS.STAGE_SETTLED, (e) => {
      if (e.stageId === props.stageId) props.onSettle?.();
    }),
  );

  onCleanup(() => unsubs.forEach((u) => u()));

  return (
    <div
      class={`carousel-slide ${props.class ?? ""}`}
      style={{ visibility: maxIndex() >= myIndex ? "visible" : "hidden" }}
    >
      {props.children}
    </div>
  );
}
