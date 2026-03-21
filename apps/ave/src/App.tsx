import { Show, type JSX } from "solid-js";
import { session } from "./state/session";
import { Atmosphere } from "./components/Atmosphere";
import { GreetingScreen } from "./components/GreetingScreen";
import { CardsScreen } from "./components/CardsScreen";

export function App(): JSX.Element {
  return (
    <div class="vignette relative min-h-screen flex flex-col items-center px-4">
      <Atmosphere />

      <Show when={session.currentSwipe === 0}>
        <GreetingScreen />
      </Show>

      <Show when={session.currentSwipe >= 1}>
        <CardsScreen />
      </Show>

      <span class="fixed bottom-4 right-5 font-body text-[10px] text-muted tracking-widest z-10">
        v0.0.1
      </span>
    </div>
  );
}
