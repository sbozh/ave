import { createEffect, onCleanup, onMount } from "solid-js";
import { session, setSwipe } from "../state/session";

export function useCarousel(getEl: () => HTMLElement | undefined) {
  function onScrollEnd() {
    const el = getEl();
    if (!el) return;
    const index = Math.round(el.scrollTop / el.clientHeight);
    if (index !== session.currentSwipe) setSwipe(index);
  }

  onMount(() => getEl()?.addEventListener("scrollend", onScrollEnd));
  onCleanup(() => getEl()?.removeEventListener("scrollend", onScrollEnd));

  // Sync session → scroll (keyboard / button nav)
  createEffect(() => {
    const el = getEl();
    const target = session.currentSwipe;
    if (!el) return;
    el.scrollTo({ top: target * el.clientHeight, behavior: "smooth" });
  });
}
