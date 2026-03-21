import { createSignal, For, onMount, Show, type JSX } from "solid-js";
import { session, submitAnswer } from "../state/session";
import { TRANSITION } from "../animations/config";
import { DialogueCard } from "./DialogueCard";

const OPTIONS = [
  { label: "ave claude",   subtitle: "Load governance. Begin session." },
  { label: "ave oKtavian", subtitle: "Address the Emperor directly." },
  { label: "ave cowork",   subtitle: "Bootstrap context. Ready the empire." },
];
const FREE = { label: "", subtitle: "", free: true };
const ALL  = [...OPTIONS, FREE];

export function CardsScreen(): JSX.Element {
  const [selected, setSelected] = createSignal<string | null>(null);
  const [executed, setExecuted] = createSignal(false);
  const cardRefs: HTMLDivElement[] = [];

  onMount(() => {
    if (session.currentSwipe >= 1)
      setTimeout(() => cardRefs[0]?.focus(), TRANSITION.focusDeferMs);
  });

  function handleSelect(value: string) {
    submitAnswer(value);
    setSelected(value);
    setTimeout(() => setExecuted(true), TRANSITION.cardSelectMs);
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
    <div class="screen-enter flex-1 relative z-10 w-full max-w-lg flex flex-col h-full">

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
            <div class="flex flex-col items-center gap-3 py-6"
                 style="animation: fade-up 0.3s ease both">
              <p class="font-cinzel text-gold tracking-widest text-sm">{selected()}</p>
              <p class="font-body text-xs text-muted italic">executing...</p>
            </div>
          }
        >
          <For each={OPTIONS}>
            {(card, i) => (
              <DialogueCard
                label={card.label}
                subtitle={card.subtitle}
                index={i() + 1}
                selected={selected() === card.label}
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
