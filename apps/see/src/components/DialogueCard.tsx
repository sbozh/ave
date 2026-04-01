/**
 * DialogueCard — BG3-style selectable option card.
 *
 * Supports three card action types (parsed from scroll syntax):
 *   - COPY("text")      — copies text to clipboard, shows COPY/COPIED stamp
 *   - CLARIFY("text")   — informational, italic subtitle + CLARIFY stamp
 *   - INTERRUPT("text") — overrides {free} card placeholder + INTERRUPT stamp
 *
 * Layout: label left, action stamp right (justify-between).
 * Action value text appears as a second line below the label.
 */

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
    try { await navigator.clipboard.writeText(props.action.value); } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    props.onSelect(props.label);
  }

  function handleClick() {
    if (props.free) return;
    if (props.action?.type === "copy") { handleCopy(); return; }
    props.onSelect(props.label);
  }

  const stampLabel = () => {
    if (!props.action) return null;
    if (props.action.type === "copy") return copied() ? "COPIED" : "COPY";
    if (props.action.type === "clarify") return "CLARIFY";
    if (props.action.type === "interrupt") return "INTERRUPT";
    return null;
  };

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
            <span class="font-mono" style="font-size: 14px; color: var(--gold-dim)">›</span>
            <input
              ref={inputRef}
              class="ave-input flex-1 font-body py-0.5"
              style="font-size: 14px; border-bottom: none;"
              placeholder={typeof props.subtitle === "string" && props.subtitle ? props.subtitle : "speak freely..."}
              value={freeText()}
              onInput={e => setFreeText(e.currentTarget.value)}
              onKeyDown={handleFreeKeyDown}
              onClick={e => e.stopPropagation()}
            />
            <Show when={stampLabel()}>
              <span class="action-stamp">{stampLabel()}</span>
            </Show>
          </div>
        }
      >
        <div class="flex flex-col gap-1.5 w-full">
          <div class="flex items-center justify-between w-full">
            <span class="font-cinzel text-gold tracking-widest whitespace-nowrap"
                  style="font-size: 14px">
              {props.label}
            </span>
            <Show when={stampLabel()}>
              <span class="action-stamp">{stampLabel()}</span>
            </Show>
            <Show when={!props.action && props.subtitle}>
              <span class="font-body text-muted" style="font-size: 13px">
                {props.subtitle}
              </span>
            </Show>
          </div>
          <Show when={props.action?.type === "copy"}>
            <code class="font-mono tracking-wide" style="font-size: 12px; color: var(--muted)">
              {props.action!.value}
            </code>
          </Show>
          <Show when={props.action?.type === "clarify"}>
            <span class="font-fell italic" style="font-size: 13px; color: var(--muted)">
              {props.action!.value}
            </span>
          </Show>
          <Show when={props.action?.type === "interrupt"}>
            <span class="font-fell italic" style="font-size: 13px; color: var(--muted)">
              {props.action!.value}
            </span>
          </Show>
        </div>
      </Show>
    </div>
  );
}
