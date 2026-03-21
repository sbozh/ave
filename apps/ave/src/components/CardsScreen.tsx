import { createMemo, createSignal, For, onMount, Show, type JSX } from "solid-js";
import { session, selectCommand, advanceAct } from "../state/session";
import { TRANSITION } from "../animations/config";
import { DialogueCard } from "./DialogueCard";

const OPTIONS = [
  { label: "ave claude",   subtitle: "Load governance. Begin session." },
  { label: "ave oKtavian", subtitle: "Address the Emperor directly." },
  { label: "ave Apollo",   subtitle: "Specialist guide — knows all rules, context, and how to use the empire." },
];
const FREE = { label: "", subtitle: "", free: true };
const ALL  = [...OPTIONS, FREE];

export function CardsScreen(): JSX.Element {
  const [executing, setExecuting] = createSignal(false);
  const executed = createMemo(() => !!session.command);
  const cardRefs: HTMLDivElement[] = [];
  let arrowRef: HTMLDivElement | undefined;

  onMount(() => {
    if (session.currentAct >= 1) {
      setTimeout(
        () => (session.command ? arrowRef : cardRefs[0])?.focus(),
        TRANSITION.focusDeferMs
      );
    }
  });

  function handleSelect(value: string) {
    setExecuting(true);
    setTimeout(() => {
      selectCommand(value);
      setExecuting(false);
      setTimeout(() => arrowRef?.focus(), 80);
    }, TRANSITION.cardSelectMs);
  }

  function handleKeyDown(e: KeyboardEvent, index: number) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      cardRefs[(index + 1) % ALL.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      cardRefs[(index - 1 + ALL.length) % ALL.length]?.focus();
    } else if (e.key === "Enter") {
      const card = ALL[index];
      if (!card.free && card.label) handleSelect(card.label);
    }
  }

  return (
    <div class="flex-1 relative z-10 w-full max-w-lg flex flex-col h-full">

      {/* Top — name */}
      <div class="pt-10 flex flex-col items-center">
        <h1 class="font-cinzel text-3xl font-semibold text-gold tracking-widest"
            style="text-shadow: 0 0 40px rgba(201,168,76,0.25)">
          Ave, {session.name}
        </h1>
      </div>

      {/* Bottom — cards */}
      <div class="mt-auto pb-8 flex flex-col gap-2">
        <Show
          when={!executed()}
          fallback={
            <div class="flex flex-col gap-2">
              {/* Executed confirmation */}
              <div class="px-5 py-3 flex flex-col gap-1">
                <span class="font-cinzel text-sm text-gold tracking-widest">{session.command}</span>
                <span class="font-body text-xs text-muted italic">recorded to memo.</span>
              </div>

              {/* Arrow-down card — advance to chat record */}
              <div
                ref={el => { arrowRef = el; }}
                tabIndex={0}
                class="card px-5 py-4 focus:outline-none flex items-center justify-between"
                onClick={advanceAct}
                onKeyDown={e => { if (e.key === "Enter") advanceAct(); }}
                style="animation: fade-up 0.35s ease"
              >
                <div class="flex items-baseline gap-4">
                  <span class="font-cinzel text-sm text-gold tracking-widest">Session record</span>
                  <span class="font-body text-xs text-muted">view memo ↓</span>
                </div>
                <span class="font-cinzel text-gold/50 text-base leading-none">↓</span>
              </div>
            </div>
          }
        >
          <For each={OPTIONS}>
            {(card, i) => (
              <DialogueCard
                label={card.label}
                subtitle={card.subtitle}
                index={i() + 1}
                selected={false}
                onSelect={handleSelect}
                onKeyDown={e => handleKeyDown(e, i())}
                ref={el => { cardRefs[i()] = el; }}
              />
            )}
          </For>
          <DialogueCard
            label={FREE.label}
            subtitle={FREE.subtitle}
            index={OPTIONS.length + 1}
            selected={false}
            free
            onSelect={handleSelect}
            onKeyDown={e => handleKeyDown(e, OPTIONS.length)}
            ref={el => { cardRefs[OPTIONS.length] = el; }}
          />
        </Show>
      </div>

    </div>
  );
}
