import { type JSX } from "solid-js";
import { session, prevAct, nextAct } from "./state/session";
import { useGlobalKeys } from "./hooks/useGlobalKeys";
import { useCarousel } from "./hooks/useCarousel";
import { Atmosphere } from "./components/Atmosphere";
import { PhaseBar } from "./components/PhaseBar";
import { GreetingScreen } from "./components/GreetingScreen";
import { CardsScreen } from "./components/CardsScreen";
import { ChatScreen } from "./components/ChatScreen";

const PHASE_STEPS = 6;

export function App(): JSX.Element {
  useGlobalKeys();
  let viewportRef: HTMLDivElement | undefined;
  useCarousel(() => viewportRef);

  return (
    <div class="vignette relative" style="height: 100dvh; overflow: hidden;">
      <Atmosphere />

      <div ref={viewportRef} class="carousel-viewport">

        <div class="carousel-slide px-4">
          <PhaseBar step={1} total={PHASE_STEPS} />
          <GreetingScreen />
        </div>

        <div class="carousel-slide px-4"
             style={`visibility: ${session.maxAct >= 1 ? "visible" : "hidden"}`}>
          <PhaseBar step={2} total={PHASE_STEPS} />
          <CardsScreen />
        </div>

        <div class="carousel-slide px-4"
             style={`visibility: ${session.maxAct >= 2 ? "visible" : "hidden"}`}>
          <PhaseBar step={3} total={PHASE_STEPS} />
          <ChatScreen />
        </div>

      </div>

      <span class="fixed bottom-4 right-5 font-body text-[10px] text-muted tracking-widest z-10">
        v0.0.1
      </span>
    </div>
  );
}
