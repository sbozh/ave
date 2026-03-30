import { batch, createSignal, For, onCleanup, onMount, Show, type JSX } from "solid-js";
import { speakerName, speakerRole } from "../scroll/speakers";
import { DialogueCard } from "./DialogueCard";
import { ShiftEnterKeys, ArrowDownKey } from "./KeyCap";
import { MagicText } from "./MagicText";

export interface ScriptLine {
  speaker: string;
  text: string;
}

export interface CompletionResult {
  freeText?:     string;
  skipped:       boolean;
  triggerFired:  boolean;
}

interface Props {
  script: ScriptLine[];
  triggerScript?: ScriptLine[];
  onComplete: (result: CompletionResult) => void;
}

const BASE_MS   = 58;
const JITTER_MS = 18;
const PUNCT_PAUSE: Partial<Record<string, number>> = {
  ".": 310, "…": 370, "!": 290, "?": 290, ",": 145, ";": 125, ":": 125,
};
const MSG_GAP_MS   = 720;
const CONTINUE_SEC = 5;

/** Subtle bubble styles per role */
const BUBBLE = {
  ave: {
    border: "rgba(201,168,76,0.10)",
    bg:     "rgba(201,168,76,0.025)",
  },
  user: {
    border: "rgba(232,220,190,0.08)",
    bg:     "rgba(232,220,190,0.015)",
  },
} as const;

function charDelay(ch: string): number {
  return BASE_MS + (Math.random() - 0.5) * JITTER_MS + (PUNCT_PAUSE[ch] ?? 0);
}

export function DialogScene(props: Props): JSX.Element {
  const [allLines, setAllLines]       = createSignal<ScriptLine[]>([...props.script]);
  const [typedChars, setTypedChars]   = createSignal<number[]>(props.script.map(() => 0));
  const [activeLines, setActiveLines] = createSignal(0);
  const [phase, setPhase]             = createSignal<"typing" | "waiting" | "trigger-typing" | "done">("typing");
  const [countdown, setCountdown]     = createSignal(CONTINUE_SEC);

  let stopped      = false;
  let triggerFired = false;
  let skipped      = false;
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

  function proceed(freeText?: string): void {
    clearInterval(countInterval);
    setPhase("done");
    props.onComplete({ freeText, skipped, triggerFired });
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
    after(() => cardEl?.focus(), 150);
  }

  function typeNext(lineIdx: number, charIdx: number): void {
    if (stopped) return;
    setTypedChars(prev => {
      const next = [...prev];
      next[lineIdx] = charIdx + 1;
      return next;
    });
    const text = allLines()[lineIdx].text;
    if (charIdx + 1 < text.length) {
      after(() => typeNext(lineIdx, charIdx + 1), charDelay(text[charIdx]));
    } else if (lineIdx + 1 < allLines().length) {
      after(() => beginLine(lineIdx + 1), MSG_GAP_MS);
    } else {
      if (phase() === "typing") startWaiting();
      else setPhase("waiting"); // trigger-typing complete → back to waiting
    }
  }

  function beginLine(lineIdx: number): void {
    if (stopped) return;
    setActiveLines(lineIdx + 1);
    typeNext(lineIdx, 0);
  }

  function fireTrigger(): void {
    if (triggerFired || !props.triggerScript?.length || phase() !== "waiting") return;
    triggerFired = true;
    stopped = false;
    clearInterval(countInterval);
    setCountdown(CONTINUE_SEC);
    const trigger = props.triggerScript;
    const startIdx = props.script.length;
    batch(() => {
      setAllLines(prev => [...prev, ...trigger]);
      setTypedChars(prev => [...prev, ...trigger.map(() => 0)]);
      setPhase("trigger-typing");
    });
    after(() => beginLine(startIdx), 500);
  }

  /** Reveal all lines at once */
  function reveal(): void {
    if (phase() !== "typing") return;
    skipped = true;
    stopTyping();
    setTypedChars(allLines().map(l => l.text.length));
    setActiveLines(allLines().length);
    startWaiting();
  }

  /** Skip current line — reveal it instantly, advance to next */
  function skipLine(): void {
    if (phase() !== "typing" && phase() !== "trigger-typing") return;
    const currentIdx = activeLines() - 1;
    if (currentIdx < 0) return;

    const lines = allLines();
    const text = lines[currentIdx].text;
    const chars = typedChars();

    // If current line is still typing, reveal it instantly
    if (chars[currentIdx] < text.length) {
      stopTyping();
      stopped = false;
      setTypedChars(prev => {
        const next = [...prev];
        next[currentIdx] = text.length;
        return next;
      });
      // Start next line after a brief pause
      if (currentIdx + 1 < lines.length) {
        after(() => beginLine(currentIdx + 1), 200);
      } else {
        if (phase() === "typing") startWaiting();
        else setPhase("waiting");
      }
    } else if (currentIdx + 1 < lines.length) {
      // Current line done, waiting for gap — jump to next immediately
      stopTyping();
      stopped = false;
      beginLine(currentIdx + 1);
    }
  }

  function handleKey(e: KeyboardEvent): void {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      skipLine();
      return;
    }
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (e.shiftKey) { proceed(); return; }
    if (phase() === "typing") reveal();
  }

  onMount(() => {
    // Defer listener to avoid catching the Enter that triggered this scene
    setTimeout(() => document.addEventListener("keydown", handleKey), 50);
    beginLine(0);
  });

  onCleanup(() => {
    document.removeEventListener("keydown", handleKey);
    clearInterval(countInterval);
    stopTyping();
  });


  return (
    <div class="flex flex-col gap-4 w-full">
      <For each={allLines()}>
        {(line, i) => (
          <Show when={i() < activeLines()}>

            {/* Event role — center, fade in fully (no typing) */}
            <Show when={speakerRole(line.speaker) === "event"}>
              <div class="flex flex-col gap-1 w-full"
                   style="animation: fade-up 0.5s ease both">
                <div class="flex items-center gap-3 w-full">
                  <div class="h-px flex-1" style="background: rgba(201,168,76,0.12)" />
                  <span class="font-cinzel text-[7px] tracking-[0.35em] uppercase whitespace-nowrap"
                        style="color: rgba(201,168,76,0.35)">
                    {speakerName(line.speaker)}
                  </span>
                  <div class="h-px flex-1" style="background: rgba(201,168,76,0.12)" />
                </div>
                <p class="font-body text-xs italic leading-relaxed text-center"
                   style="color: rgba(232,220,190,0.45)">
                  {line.text}
                </p>
              </div>
            </Show>

            {/* Ave role — left, with subtle bubble */}
            <Show when={speakerRole(line.speaker) === "ave"}>
              <div class="flex flex-col items-start gap-1.5 w-full"
                   style="animation: fade-up 0.45s ease both">
                <div class="flex items-center gap-2">
                  <span class="font-cinzel text-[8px] tracking-[0.5em] uppercase"
                        style="color: rgba(201,168,76,0.4)">{speakerName(line.speaker)}</span>
                  <div class="h-px w-8" style="background: rgba(201,168,76,0.15)" />
                </div>
                {/* Bubble — pre-sized to full text, letters materialise */}
                <div class="max-w-[88%] px-4 py-2.5 rounded-tr-xl rounded-br-xl rounded-bl-sm"
                     style={`background: ${BUBBLE.ave.bg}; border: 1px solid ${BUBBLE.ave.border}`}>
                  <MagicText
                    text={line.text}
                    chars={typedChars()[i()]}
                    class="font-cinzel text-base text-gold tracking-wide leading-relaxed"
                  />
                </div>
              </div>
            </Show>

            {/* User role — right, with subtle bubble */}
            <Show when={speakerRole(line.speaker) === "user"}>
              <div class="flex flex-col items-end gap-1.5 w-full"
                   style="animation: fade-up 0.45s ease both">
                <div class="flex items-center gap-2 flex-row-reverse">
                  <span class="font-cinzel text-[8px] tracking-[0.4em] uppercase"
                        style="color: rgba(232,220,190,0.35)">{speakerName(line.speaker)}</span>
                  <div class="h-px w-8" style="background: rgba(232,220,190,0.1)" />
                </div>
                {/* Bubble — pre-sized, letters materialise */}
                <div class="max-w-[88%] px-4 py-2.5 rounded-tl-xl rounded-bl-xl rounded-br-sm text-right"
                     style={`background: ${BUBBLE.user.bg}; border: 1px solid ${BUBBLE.user.border}`}>
                  <MagicText
                    text={line.text}
                    chars={typedChars()[i()]}
                    class="font-body text-sm italic tracking-wide leading-relaxed"
                    style="color: rgba(232,220,190,0.6)"
                  />
                </div>
              </div>
            </Show>
          </Show>
        )}
      </For>

      {/* Skip — visible while typing initial script */}
      <Show when={phase() === "typing"}>
        <div class="absolute bottom-8 left-0 right-0 flex justify-center"
             style="animation: fade-up 0.3s ease 0.6s both; opacity: 0">
          <div class="w-full max-w-[280px]">
            <DialogueCard
              label="Skip"
              subtitle={<><ShiftEnterKeys /><span class="mx-1.5" style="color: rgba(201,168,76,0.15)">|</span><ArrowDownKey /></>}
              index={1}
              selected={false}
              onSelect={reveal}
              onKeyDown={e => { if (e.key === "Enter") reveal(); }}
            />
          </div>
        </div>
      </Show>

      {/* Continue + free — visible in waiting and while trigger types */}
      <Show when={phase() === "waiting" || phase() === "trigger-typing"}>
        <div
          class="absolute bottom-8 left-0 right-0 flex flex-col items-center gap-2"
          style="animation: fade-up 0.35s ease both"
        >
          {/* Continue — countdown runs only while focused */}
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
              onSelect={() => proceed()}
              onKeyDown={e => {
                if (e.key === "Enter") { proceed(); return; }
                if (e.key === "ArrowDown") { e.preventDefault(); freeCardEl?.focus(); }
              }}
            />
          </div>

          {/* Speak freely — focusing stops countdown, triggers Ave response */}
          <div class="w-full max-w-[260px]" onFocusIn={fireTrigger}>
            <DialogueCard
              label=""
              subtitle=""
              index={2}
              selected={false}
              free
              ref={el => { freeCardEl = el; }}
              onSelect={v => proceed(v)}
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
