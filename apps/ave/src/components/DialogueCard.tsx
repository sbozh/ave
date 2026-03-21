import { type JSX, createSignal, Show } from "solid-js";

interface Props {
  label:     string;
  subtitle:  string;
  index:     number;
  selected:  boolean;
  free?:     boolean;
  onSelect:  (value: string) => void;
  onKeyDown: (e: KeyboardEvent) => void;
  ref?:      (el: HTMLDivElement) => void;
}

export function DialogueCard(props: Props): JSX.Element {
  const [freeText, setFreeText] = createSignal("");
  let inputRef: HTMLInputElement | undefined;

  function handleFreeKeyDown(e: KeyboardEvent) {
    if (e.key === "Enter" && freeText().trim()) {
      props.onSelect(freeText().trim());
    }
    // Don't bubble arrow keys from the free-text input
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.stopPropagation();
    }
  }

  return (
    <div
      ref={props.ref}
      tabIndex={0}
      class={`card card-${props.index} px-5 py-4 focus:outline-none
        ${props.free ? "card-free" : ""}
        ${props.selected ? "selected" : ""}`}
      onMouseEnter={e => {
        if (props.free) inputRef?.focus();
        else (e.currentTarget as HTMLDivElement).focus();
      }}
      onFocus={() => { if (props.free) inputRef?.focus(); }}
      onClick={() => !props.free && props.onSelect(props.label)}
      onKeyDown={props.onKeyDown}
      role="option"
      aria-selected={props.selected}
    >
      <Show
        when={!props.free}
        fallback={
          <div class="flex items-center gap-3">
            <span class="font-cinzel text-sm text-muted italic tracking-widest">›</span>
            <input
              ref={inputRef}
              class="ave-input flex-1 font-body text-sm py-0.5"
              placeholder="speak freely..."
              value={freeText()}
              onInput={e => setFreeText(e.currentTarget.value)}
              onKeyDown={handleFreeKeyDown}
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
