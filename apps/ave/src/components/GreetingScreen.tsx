import { createSignal, onMount, Show, type JSX } from "solid-js";
import { useSwipeEngine, useSettled } from "@ave/swipes/solid";
import { STAGES, ConfirmName, msg } from "../script";
import { TRANSITION } from "../animations/config";
import { DialogScene, type ScriptLine, type CompletionResult } from "./DialogScene";
import { ActHistory } from "./ActHistory";

const WHAT_IS_THIS = `AVE is a command interface for an AI governance system.
You speak. The empire records. Each action leaves a mark in the memo.
Phase 1 walks you through the first six steps of a session.`;

const INTRO_SCRIPT: ScriptLine[] = [
  { speaker: "kagurame",  text: "Ave, …?" },
  { speaker: "kagurame",  text: "The empire remembers only what is stored." },
  { speaker: "user", text: "Call me Peregrini." },
  { speaker: "kagurame",  text: "As you say. Please greet me." },
];

const TRIGGER_SCRIPT: ScriptLine[] = [
  { speaker: "kagurame", text: "I see you wish to speak — be aware, this is just a script. The true agent joins after Phase 1 is complete." },
  { speaker: "kagurame", text: "If you not sure - speak Ave Apollo and see what the empire records." },
];

export function GreetingScreen(): JSX.Element {
  const { dispatch, state } = useSwipeEngine();
  const settled = useSettled();
  const [input, setInput]           = createSignal("");
  const [exiting, setExiting]       = createSignal(false);
  const [showInfo, setShowInfo]     = createSignal(false);
  const [dialogActive, setDialogActive] = createSignal(false);
  const completed = () => state.currentStage !== STAGES.GREET && settled();
  let inputRef: HTMLInputElement | undefined;

  onMount(() => {
    if (state.currentStage === STAGES.GREET)
      setTimeout(() => inputRef?.focus(), 50);
  });

  function confirm() {
    if (exiting() || dialogActive()) return;
    const trimmed = input().trim();
    if (!trimmed) {
      setDialogActive(true);
      return;
    }
    setExiting(true);
    setTimeout(() => {
      dispatch(
        ConfirmName(trimmed, [
          msg("kagurame", "Ave, …?"),
          msg("user", trimmed),
          msg("action", `Session opened for ${trimmed}.`),
        ]),
      );
    }, TRANSITION.screenSwapMs);
  }

  function handleDialogComplete(result: CompletionResult) {
    const name = result.freeText?.trim() || "Peregrini";
    const msgs: ReturnType<typeof msg>[] = [];

    for (const line of INTRO_SCRIPT) {
      msgs.push(msg(line.speaker, line.text));
    }
    if (result.skipped) {
      msgs.push(msg("action", "dialog skipped"));
    }
    if (result.triggerFired) {
      msgs.push(msg("user", "I'm thinking..."));
      for (const line of TRIGGER_SCRIPT) {
        msgs.push(msg(line.speaker, line.text));
      }
    }
    if (result.freeText?.trim()) {
      msgs.push(msg("user", result.freeText.trim()));
    }
    msgs.push(msg("action", `Session opened for ${name}.`));

    setExiting(true);
    setTimeout(() => dispatch(ConfirmName(name, msgs)), TRANSITION.screenSwapMs);
  }

  return (
    <div class="relative z-10 flex-1 flex flex-col items-center w-full max-w-lg">
      <Show when={!completed()} fallback={
        <div class="flex-1 flex flex-col w-full pt-10 pb-8 overflow-y-auto">
          <ActHistory stageId={STAGES.GREET} />
        </div>
      }>
        <div class={`flex-1 flex flex-col items-center w-full pt-24 ${dialogActive() ? "justify-start" : "justify-center"}`}
             style="animation: fade-up 0.5s ease">

          <div class={`flex flex-col items-center gap-4 w-full ${exiting() ? "greeting-exit" : ""}`}>
            <Show when={!dialogActive()} fallback={
              <DialogScene script={INTRO_SCRIPT} triggerScript={TRIGGER_SCRIPT} onComplete={handleDialogComplete} />
            }>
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
                 style={`animation: fade-up 0.5s ease ${TRANSITION.fadeUpSubtitleMs}ms both`}>
                The empire remembers only what is stored.
              </p>
            </Show>
          </div>

          <Show when={!dialogActive()}>
            <div class="absolute bottom-8 left-0 right-0 flex flex-col items-center gap-3"
                 style="animation: fade-up 0.4s ease 0.4s both">
              <button
                class="font-body text-[11px] text-muted tracking-widest hover:text-parchment transition-colors duration-150 cursor-pointer bg-transparent border-none"
                onClick={() => setShowInfo(v => !v)}
              >
                {showInfo() ? "— close —" : "what is this?"}
              </button>

              <Show when={showInfo()}>
                <p class="font-body text-xs text-muted italic text-center max-w-[280px] leading-relaxed"
                   style="animation: fade-up 0.25s ease">
                  {WHAT_IS_THIS}
                </p>
              </Show>
            </div>
          </Show>

        </div>
      </Show>
    </div>
  );
}
