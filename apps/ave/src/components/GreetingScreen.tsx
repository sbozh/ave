import { createSignal, type JSX } from "solid-js";
import { confirmName } from "../state/session";
import { TRANSITION } from "../animations/config";

export function GreetingScreen(): JSX.Element {
  const [input, setInput]       = createSignal("");
  const [exiting, setExiting]   = createSignal(false);

  function confirm() {
    if (exiting()) return;
    const resolved = input().trim() || "Peregrini";
    setExiting(true);
    setTimeout(() => confirmName(resolved), TRANSITION.screenSwapMs);
  }

  return (
    <div class="relative z-10 flex-1 flex flex-col items-center justify-center w-full max-w-lg"
         style="animation: fade-up 0.5s ease both">
      <div class={`flex flex-col items-center gap-4 w-full ${exiting() ? "greeting-exit" : ""}`}>
        <h1 class="font-cinzel text-4xl font-semibold text-gold tracking-widest"
            style="text-shadow: 0 0 40px rgba(201,168,76,0.25)">
          Ave
        </h1>
        <input
          class="ave-input font-cinzel text-lg w-full max-w-[260px] text-center pb-1"
          placeholder="Peregrini"
          maxLength={24}
          onInput={e => setInput(e.currentTarget.value)}
          onKeyDown={e => { if (e.key === "Enter") confirm(); }}
          onBlur={confirm}
          autofocus
        />
        <p class="font-body text-xs italic text-muted tracking-wide text-center"
           style={`animation: fade-up 0.5s ease ${TRANSITION.fadeUpSubtitleMs}ms both; opacity: 0`}>
          The empire remembers only what is stored.
        </p>
      </div>
    </div>
  );
}
