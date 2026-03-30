import { For, type JSX } from "solid-js";
import {
  SwipeProvider,
  SwipeViewport,
  SwipeSlide,
  SwipeNav,
  useKeyboardBridge,
} from "@ave/swipes/solid";
import { parse, compile } from "@ave/scroll-parser";
import type { CompiledScroll } from "@ave/scroll-parser";
import { Atmosphere } from "./components/Atmosphere";
import { StageRenderer } from "./scroll/StageRenderer";

// ─── Load scroll from .ave/core ────────────────────────────────

import lobbySource from "@scrolls/lobby.scroll.md?raw";

const scroll: CompiledScroll = compile(parse(lobbySource));

const PHASE_STEPS = 6;

// ─── App ───────────────────────────────────────────────────────

function AppShell(): JSX.Element {
  useKeyboardBridge();

  return (
    <div class="vignette relative" style="height: 100dvh; overflow: hidden;">
      <Atmosphere />

      <SwipeViewport>
        <For each={scroll.document.stages}>
          {(stage, i) => (
            <SwipeSlide stageId={stage.id} class="px-4">
              <SwipeNav total={PHASE_STEPS} label={(s, t) => (
                <span class="font-cinzel text-xs text-muted tracking-[0.25em] uppercase">
                  Phase I &nbsp;·&nbsp; {s} / {t}
                </span>
              )} />
              <StageRenderer
                stage={stage}
                stageIndex={i()}
                totalStages={scroll.document.stages.length}
              />
            </SwipeSlide>
          )}
        </For>
      </SwipeViewport>

      <span class="fixed bottom-4 right-5 font-body text-[10px] text-muted tracking-widest z-10">
        v0.0.2
      </span>
    </div>
  );
}

export function App(): JSX.Element {
  return (
    <SwipeProvider script={scroll.script}>
      <AppShell />
    </SwipeProvider>
  );
}
