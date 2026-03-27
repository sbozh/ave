import {
  createEffect,
  onCleanup,
  onMount,
  type JSX,
  type ParentProps,
} from "solid-js";
import { Settle } from "../domain/commands";
import { useSwipeEngine } from "./context";

interface SwipeViewportProps extends ParentProps {
  class?: string;
}

/**
 * Scroll-snap container that syncs with the swipe engine.
 * Bidirectional: scroll → engine state, engine state → scroll.
 */
export function SwipeViewport(props: SwipeViewportProps): JSX.Element {
  const { engine, state, dispatch } = useSwipeEngine();
  let ref: HTMLDivElement | undefined;
  let fromScroll = false;

  function onScrollEnd() {
    if (!ref) return;
    const index = Math.round(ref.scrollTop / ref.clientHeight);
    const targetId = engine.stageIds[index];
    if (!targetId) return;

    if (targetId !== state.currentStage) {
      fromScroll = true;
      // Use transitionTo via a lightweight inline command
      dispatch({
        id: "swipe:scroll-sync",
        execute(ctx) {
          ctx.transitionTo(targetId);
        },
      });
    }

    // Always settle after scroll ends
    dispatch(Settle());
  }

  onMount(() => ref?.addEventListener("scrollend", onScrollEnd));
  onCleanup(() => ref?.removeEventListener("scrollend", onScrollEnd));

  // Engine state → scroll position (keyboard / command nav)
  createEffect(() => {
    const target = state.currentStage;
    if (!ref) return;
    if (fromScroll) {
      fromScroll = false;
      return;
    }
    const index = engine.stageIds.indexOf(target);
    if (index >= 0) {
      ref.scrollTo({ top: index * ref.clientHeight, behavior: "smooth" });
    }
  });

  return (
    <div ref={ref} class={`carousel-viewport ${props.class ?? ""}`}>
      {props.children}
    </div>
  );
}
