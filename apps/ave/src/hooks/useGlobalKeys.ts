import { onCleanup, onMount } from "solid-js";
import { prevAct, nextAct } from "../state/session";

export function useGlobalKeys() {
  function onKeyDown(e: KeyboardEvent) {
    if (!e.shiftKey) return;
    if (e.key === "ArrowUp") {
      e.preventDefault();
      prevAct();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      nextAct();
    }
  }

  onMount(() => window.addEventListener("keydown", onKeyDown));
  onCleanup(() => window.removeEventListener("keydown", onKeyDown));
}
