import { createSignal, onMount, Show, type JSX } from "solid-js";
import { confirmName, session } from "../state/session";
import { TRANSITION } from "../animations/config";

const WHAT_IS_THIS = `AVE is a command interface for an AI governance system.
You speak. The empire records. Each action leaves a mark in the memo.
Phase 1 walks you through the first six steps of a session.`;

export function GreetingScreen(): JSX.Element {
  const [input, setInput]         = createSignal("");
  const [exiting, setExiting]     = createSignal(false);
  const [showInfo, setShowInfo]   = createSignal(false);
  let inputRef: HTMLInputElement | undefined;

  onMount(() => {
    if (session.currentSwipe === 0)
      setTimeout(() => inputRef?.focus(), 50);
  });

  function confirm() {
    if (exiting()) return;
    const resolved = input().trim() || "Peregrini";
    setExiting(true);
    setTimeout(() => confirmName(resolved), TRANSITION.screenSwapMs);
  }

  return (
    <div class="relative z-10 flex-1 flex flex-col items-center justify-center w-full max-w-lg pt-24"
         style="animation: fade-up 0.5s ease both">

      {/* Main content */}
      <div class={`flex flex-col items-center gap-4 w-full ${exiting() ? "greeting-exit" : ""}`}>
        <h1 class="font-cinzel text-4xl font-semibold text-gold tracking-widest"
            style="text-shadow: 0 0 40px rgba(201,168,76,0.25)">
          Ave
        </h1>

        <input
          ref={inputRef}
          class="ave-input font-cinzel text-lg w-full max-w-[260px] text-center pb-1"
          placeholder="Peregrini"
          maxLength={24}
          onInput={e => setInput(e.currentTarget.value)}
          onKeyDown={e => { if (e.key === "Enter") confirm(); }}
          onBlur={confirm}
        />

        <p class="font-body text-xs italic text-muted tracking-wide text-center"
           style={`animation: fade-up 0.5s ease ${TRANSITION.fadeUpSubtitleMs}ms both; opacity: 0`}>
          The empire remembers only what is stored.
        </p>
      </div>

      {/* What is this — bottom */}
      <div class="absolute bottom-8 left-0 right-0 flex flex-col items-center gap-3"
           style="animation: fade-up 0.4s ease 0.4s both; opacity: 0">
        <button
          class="font-body text-[11px] text-muted tracking-widest hover:text-parchment transition-colors duration-150 cursor-pointer bg-transparent border-none"
          onClick={() => setShowInfo(v => !v)}
        >
          {showInfo() ? "— close —" : "what is this?"}
        </button>

        <Show when={showInfo()}>
          <p class="font-body text-xs text-muted italic text-center max-w-[280px] leading-relaxed"
             style="animation: fade-up 0.25s ease both">
            {WHAT_IS_THIS}
          </p>
        </Show>
      </div>

    </div>
  );
}
