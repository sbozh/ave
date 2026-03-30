import { createSignal, For, onMount, Show, type JSX } from "solid-js";
import { useSwipeEngine, useStageData } from "@ave/swipes/solid";
import { SwipeNext } from "@ave/swipes";
import type { StageNode, ContentNode, HeadingNode, DialogueNode, CardsNode, MemoNode } from "@ave/scroll-parser";
import { findNode, findNodes, hasInput } from "@ave/scroll-parser";
import type { StageData } from "./types";
import { InlineRenderer } from "./InlineRenderer";
import { SubmitStage } from "./commands";
import { speakerName } from "./speakers";
import { TRANSITION } from "../animations/config";
import { DialogScene, type ScriptLine, type CompletionResult } from "../components/DialogScene";
import { DialogueCard } from "../components/DialogueCard";
import { ActHistory } from "./ActHistory";

interface Props {
  stage: StageNode;
  stageIndex: number;
  totalStages: number;
}

/**
 * Generic renderer for one scroll stage.
 * Reads AST nodes and renders the appropriate UI.
 */
export function StageRenderer(props: Props): JSX.Element {
  const { state, engine } = useSwipeEngine();
  const stageData = useStageData<StageData>(props.stage.id);
  const isCompleted = () => {
    const myIdx = engine.stageIds.indexOf(props.stage.id);
    const currentIdx = engine.stageIds.indexOf(state.currentStage);
    return currentIdx > myIdx;
  };

  // Collect all var values from all prior stages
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
  const memo = () => findNode(props.stage, "memo");
  const isInputStage = hasInput(props.stage);

  // Route to the right sub-renderer
  if (isInputStage) {
    return <InputStageView stage={props.stage} heading={heading()!} dialogues={dialogues()} allVars={allVars} isCompleted={isCompleted} />;
  }
  if (cards()) {
    return <CardsStageView stage={props.stage} heading={heading()} cards={cards()!} allVars={allVars} isCompleted={isCompleted} />;
  }
  if (memo()) {
    return <MemoStageView stage={props.stage} memo={memo()!} allVars={allVars} />;
  }

  // Fallback: render raw content
  return (
    <div class="flex-1 relative z-10 w-full max-w-lg flex flex-col pt-10">
      <For each={props.stage.children}>
        {(node) => <ContentRenderer node={node} vars={allVars()} />}
      </For>
    </div>
  );
}

// ─── Input Stage (greeting/name entry) ─────────────────────────

function InputStageView(props: {
  stage: StageNode;
  heading: HeadingNode;
  dialogues: DialogueNode[];
  allVars: () => Record<string, string>;
  isCompleted: () => boolean;
}): JSX.Element {
  const { dispatch, engine } = useSwipeEngine();
  const [input, setInput] = createSignal("");
  const [exiting, setExiting] = createSignal(false);
  const [dialogActive, setDialogActive] = createSignal(false);
  let inputRef: HTMLInputElement | undefined;

  const mainDialogue = () => props.dialogues.find((d) => !d.modifier);
  const triggerDialogue = () => props.dialogues.find((d) => d.modifier === "trigger");
  const nextStageId = () => {
    const node = engine.graph.stages.get(props.stage.id);
    return node?.transitions.next;
  };

  // Find the input expression in heading
  const inputExpr = () => {
    for (const child of props.heading.children) {
      if (child.type === "input") return child;
    }
    return null;
  };

  onMount(() => {
    if (!props.isCompleted()) setTimeout(() => inputRef?.focus(), 50);
  });

  function confirm() {
    if (exiting() || dialogActive()) return;
    const trimmed = input().trim();
    if (!trimmed) {
      if (mainDialogue()) {
        setDialogActive(true);
        return;
      }
    }

    const name = inputExpr()?.name ?? "input";
    const displayName = trimmed || inputExpr()?.attrs.placeholder || "Peregrini";
    setExiting(true);
    setTimeout(() => {
      dispatch(SubmitStage(
        props.stage.id,
        { [name]: displayName },
        [
          { speaker: "kagurame", content: "Ave, …?" },
          { speaker: "user", content: displayName },
          { speaker: "action", content: `Session opened for ${displayName}.` },
        ],
        nextStageId()!,
      ));
    }, TRANSITION.screenSwapMs);
  }

  function handleDialogComplete(result: CompletionResult) {
    const name = inputExpr()?.name ?? "input";
    const displayName = result.freeText?.trim() || inputExpr()?.attrs.placeholder || "Peregrini";
    const msgs: { speaker: string; content: string }[] = [];

    const main = mainDialogue();
    if (main) {
      for (const line of main.lines) {
        msgs.push({ speaker: line.speaker, content: line.text });
      }
    }
    if (result.skipped) msgs.push({ speaker: "action", content: "dialog skipped" });

    const trigger = triggerDialogue();
    if (result.triggerFired && trigger) {
      msgs.push({ speaker: "user", content: "I'm thinking..." });
      for (const line of trigger.lines) {
        msgs.push({ speaker: line.speaker, content: line.text });
      }
    }
    if (result.freeText?.trim()) msgs.push({ speaker: "user", content: result.freeText.trim() });
    msgs.push({ speaker: "action", content: `Session opened for ${displayName}.` });

    setExiting(true);
    setTimeout(() => {
      dispatch(SubmitStage(props.stage.id, { [name]: displayName }, msgs, nextStageId()!));
    }, TRANSITION.screenSwapMs);
  }

  // Convert AST dialogue lines to ScriptLine[]
  const scriptLines = (): ScriptLine[] =>
    mainDialogue()?.lines.map((l) => ({ speaker: l.speaker, text: l.text })) ?? [];
  const triggerLines = (): ScriptLine[] =>
    triggerDialogue()?.lines.map((l) => ({ speaker: l.speaker, text: l.text })) ?? [];

  // Paragraph nodes for subtitle text
  const paragraphs = () => props.stage.children.filter((n) => n.type === "paragraph");

  return (
    <div class="relative z-10 flex-1 flex flex-col items-center w-full max-w-lg">
      <Show when={!props.isCompleted()} fallback={
        <div class="flex-1 flex flex-col w-full pt-10 pb-8 overflow-y-auto">
          <ActHistory stageId={props.stage.id} />
        </div>
      }>
        <div class={`flex-1 flex flex-col items-center w-full pt-24 ${dialogActive() ? "justify-start" : "justify-center"}`}
             style="animation: fade-up 0.5s ease">
          <div class={`flex flex-col items-center gap-4 w-full ${exiting() ? "greeting-exit" : ""}`}>
            <Show when={!dialogActive()} fallback={
              <DialogScene
                script={scriptLines()}
                triggerScript={triggerLines().length > 0 ? triggerLines() : undefined}
                onComplete={handleDialogComplete}
              />
            }>
              {/* Heading — render text parts, replace input expr with <input> */}
              <h1 class="font-cinzel text-4xl font-semibold text-gold tracking-widest"
                  style="text-shadow: 0 0 40px rgba(201,168,76,0.25)">
                <InlineRenderer
                  nodes={props.heading.children}
                  vars={props.allVars()}
                  onInput={(name, attrs) => (
                    <input
                      ref={inputRef}
                      class="ave-input font-cinzel text-lg w-full max-w-[260px] text-center pb-1"
                      placeholder={attrs.placeholder ?? ""}
                      maxLength={Number(attrs.maxLength) || 24}
                      onInput={(e) => setInput(e.currentTarget.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") confirm(); }}
                      onBlur={confirm}
                    />
                  )}
                />
              </h1>

              {/* Subtitle paragraphs */}
              <For each={paragraphs()}>
                {(p) => (
                  <p class="font-body text-xs italic text-muted tracking-wide text-center"
                     style={`animation: fade-up 0.5s ease ${TRANSITION.fadeUpSubtitleMs}ms both`}>
                    <InlineRenderer nodes={p.children} vars={props.allVars()} />
                  </p>
                )}
              </For>
            </Show>
          </div>
        </div>
      </Show>
    </div>
  );
}

// ─── Cards Stage (command selection) ───────────────────────────

function CardsStageView(props: {
  stage: StageNode;
  heading?: HeadingNode;
  cards: CardsNode;
  allVars: () => Record<string, string>;
  isCompleted: () => boolean;
}): JSX.Element {
  const { dispatch, engine, state } = useSwipeEngine();
  const stageData = useStageData<StageData>(props.stage.id);
  const [executing, setExecuting] = createSignal(false);
  const executed = () => !!stageData()?.values?.command;
  const cardRefs: HTMLDivElement[] = [];
  let arrowRef: HTMLDivElement | undefined;

  const nextStageId = () => {
    const node = engine.graph.stages.get(props.stage.id);
    return node?.transitions.next;
  };

  onMount(() => {
    setTimeout(
      () => (executed() ? arrowRef : cardRefs[0])?.focus(),
      TRANSITION.focusDeferMs,
    );
  });

  function handleSelect(value: string) {
    setExecuting(true);
    setTimeout(() => {
      dispatch(SubmitStage(
        props.stage.id,
        { command: value },
        [
          { speaker: "kagurame", content: "Choose your path." },
          { speaker: "user", content: value },
          { speaker: "action", content: "recorded to memo." },
        ],
        nextStageId()!,
      ));
      setExecuting(false);
      setTimeout(() => arrowRef?.focus(), 80);
    }, TRANSITION.cardSelectMs);
  }

  const allItems = () => props.cards.items;

  function handleKeyDown(e: KeyboardEvent, index: number) {
    const items = allItems();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      cardRefs[(index + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      cardRefs[(index - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Enter") {
      const card = items[index];
      if (!card.free && card.label) handleSelect(card.label);
    }
  }

  return (
    <div class="flex-1 relative z-10 w-full max-w-lg flex flex-col h-full">
      <Show when={props.heading}>
        <div class="pt-10 flex flex-col items-center">
          <h1 class="font-cinzel text-3xl font-semibold text-gold tracking-widest"
              style="text-shadow: 0 0 40px rgba(201,168,76,0.25)">
            <InlineRenderer nodes={props.heading!.children} vars={props.allVars()} />
          </h1>
        </div>
      </Show>

      <Show
        when={!executed()}
        fallback={
          <div class="flex-1 flex flex-col w-full overflow-hidden">
            <div class="flex-1 overflow-y-auto pt-6 pb-4">
              <ActHistory
                stageId={props.stage.id}
                picked={stageData()?.values?.command}
                options={props.cards.items.filter((c) => !c.free).map((c) => c.label)}
              />
            </div>
            <Show when={nextStageId()}>
              <div class="pb-8 pt-2 flex flex-col gap-2">
                <div
                  ref={(el) => { arrowRef = el; }}
                  tabIndex={0}
                  class="card px-5 py-4 focus:outline-none flex items-center justify-between"
                  onClick={() => dispatch(SwipeNext())}
                  onKeyDown={(e) => { if (e.key === "Enter") dispatch(SwipeNext()); }}
                >
                  <div class="flex items-baseline gap-4">
                    <span class="font-cinzel text-sm text-gold tracking-widest">Session record</span>
                    <span class="font-body text-xs text-muted">view memo ↓</span>
                  </div>
                  <span class="font-cinzel text-gold/50 text-base leading-none">↓</span>
                </div>
              </div>
            </Show>
          </div>
        }
      >
        <div class="mt-auto pb-8 flex flex-col gap-2">
          <For each={allItems()}>
            {(card, i) => (
              <DialogueCard
                label={card.label}
                subtitle={card.subtitle}
                index={i() + 1}
                selected={false}
                free={card.free}
                onSelect={handleSelect}
                onKeyDown={(e) => handleKeyDown(e, i())}
                ref={(el) => { cardRefs[i()] = el; }}
              />
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}

// ─── Memo Stage (session record) ───────────────────────────────

function MemoStageView(props: {
  stage: StageNode;
  memo: MemoNode;
  allVars: () => Record<string, string>;
}): JSX.Element {
  const { state, engine } = useSwipeEngine();

  const stagesWithMessages = () => {
    const result: { stageId: string; index: number }[] = [];
    for (let i = 0; i < engine.stageIds.length; i++) {
      const id = engine.stageIds[i];
      const data = state.stageData[id] as StageData | undefined;
      if (data?.messages?.length) result.push({ stageId: id, index: i });
    }
    return result;
  };

  const userName = () => props.allVars().name ?? "";

  // Find cards data for option display
  const cardsStageData = () => {
    for (const id of engine.stageIds) {
      const data = state.stageData[id] as StageData | undefined;
      if (data?.values?.command) return data;
    }
    return undefined;
  };

  return (
    <div class="flex-1 relative z-10 w-full max-w-lg flex flex-col h-full overflow-hidden">
      <div class="pt-10 pb-6 flex flex-col items-center gap-3 shrink-0">
        <div class="flex items-center gap-3 w-full">
          <div class="h-px flex-1" style="background: rgba(201,168,76,0.15)" />
          <span class="font-cinzel text-xs tracking-[0.5em] uppercase"
                style="color: rgba(201,168,76,0.5)">Memo</span>
          <div class="h-px flex-1" style="background: rgba(201,168,76,0.15)" />
        </div>
        <p class="font-body text-[10px] italic tracking-wide"
           style="color: rgba(232,220,190,0.3)">
          session record — {userName()}
        </p>
      </div>

      <div class="flex-1 overflow-y-auto flex flex-col gap-8 pb-8 px-1">
        <For each={stagesWithMessages()}>
          {(entry) => (
            <ActHistory stageId={entry.stageId} />
          )}
        </For>
      </div>
    </div>
  );
}

// ─── Generic Content Renderer ──────────────────────────────────

function ContentRenderer(props: { node: ContentNode; vars: Record<string, string> }): JSX.Element {
  switch (props.node.type) {
    case "heading":
      return (
        <h1 class="font-cinzel text-3xl font-semibold text-gold tracking-widest">
          <InlineRenderer nodes={props.node.children} vars={props.vars} />
        </h1>
      );
    case "paragraph":
      return (
        <p class="font-body text-sm text-parchment leading-relaxed">
          <InlineRenderer nodes={props.node.children} vars={props.vars} />
        </p>
      );
    default:
      return <></>;
  }
}
