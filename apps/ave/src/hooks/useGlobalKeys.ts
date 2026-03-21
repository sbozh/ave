import { onCleanup, onMount } from "solid-js";
import { prevSwipe, nextSwipe } from "../state/session";

export function useGlobalKeys() {
  function onKeyDown(e: KeyboardEvent) {
    if (!e.shiftKey) return;
    if (e.key === "ArrowUp") {
      e.preventDefault();
      prevSwipe();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      nextSwipe();
    }
  }

  onMount(() => window.addEventListener("keydown", onKeyDown));
  onCleanup(() => window.removeEventListener("keydown", onKeyDown));
}
