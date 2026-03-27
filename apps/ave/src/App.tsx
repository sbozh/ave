import { type JSX } from "solid-js";
import {
  SwipeProvider,
  SwipeViewport,
  SwipeSlide,
  SwipeNav,
  useKeyboardBridge,
} from "@ave/swipes/solid";
import { aveScript, STAGES } from "./script";
import { Atmosphere } from "./components/Atmosphere";
import { GreetingScreen } from "./components/GreetingScreen";
import { CardsScreen } from "./components/CardsScreen";
import { ChatScreen } from "./components/ChatScreen";

const PHASE_STEPS = 6;

function AppShell(): JSX.Element {
  useKeyboardBridge();

  return (
    <div class="vignette relative" style="height: 100dvh; overflow: hidden;">
      <Atmosphere />

      <SwipeViewport>
        <SwipeSlide stageId={STAGES.GREET} class="px-4">
          <SwipeNav total={PHASE_STEPS} label={(s, t) => (
            <span class="font-cinzel text-xs text-muted tracking-[0.25em] uppercase">
              Phase I &nbsp;·&nbsp; {s} / {t}
            </span>
          )} />
          <GreetingScreen />
        </SwipeSlide>

        <SwipeSlide stageId={STAGES.SELECT} class="px-4">
          <SwipeNav total={PHASE_STEPS} label={(s, t) => (
            <span class="font-cinzel text-xs text-muted tracking-[0.25em] uppercase">
              Phase I &nbsp;·&nbsp; {s} / {t}
            </span>
          )} />
          <CardsScreen />
        </SwipeSlide>

        <SwipeSlide stageId={STAGES.RECORD} class="px-4">
          <SwipeNav total={PHASE_STEPS} label={(s, t) => (
            <span class="font-cinzel text-xs text-muted tracking-[0.25em] uppercase">
              Phase I &nbsp;·&nbsp; {s} / {t}
            </span>
          )} />
          <ChatScreen />
        </SwipeSlide>
      </SwipeViewport>

      <span class="fixed bottom-4 right-5 font-body text-[10px] text-muted tracking-widest z-10">
        v0.0.1
      </span>
    </div>
  );
}

export function App(): JSX.Element {
  return (
    <SwipeProvider script={aveScript}>
      <AppShell />
    </SwipeProvider>
  );
}
