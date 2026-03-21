import { createSignal, For, Show, type JSX } from "solid-js";
import { LaurelWatermark } from "./components/LaurelWatermark";
import { DialogueCard } from "./components/DialogueCard";

const CARDS = [
  { label: "ave claude",   subtitle: "Load governance. Begin session." },
  { label: "ave oKtavian", subtitle: "Address the Emperor directly." },
  { label: "ave cowork",   subtitle: "Bootstrap context. Ready the empire." },
  { label: "",             subtitle: "", free: true },
];

export function App(): JSX.Element {
  const [name, setName]         = createSignal("");
  const [nameSet, setNameSet]   = createSignal(false);
  const [selected, setSelected] = createSignal<string | null>(null);
  const [executed, setExecuted] = createSignal(false);

  // Refs to each card element for programmatic focus
  const cardRefs: HTMLDivElement[] = [];

  function confirmName() {
    const resolved = name().trim() || "Peregrini";
    setName(resolved);
    setNameSet(true);
    setTimeout(() => { cardRefs[0]?.focus(); }, 50);
  }

  function handleSelect(value: string) {
    setSelected(value);
    setTimeout(() => setExecuted(true), 280);
  }

  function handleCardKeyDown(e: KeyboardEvent, index: number) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      cardRefs[(index + 1) % CARDS.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      cardRefs[(index - 1 + CARDS.length) % CARDS.length]?.focus();
    } else if (e.key === "Enter") {
      const card = CARDS[index];
      if (!card.free && card.label) handleSelect(card.label);
    }
  }

  return (
    <div class="vignette relative min-h-screen flex flex-col items-center justify-center px-4">

      {/* Atmosphere */}
      <div class="candlelight" />
      <div class="noise" />

      {/* Content */}
      <div class="relative z-10 w-full max-w-lg flex flex-col gap-10">

        {/* === Heading === */}
        <div class="flex flex-col items-center gap-4"
             style="animation: fade-up 0.5s ease both">

          <div class="flex flex-col items-center gap-1">
            <LaurelWatermark />
            <h1 class="font-cinzel text-4xl font-semibold text-gold tracking-widest -mt-2"
                style="text-shadow: 0 0 40px rgba(201,168,76,0.25)">
              {nameSet() ? `Ave, ${name()}` : "Ave"}
            </h1>
          </div>

          <Show when={!nameSet()}>
            <input
              class="ave-input font-cinzel text-lg w-full max-w-[260px] text-center pb-1"
              placeholder="Peregrini"
              maxLength={24}
              onInput={e => setName(e.currentTarget.value)}
              onKeyDown={e => { if (e.key === "Enter") confirmName(); }}
              onBlur={confirmName}
              autofocus
            />
          </Show>

          <p class="font-body text-xs italic text-muted tracking-wide text-center"
             style="animation: fade-up 0.5s ease 0.15s both; opacity: 0">
            The empire remembers only what is stored.
          </p>
        </div>

        <Show when={nameSet()}>

        {/* === Divider === */}
        <div class="flex items-center gap-4"
             style="animation: fade-up 0.4s ease both">
          <div class="flex-1 h-px bg-border" />
          <span class="font-cinzel text-xs text-muted tracking-[0.3em]">CHOOSE</span>
          <div class="flex-1 h-px bg-border" />
        </div>

        {/* === Dialogue Cards === */}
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
          <div class="flex flex-col gap-2">
            <For each={CARDS}>
              {(card, i) => (
                <DialogueCard
                  label={card.label}
                  subtitle={card.subtitle}
                  index={i() + 1}
                  selected={selected() === card.label}
free={card.free}
                  onSelect={handleSelect}
                  onKeyDown={(e) => handleCardKeyDown(e, i())}
                  ref={(el) => { cardRefs[i()] = el; }}
                />
              )}
            </For>
          </div>
        </Show>

        </Show>{/* end nameSet */}

      </div>

      <span class="fixed bottom-4 right-5 font-body text-[10px] text-muted tracking-widest z-10">
        v0.0.1
      </span>
    </div>
  );
}
