import { createSignal, type JSX } from "solid-js";
import { DialogueCard } from "../components/DialogueCard";

export function Greeting(): JSX.Element {
  const [selected, setSelected] = createSignal<number>(0);
  const cards = [
    { label: "ave oKtavian",              subtitle: "approach with edit permissions" },
    { label: "How is the empire going",   subtitle: "general status" },
    { label: "Pardon, Emperor of what?",  subtitle: "role-play tutorial" },
  ];

  function handleSelect(value: string) {
    // TODO: dispatch command
    console.log("[ave]", value);
  }

  function handleKeyDown(e: KeyboardEvent) {
    const total = cards.length + 1; // +1 for the free card
    if (e.key === "ArrowDown") { setSelected(s => (s + 1) % total); e.preventDefault(); }
    else if (e.key === "ArrowUp") { setSelected(s => (s - 1 + total) % total); e.preventDefault(); }
  }

  return (
    <div class="greeting">
      <div class="greeting-center">
        {/* ─── Avatar Circle ─── */}
        <div class="greeting-avatar">
          <img src="/oktavian.png" alt="oKtavian" class="greeting-avatar-img" />
        </div>

        {/* ─── Identity ─── */}
        <h1 class="greeting-name">oKtavian</h1>
        <span class="greeting-title">The Emperor</span>
        <div class="greeting-separator">
          <span class="separator-line" />
          <span class="separator-diamond">&#9670;</span>
          <span class="separator-line" />
        </div>
        <p class="greeting-speech">
          The Empire remembers only{" "}
          <a href="/privacy" class="greeting-link">what is stored</a>
        </p>

        {/* ─── Name Input (avatar reaches out to you) ─── */}
        <div class="greeting-options" role="listbox">
          <DialogueCard
            label="Ave,"
            subtitle="your name — starts a new session"
            index={0}
            selected={selected() === 0}
            free
            onSelect={handleSelect}
            onKeyDown={handleKeyDown}
          />
        </div>

        <div class="greeting-or">
          <span class="separator-line" />
          <span class="greeting-or-text">or</span>
          <span class="separator-line" />
        </div>

        {/* ─── Commands (you reach out to the avatar) ─── */}
        <div class="greeting-options" role="listbox">
          {cards.map((card, i) => (
            <DialogueCard
              label={card.label}
              subtitle={card.subtitle}
              index={i + 1}
              selected={selected() === i + 1}
              onSelect={handleSelect}
              onKeyDown={handleKeyDown}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
