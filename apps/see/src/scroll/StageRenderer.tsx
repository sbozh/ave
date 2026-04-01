/**
 * StageRenderer v0.1.0 — apps/see (LCB worktree frontend)
 *
 * Single-step renderer for the AVE onboarding flow.
 * Renders one stage with: title, AVE › input prompt, tagline, cards.
 *
 * Data flow:
 *   scroll.md → parse() → AST → compile() → SwipeProvider → StageRenderer
 *   → user interaction → SubmitStage → engine transitions
 *
 * Card actions:
 *   - COPY("text")      — copies to clipboard
 *   - CLARIFY("text")   — informational subtitle
 *   - INTERRUPT("text") — overrides {free} placeholder
 *
 * History system disabled — will be rebuilt in this app as the Curia inspector.
 */

import { createSignal, For, onMount, Show, type JSX } from "solid-js";
import { useSwipeEngine } from "@ave/swipes/solid";
import type { StageNode, ContentNode, HeadingNode, DialogueNode, CardsNode, FreeNode, ActNode, CustomNode } from "@ave/scroll-parser";
import { findNode, findNodes, hasInput } from "@ave/scroll-parser";
import type { StageData } from "./types";
import { InlineRenderer } from "./InlineRenderer";
import { SubmitStage, SubmitFree } from "./commands";
import { DialogueCard } from "../components/DialogueCard";

/** Animation timing constants. */
const T = {
  screenSwapMs: 300,
  fadeUpSubtitleMs: 150,
  focusDeferMs: 50,
  cardSelectMs: 280,
};

interface Props {
  stage: StageNode;
  stageIndex: number;
  totalStages: number;
}

export function StageRenderer(props: Props): JSX.Element {
  const { state, engine } = useSwipeEngine();

  const allVars = (): Record<string, string> => {
    const vars: Record<string, string> = {};
    for (const id of engine.stageIds) {
      const data = state.stageData[id] as StageData | undefined;
      if (data?.values) Object.assign(vars, data.values);
    }
    return vars;
  };

  const heading = () => findNode(props.stage, "heading");
  const dialogues = () => findNodes(props.stage, "dialogue");
  const cards = () => findNode(props.stage, "cards");
  const isInputStage = hasInput(props.stage);

  if (isInputStage) {
    return <InputStageView stage={props.stage} heading={heading()!} dialogues={dialogues()} cards={cards()} allVars={allVars} />;
  }
  if (cards()) {
    return <CardsStageView stage={props.stage} heading={heading()} cards={cards()!} allVars={allVars} />;
  }

  return (
    <div class="flex-1 relative z-10 w-full max-w-lg flex flex-col pt-10 gap-4">
      <For each={props.stage.children}>
        {(node) => <ContentRenderer node={node} vars={allVars()} stageId={props.stage.id} />}
      </For>
    </div>
  );
}

// ─── Input Stage ────────────────────────────────────────────────
//
// Layout:
//   1. "Introduce yourself" — title heading (h1, no input)
//   2. AVE › [________] — terminal prompt (h2 with {input:...})
//   3. "The empire remembers..." — tagline paragraph
//   4. Cards below — COPY / CLARIFY action options
//
// Enter on input → focuses first card (doesn't auto-transition).

function InputStageView(props: {
  stage: StageNode;
  heading: HeadingNode;
  dialogues: DialogueNode[];
  cards?: CardsNode;
  allVars: () => Record<string, string>;
}): JSX.Element {
  const { dispatch, engine } = useSwipeEngine();
  const [input, setInput] = createSignal("");
  const [exiting, setExiting] = createSignal(false);
  let inputRef: HTMLInputElement | undefined;
  const cardRefs: HTMLDivElement[] = [];

  const nextStageId = () => engine.graph.stages.get(props.stage.id)?.transitions.next;
  const hasCards = () => !!props.cards?.items.length;

  // Find the heading containing {input:...}
  const inputHeading = () => {
    for (const child of props.stage.children) {
      if (child.type === "heading") {
        for (const inline of child.children) {
          if (inline.type === "input") return { heading: child, expr: inline };
        }
      }
    }
    return null;
  };

  // Title heading = heading WITHOUT input expression
  const titleHeading = () => {
    const ih = inputHeading();
    for (const child of props.stage.children) {
      if (child.type === "heading" && child !== ih?.heading) return child;
    }
    return null;
  };

  onMount(() => {
    if (inputRef) setTimeout(() => inputRef?.focus(), 50);
  });

  function getDisplayName() {
    return input().trim() || inputHeading()?.expr.attrs.placeholder || "Peregrini";
  }

  function submitWithCard(cardLabel: string) {
    const ih = inputHeading();
    const name = ih?.expr.name ?? "input";
    const displayName = getDisplayName();
    setExiting(true);
    setTimeout(() => {
      dispatch(SubmitStage(
        props.stage.id,
        { [name]: displayName, command: cardLabel },
        [
          { speaker: "user", content: displayName },
          { speaker: "user", content: cardLabel },
          { speaker: "action", content: `Session opened for ${displayName}.` },
        ],
        nextStageId()!,
      ));
    }, T.screenSwapMs);
  }

  const paragraphs = () => props.stage.children.filter((n) => n.type === "paragraph");

  // Live vars — includes current input value before submission
  const liveVars = (): Record<string, string> => {
    const vars = { ...props.allVars() };
    const ih = inputHeading();
    if (ih) vars[ih.expr.name] = getDisplayName();
    return vars;
  };

  return (
    <div class="relative z-10 flex-1 flex flex-col items-center w-full max-w-lg">
      <div class="flex-1 flex flex-col items-center justify-center w-full"
           style="animation: fade-up 0.5s ease">
        <div class={`flex flex-col items-center w-full ${exiting() ? "greeting-exit" : ""}`} style="gap: 20px">

          {/* Title — "Introduce yourself" */}
          <Show when={titleHeading()}>
            <h2 class="font-fell italic text-center"
                style="font-size: 16px; color: var(--muted); letter-spacing: 0.08em; animation: fade-up 0.4s ease both">
              <InlineRenderer nodes={titleHeading()!.children} vars={liveVars()} />
            </h2>
          </Show>

          {/* AVE › [input] */}
          <Show when={inputHeading()}>
            <div class="flex items-baseline gap-0 w-full max-w-[400px]"
                 style="animation: fade-up 0.45s ease both">
              <span class="font-mono text-gold shrink-0" style="font-size: 20px; font-weight: 500; letter-spacing: 0.05em">
                AVE<span style="color: var(--gold-dim); margin: 0 6px">›</span>
              </span>
              <input
                ref={inputRef}
                class="ave-input flex-1 pb-1"
                style="font-size: 20px"
                placeholder={inputHeading()!.expr.attrs.placeholder ?? ""}
                maxLength={Number(inputHeading()!.expr.attrs.maxLength) || 24}
                onInput={(e) => setInput(e.currentTarget.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && hasCards()) cardRefs[0]?.focus(); }}
              />
            </div>
          </Show>

          {/* Tagline */}
          <For each={paragraphs()}>
            {(p) => (
              <p class="font-fell italic text-center"
                 style={`font-size: 14px; color: var(--gold-dim); letter-spacing: 0.04em; animation: fade-up 0.5s ease ${T.fadeUpSubtitleMs}ms both`}>
                <InlineRenderer nodes={p.children} vars={liveVars()} />
              </p>
            )}
          </For>

          {/* Cards */}
          <Show when={hasCards()}>
            <div class="mt-2 w-full flex flex-col gap-3"
                 style={`animation: fade-up 0.5s ease ${T.fadeUpSubtitleMs + 100}ms both`}>
              <For each={props.cards!.items}>
                {(card, i) => (
                  <DialogueCard
                    label={card.label}
                    subtitle={card.subtitle}
                    index={i() + 1}
                    selected={false}
                    free={card.free}
                    action={card.action ? {
                      ...card.action,
                      value: card.action.value.replace(/\{(\w+)\}/g, (_, k) => liveVars()[k] ?? `{${k}}`),
                    } : undefined}
                    onSelect={(val) => submitWithCard(val || card.label)}
                    onKeyDown={(e) => {
                      const items = props.cards!.items;
                      if (e.key === "ArrowDown") { e.preventDefault(); cardRefs[(i() + 1) % items.length]?.focus(); }
                      if (e.key === "ArrowUp") { e.preventDefault(); cardRefs[(i() - 1 + items.length) % items.length]?.focus(); }
                      if (e.key === "Enter" && !card.free) submitWithCard(card.label);
                    }}
                    ref={(el) => { cardRefs[i()] = el; }}
                  />
                )}
              </For>
            </div>
          </Show>
        </div>
      </div>
    </div>
  );
}

// ─── Cards Stage (standalone) ───────────────────────────────────

function CardsStageView(props: {
  stage: StageNode;
  heading?: HeadingNode;
  cards: CardsNode;
  allVars: () => Record<string, string>;
}): JSX.Element {
  const { dispatch, engine } = useSwipeEngine();
  const [freeMode, setFreeMode] = createSignal(false);
  const cardRefs: HTMLDivElement[] = [];

  const nextStageId = () => engine.graph.stages.get(props.stage.id)?.transitions.next;

  onMount(() => { setTimeout(() => cardRefs[0]?.focus(), T.focusDeferMs); });

  function handleSelect(value: string) {
    setTimeout(() => {
      dispatch(SubmitStage(
        props.stage.id,
        { command: value },
        [{ speaker: "user", content: value }, { speaker: "action", content: "recorded." }],
        nextStageId()!,
      ));
    }, T.cardSelectMs);
  }

  function handleFreeSubmit(text: string) {
    dispatch(SubmitFree(props.stage.id, text, [
      { speaker: "user", content: text },
      { speaker: "action", content: "free exchange opened." },
    ]));
  }

  return (
    <div class="flex-1 relative z-10 w-full max-w-lg flex flex-col h-full">
      <Show when={props.heading}>
        <div class="pt-10 flex flex-col items-center">
          <h1 class="font-cinzel text-3xl font-semibold text-gold tracking-widest"
              style="text-shadow: 0 0 40px rgba(200,169,110,0.2)">
            <InlineRenderer nodes={props.heading!.children} vars={props.allVars()} />
          </h1>
        </div>
      </Show>

      <Show when={!freeMode()}>
        <div class="mt-auto pb-8 flex flex-col gap-3">
          <For each={props.cards.items}>
            {(card, i) => (
              <DialogueCard
                label={card.label}
                subtitle={card.subtitle}
                index={i() + 1}
                selected={false}
                free={card.free}
                action={card.action ? {
                  ...card.action,
                  value: card.action.value.replace(/\{(\w+)\}/g, (_, k) => props.allVars()[k] ?? `{${k}}`),
                } : undefined}
                onSelect={(val) => {
                  if (card.free) { if (val) handleFreeSubmit(val); else setFreeMode(true); }
                  else handleSelect(val);
                }}
                onKeyDown={(e) => {
                  const items = props.cards.items;
                  if (e.key === "ArrowDown") { e.preventDefault(); cardRefs[(i() + 1) % items.length]?.focus(); }
                  if (e.key === "ArrowUp") { e.preventDefault(); cardRefs[(i() - 1 + items.length) % items.length]?.focus(); }
                  if (e.key === "Enter" && !card.free) handleSelect(card.label);
                }}
                ref={(el) => { cardRefs[i()] = el; }}
              />
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}

// ─── Content Renderer (fallback) ────────────────────────────────

function ContentRenderer(props: { node: ContentNode; vars: Record<string, string>; stageId?: string }): JSX.Element {
  switch (props.node.type) {
    case "heading":
      return (
        <h1 class="font-cinzel text-3xl font-semibold text-gold tracking-widest">
          <InlineRenderer nodes={props.node.children} vars={props.vars} />
        </h1>
      );
    case "paragraph":
      return (
        <p class="font-body text-parchment leading-relaxed" style="font-size: 15px">
          <InlineRenderer nodes={props.node.children} vars={props.vars} />
        </p>
      );
    case "custom":
      return (
        <div class="flex flex-col gap-2 w-full px-4 py-3 rounded-lg"
             style="background: rgba(200,169,110,0.02); border: 1px dashed var(--border)">
          <span class="font-mono uppercase" style="font-size: 9px; letter-spacing: 0.15em; color: var(--gold-dim)">
            :::{(props.node as CustomNode).directive}
          </span>
        </div>
      );
    default:
      return <></>;
  }
}
