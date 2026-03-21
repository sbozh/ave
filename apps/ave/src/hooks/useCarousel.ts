import { createEffect, onCleanup, onMount } from "solid-js";
import { session, setAct } from "../state/session";

export function useCarousel(getEl: () => HTMLElement | undefined) {
  function onScrollEnd() {
    const el = getEl();
    if (!el) return;
    const index = Math.round(el.scrollTop / el.clientHeight);
    if (index !== session.currentAct) setAct(index);
  }

  onMount(() => getEl()?.addEventListener("scrollend", onScrollEnd));
  onCleanup(() => getEl()?.removeEventListener("scrollend", onScrollEnd));

  // Sync session → scroll (keyboard / button nav)
  createEffect(() => {
    const el = getEl();
    const target = session.currentAct;
    if (!el) return;
    el.scrollTo({ top: target * el.clientHeight, behavior: "smooth" });
  });
}
