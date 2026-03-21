import { type JSX, createSignal, Show } from "solid-js";

interface Props {
  label:       string;
  subtitle:    string;
  index:       number;
  selected:    boolean;
  free?:       boolean;
  onSelect:    (value: string) => void;
}

export function DialogueCard(props: Props): JSX.Element {
  const [freeText, setFreeText] = createSignal("");

  function handleClick() {
    if (!props.free) {
      props.onSelect(props.label);
    }
  }

  function handleFreeSubmit(e: KeyboardEvent) {
    if (e.key === "Enter" && freeText().trim()) {
      props.onSelect(freeText().trim());
    }
  }

  return (
    <div
      class={`card card-${props.index} px-5 py-4 ${props.free ? "card-free" : ""} ${props.selected ? "selected" : ""}`}
      onClick={handleClick}
      role={props.free ? "none" : "button"}
      aria-pressed={props.selected}
    >
      <Show
        when={!props.free}
        fallback={
          <div class="flex items-center gap-3">
            <span class="font-cinzel text-sm text-muted italic tracking-widest">›</span>
            <input
              class="ave-input flex-1 font-body text-sm py-0.5"
              placeholder="speak freely..."
              value={freeText()}
              onInput={e => setFreeText(e.currentTarget.value)}
              onKeyDown={handleFreeSubmit}
              onClick={e => e.stopPropagation()}
            />
          </div>
        }
      >
        <div class="flex items-baseline gap-4">
          <span class="font-cinzel text-sm text-gold tracking-widest whitespace-nowrap">
            {props.label}
          </span>
          <span class="font-body text-xs text-muted truncate">
            {props.subtitle}
          </span>
        </div>
      </Show>
    </div>
  );
}
