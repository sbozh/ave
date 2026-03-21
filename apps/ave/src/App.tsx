import { Show, type JSX } from "solid-js";
import { session, prevSwipe, nextSwipe } from "./state/session";
import { useGlobalKeys } from "./hooks/useGlobalKeys";
import { Atmosphere } from "./components/Atmosphere";
import { GreetingScreen } from "./components/GreetingScreen";
import { CardsScreen } from "./components/CardsScreen";

const PHASE_STEPS = 6;

export function App(): JSX.Element {
  useGlobalKeys();

  return (
    <div className="vignette relative min-h-screen flex flex-col items-center px-4">
      <Atmosphere/>

      <div className="h-20">

      </div>
      {/* Phase bar — persistent across all swipes */}
      <div className="fixed top-14 left-0 right-0 flex items-center justify-center gap-4 z-10"
           style="animation: fade-up 0.4s ease 0.3s both; opacity: 0">

        <span class="font-cinzel text-xs text-muted tracking-[0.25em] uppercase">
          Phase I &nbsp;·&nbsp; {session.currentSwipe + 1} / {PHASE_STEPS}
        </span>

        <div className="flex items-center gap-2">
          <button class="swipe-btn" onClick={prevSwipe} title="Shift + ↑">
            <kbd>⇧</kbd><kbd>↑</kbd>
          </button>
          <button class="swipe-btn" onClick={nextSwipe} title="Shift + ↓">
            <kbd>⇧</kbd><kbd>↓</kbd>
          </button>
        </div>

      </div>

      <Show when={session.currentSwipe === 0}>
        <GreetingScreen/>
      </Show>

      <Show when={session.currentSwipe >= 1}>
        <CardsScreen/>
      </Show>

      <div className="h-20">

      </div>

      <span class="fixed bottom-4 right-5 font-body text-[10px] text-muted tracking-widest z-10">
        v0.0.1
      </span>
    </div>
  );
}
