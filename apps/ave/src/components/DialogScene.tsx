import { createSignal, For, onCleanup, onMount, Show, type JSX } from "solid-js";
import { DialogueCard } from "./DialogueCard";

export interface ScriptLine {
  speaker: "ave" | "user";
  text: string;
}

interface Props {
  script: ScriptLine[];
  onComplete: () => void;
}

const BASE_MS   = 58;
const JITTER_MS = 18;
const PUNCT_PAUSE: Partial<Record<string, number>> = {
  ".": 310, "…": 370, "!": 290, "?": 290, ",": 145, ";": 125, ":": 125,
};
const MSG_GAP_MS   = 720;
const CONTINUE_SEC = 5;

function charDelay(ch: string): number {
  return BASE_MS + (Math.random() - 0.5) * JITTER_MS + (PUNCT_PAUSE[ch] ?? 0);
}

export function DialogScene(props: Props): JSX.Element {
  const [typedChars, setTypedChars] = createSignal<number[]>(
    props.script.map(() => 0)
  );
  const [activeLines, setActiveLines] = createSignal(0);
  const [phase, setPhase]             = createSignal<"typing" | "waiting" | "done">("typing");
  const [countdown, setCountdown]     = createSignal(CONTINUE_SEC);

  let stopped     = false;
  let countInterval: ReturnType<typeof setInterval> | undefined;
  let cardEl: HTMLDivElement | undefined;
  let freeCardEl: HTMLDivElement | undefined;
  const pending: ReturnType<typeof setTimeout>[] = [];

  function after(fn: () => void, ms: number): void {
    pending.push(setTimeout(fn, ms));
  }

  function stopTyping(): void {
    stopped = true;
    pending.forEach(clearTimeout);
    pending.length = 0;
  }

  function proceed(): void {
    clearInterval(countInterval);
    setPhase("done");
    props.onComplete();
  }

  function startCountdown(): void {
    if (countdown() <= 0) return;
    clearInterval(countInterval);
    countInterval = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) { clearInterval(countInterval); proceed(); return 0; }
        return c - 1;
      });
    }, 1000);
  }

  function stopCountdown(): void {
    clearInterval(countInterval);
  }

  function startWaiting(): void {
    setPhase("waiting");
    setCountdown(CONTINUE_SEC);
    // auto-focus triggers onFocusIn which starts the countdown
    after(() => cardEl?.focus(), 150);
  }

  function typeNext(lineIdx: number, charIdx: number): void {
    if (stopped) return;
    setTypedChars(prev => {
      const next = [...prev];
      next[lineIdx] = charIdx + 1;
      return next;
    });
    const text = props.script[lineIdx].text;
    if (charIdx + 1 < text.length) {
      after(() => typeNext(lineIdx, charIdx + 1), charDelay(text[charIdx]));
    } else if (lineIdx + 1 < props.script.length) {
      after(() => beginLine(lineIdx + 1), MSG_GAP_MS);
    } else {
      startWaiting();
    }
  }

  function beginLine(lineIdx: number): void {
    if (stopped) return;
    setActiveLines(lineIdx + 1);
    typeNext(lineIdx, 0);
  }

  function reveal(): void {
    if (phase() !== "typing") return;
    stopTyping();
    setTypedChars(props.script.map(l => l.text.length));
    setActiveLines(props.script.length);
    startWaiting();
  }

  function handleKey(e: KeyboardEvent): void {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (e.shiftKey) { proceed(); return; }
    if (phase() === "typing") reveal();
  }

  onMount(() => {
    document.addEventListener("keydown", handleKey);
    beginLine(0);
  });

  onCleanup(() => {
    document.removeEventListener("keydown", handleKey);
    clearInterval(countInterval);
    stopTyping();
  });

  const lineClass = (speaker: string) =>
    speaker === "user"
      ? "font-body text-base italic text-parchment tracking-wide"
      : "font-cinzel text-xl text-gold tracking-widest";

  return (
    <div class="flex flex-col items-center gap-5 w-full">
      <For each={props.script}>
        {(line, i) => (
          <Show when={i() < activeLines()}>
            <p
              class={lineClass(line.speaker)}
              style="animation: fade-up 0.4s ease both"
            >
              {line.text.slice(0, typedChars()[i()])}
              <Show when={i() === activeLines() - 1 && phase() === "typing"}>
                <span class="cursor-blink" aria-hidden="true">|</span>
              </Show>
            </p>
          </Show>
        )}
      </For>

      {/* Skip — visible while typing */}
      <Show when={phase() === "typing"}>
        <div class="absolute bottom-8 left-0 right-0 flex justify-center"
             style="animation: fade-up 0.3s ease 0.6s both; opacity: 0">
          <div class="w-full max-w-[260px]">
            <DialogueCard
              label="Skip"
              subtitle="reveal all [⇧↵]"
              index={1}
              selected={false}
              onSelect={reveal}
              onKeyDown={e => { if (e.key === "Enter") reveal(); }}
            />
          </div>
        </div>
      </Show>

      {/* Continue + free cards — visible after scene ends */}
      <Show when={phase() === "waiting"}>
        <div
          class="absolute bottom-8 left-0 right-0 flex flex-col items-center gap-2"
          style="animation: fade-up 0.35s ease both"
        >
          {/* Continue — countdown runs only while this card is focused */}
          <div
            class="w-full max-w-[260px]"
            onFocusIn={startCountdown}
            onFocusOut={stopCountdown}
          >
            <DialogueCard
              label="Continue"
              subtitle={`proceeds in ${countdown()}s`}
              index={1}
              selected={false}
              ref={el => { cardEl = el; }}
              onSelect={proceed}
              onKeyDown={e => {
                if (e.key === "Enter") { proceed(); return; }
                if (e.key === "ArrowDown") { e.preventDefault(); freeCardEl?.focus(); }
              }}
            />
          </div>

          {/* Speak freely — focusing here stops the countdown */}
          <div class="w-full max-w-[260px]">
            <DialogueCard
              label=""
              subtitle=""
              index={2}
              selected={false}
              free
              ref={el => { freeCardEl = el; }}
              onSelect={proceed}
              onKeyDown={e => {
                if (e.key === "ArrowUp") { e.preventDefault(); cardEl?.focus(); }
              }}
            />
          </div>
        </div>
      </Show>
    </div>
  );
}
