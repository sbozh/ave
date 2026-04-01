import { type JSX, createSignal, Show } from "solid-js";
import type { CardAction } from "@ave/scroll-parser";

interface Props {
  label:     string;
  subtitle:  string | JSX.Element;
  index:     number;
  selected:  boolean;
  free?:     boolean;
  action?:   CardAction;
  onSelect:  (value: string) => void;
  onKeyDown: (e: KeyboardEvent) => void;
  ref?:      (el: HTMLDivElement) => void;
}

export function DialogueCard(props: Props): JSX.Element {
  const [freeText, setFreeText] = createSignal("");
  const [copied, setCopied] = createSignal(false);
  let inputRef: HTMLInputElement | undefined;

  function handleFreeKeyDown(e: KeyboardEvent) {
    if (e.key === "Enter" && freeText().trim()) {
      props.onSelect(freeText().trim());
    }
  }

  async function handleCopy() {
    if (!props.action || props.action.type !== "copy") return;
    try {
      await navigator.clipboard.writeText(props.action.value);
    } catch { /* fallback: user sees the text */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    props.onSelect(props.label);
  }

  function handleClick() {
    if (props.free) return;
    if (props.action?.type === "copy") { handleCopy(); return; }
    if (props.action?.type === "interrupt") { props.onSelect(props.label); return; }
    props.onSelect(props.label);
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
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" && props.action?.type === "copy") { handleCopy(); return; }
        props.onKeyDown(e);
      }}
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
              placeholder={typeof props.subtitle === "string" && props.subtitle ? props.subtitle : "speak freely..."}
              value={freeText()}
              onInput={e => setFreeText(e.currentTarget.value)}
              onKeyDown={handleFreeKeyDown}
              onClick={e => e.stopPropagation()}
            />
          </div>
        }
      >
        <div class="flex flex-col gap-1">
          <div class="flex items-center gap-4">
            <span class="font-cinzel text-sm text-gold tracking-widest whitespace-nowrap">
              {props.label}
            </span>
            <Show when={props.action?.type === "copy"}>
              <span class="font-body text-[10px] tracking-wider" style="color: rgba(201,168,76,0.4)">
                {copied() ? "COPIED" : "COPY"}
              </span>
            </Show>
            <Show when={!props.action}>
              <span class="font-body text-xs text-muted flex items-center gap-1">
                {props.subtitle}
              </span>
            </Show>
          </div>
          <Show when={props.action?.type === "copy"}>
            <code class="font-mono text-[11px] tracking-wide" style="color: rgba(232,220,190,0.35)">
              {props.action!.value}
            </code>
          </Show>
          <Show when={props.action?.type === "interrupt"}>
            <span class="font-body text-xs text-muted italic">{props.action!.value}</span>
          </Show>
        </div>
      </Show>
    </div>
  );
}
