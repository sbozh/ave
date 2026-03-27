import { createEffect, onCleanup, onMount } from "solid-js";
import { session, setAct, settleAct } from "../state/session";

export function useCarousel(getEl: () => HTMLElement | undefined) {
  let fromScroll = false;

  function onScrollEnd() {
    const el = getEl();
    if (!el) return;
    const index = Math.round(el.scrollTop / el.clientHeight);
    if (index !== session.currentAct) {
      fromScroll = true;
      setAct(index);
    }
    // Always settle — whether from swipe or programmatic scroll
    settleAct(index);
  }

  onMount(() => getEl()?.addEventListener("scrollend", onScrollEnd));
  onCleanup(() => getEl()?.removeEventListener("scrollend", onScrollEnd));

  // Sync session → scroll (keyboard / button nav only)
  createEffect(() => {
    const el = getEl();
    const target = session.currentAct;
    if (!el) return;
    if (fromScroll) { fromScroll = false; return; }
    el.scrollTo({ top: target * el.clientHeight, behavior: "smooth" });
  });
}
