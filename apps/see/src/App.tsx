/**
 * apps/see — AVE LCB worktree frontend (v0.1.0)
 *
 * This is the app that gets spawned per worktree when ave_claude runs.
 * Each LCB (Local Context Box) gets its own Vite instance on a 31xx port.
 *
 * Uses the same scroll engine as apps/ave but with the v0.1.0
 * "Marble & Parchment" design system and simplified single-step flow.
 */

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

// ─── Load scroll ──────────────────────────────────────────────

import lobbySource from "@scrolls/lobby.scroll.md?raw";

const scroll: CompiledScroll = compile(parse(lobbySource));

// ─── App ──────────────────────────────────────────────────────

function AppShell(): JSX.Element {
  useKeyboardBridge();

  return (
    <div class="vignette relative" style="height: 100dvh; overflow: hidden;">
      <Atmosphere />

      <SwipeViewport>
        <For each={scroll.document.stages}>
          {(stage, i) => (
            <SwipeSlide stageId={stage.id} class="px-4">
              <SwipeNav total={scroll.document.stages.length} label={(s, t) => (
                <div class="flex items-center gap-3">
                  <span class="font-mono text-muted tracking-widest uppercase" style="font-size: 10px; letter-spacing: 0.15em">
                    PHASE I
                  </span>
                  <span style="color: var(--border)">·</span>
                  <span class="font-mono" style="font-size: 10px; color: var(--gold-dim); letter-spacing: 0.1em">
                    LOBBY
                  </span>
                  <span style="color: var(--border)">·</span>
                  <span class="font-mono text-muted" style="font-size: 10px">
                    {s} / {t}
                  </span>
                </div>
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

      <span class="fixed bottom-4 right-5 font-mono text-muted tracking-widest z-10" style="font-size: 10px">
        v0.1.0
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
