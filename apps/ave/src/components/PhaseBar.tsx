import { type JSX } from "solid-js";
import { prevAct, nextAct } from "../state/session";

interface Props {
  step: number;
  total: number;
}

export function PhaseBar(props: Props): JSX.Element {
  return (
    <div class="flex items-center justify-center gap-4 py-6 w-full">
      <span class="font-cinzel text-xs text-muted tracking-[0.25em] uppercase">
        Phase I &nbsp;·&nbsp; {props.step} / {props.total}
      </span>
      <div class="flex items-center gap-2">
        <button class="swipe-btn" onClick={prevAct} title="Shift + ↑">
          <kbd>⇧</kbd><kbd>↑</kbd>
        </button>
        <button class="swipe-btn" onClick={nextAct} title="Shift + ↓">
          <kbd>⇧</kbd><kbd>↓</kbd>
        </button>
      </div>
    </div>
  );
}
