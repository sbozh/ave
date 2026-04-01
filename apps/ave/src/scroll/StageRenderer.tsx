import { createSignal, For, onMount, Show, type JSX } from "solid-js";
import { useSwipeEngine, useStageData } from "@ave/swipes/solid";
import { SwipeNext } from "@ave/swipes";
import type { StageNode, ContentNode, HeadingNode, DialogueNode, CardsNode, MemoNode, FreeNode, ActNode, CustomNode } from "@ave/scroll-parser";
import { findNode, findNodes, hasInput } from "@ave/scroll-parser";
import type { StageData } from "./types";
import { InlineRenderer } from "./InlineRenderer";
import { SubmitStage, SubmitFree } from "./commands";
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

  // Check for free blocks or act blocks (standalone stage with mixed content)
  const hasFree = () => !!findNode(props.stage, "free");
  const hasAct = () => !!findNode(props.stage, "act");

  if (hasFree() || hasAct()) {
    return (
      <div class="flex-1 relative z-10 w-full max-w-lg flex flex-col pt-10 gap-4">
        <For each={props.stage.children}>
          {(node) => <ContentRenderer node={node} vars={allVars()} stageId={props.stage.id} />}
        </For>
      </div>
    );
  }

  // Fallback: render raw content
  return (
    <div class="flex-1 relative z-10 w-full max-w-lg flex flex-col pt-10">
      <For each={props.stage.children}>
        {(node) => <ContentRenderer node={node} vars={allVars()} stageId={props.stage.id} />}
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
  const { dispatch, engine } = useSwipeEngine();
  const stageData = useStageData<StageData>(props.stage.id);
  const [executing, setExecuting] = createSignal(false);
  const [freeMode, setFreeMode] = createSignal(false);
  const executed = () => !!stageData()?.values?.command;
  const hasFreeExchange = () => !!stageData()?.values?.freeText;
  const cardRefs: HTMLDivElement[] = [];
  let arrowRef: HTMLDivElement | undefined;

  const nextStageId = () => {
    const node = engine.graph.stages.get(props.stage.id);
    return node?.transitions.next;
  };

  onMount(() => {
    setTimeout(
      () => (executed() || hasFreeExchange() ? arrowRef : cardRefs[0])?.focus(),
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

  function handleFreeSubmit(text: string) {
    dispatch(SubmitFree(
      props.stage.id,
      text,
      [
        { speaker: "user", content: text },
        { speaker: "action", content: "free exchange opened." },
      ],
    ));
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
        when={!executed() && !hasFreeExchange()}
        fallback={
          <div class="flex-1 flex flex-col w-full overflow-hidden">
            <div class="flex-1 overflow-y-auto pt-6 pb-4">
              <ActHistory
                stageId={props.stage.id}
                picked={stageData()?.values?.command}
                options={props.cards.items.filter((c) => !c.free).map((c) => c.label)}
              />
              {/* Show free exchange text if submitted */}
              <Show when={hasFreeExchange()}>
                <div class="px-4 py-3 mt-4 rounded-xl"
                     style="background: rgba(232,220,190,0.015); border: 1px solid rgba(232,220,190,0.08)">
                  <p class="font-body text-sm italic tracking-wide leading-relaxed"
                     style="color: rgba(232,220,190,0.6)">
                    {stageData()?.values?.freeText}
                  </p>
                </div>
                <div class="flex items-center gap-3 w-full mt-3 px-2">
                  <div class="h-px flex-1" style="background: rgba(201,168,76,0.12)" />
                  <span class="font-cinzel text-[7px] tracking-[0.35em] uppercase"
                        style="color: rgba(201,168,76,0.3)">awaiting agent</span>
                  <div class="h-px flex-1" style="background: rgba(201,168,76,0.12)" />
                </div>
              </Show>
            </div>
            <Show when={nextStageId() && executed()}>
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
        {/* Free mode: show text input */}
        <Show when={freeMode()}>
          <div class="flex-1 flex flex-col justify-end pb-8 gap-3"
               style="animation: fade-up 0.35s ease both">
            <FreeInput
              onSubmit={handleFreeSubmit}
              onBack={() => setFreeMode(false)}
            />
          </div>
        </Show>

        {/* Card selection */}
        <Show when={!freeMode()}>
          <div class="mt-auto pb-8 flex flex-col gap-2">
            <For each={allItems()}>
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
                    if (card.free) {
                      // {free} card → open free exchange mode
                      if (val) handleFreeSubmit(val);
                      else setFreeMode(true);
                    } else {
                      handleSelect(val);
                    }
                  }}
                  onKeyDown={(e) => handleKeyDown(e, i())}
                  ref={(el) => { cardRefs[i()] = el; }}
                />
              )}
            </For>
          </div>
        </Show>
      </Show>
    </div>
  );
}

/** Inline free text input used when {free} card is selected. */
function FreeInput(props: {
  onSubmit: (text: string) => void;
  onBack: () => void;
}): JSX.Element {
  const [text, setText] = createSignal("");
  let ref: HTMLTextAreaElement | undefined;

  onMount(() => setTimeout(() => ref?.focus(), 50));

  function submit() {
    const trimmed = text().trim();
    if (trimmed) props.onSubmit(trimmed);
  }

  return (
    <>
      <textarea
        ref={ref}
        class="ave-input font-body text-sm w-full min-h-[80px] p-3 resize-none"
        placeholder="speak freely..."
        value={text()}
        onInput={(e) => setText(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
          if (e.key === "Escape") props.onBack();
        }}
      />
      <div class="flex gap-2">
        <button
          class="card flex-1 px-4 py-2.5 focus:outline-none font-cinzel text-sm text-gold tracking-widest text-center"
          onClick={submit}
        >
          Submit
        </button>
        <button
          class="card px-4 py-2.5 focus:outline-none font-body text-xs text-muted tracking-widest"
          onClick={props.onBack}
        >
          Back
        </button>
      </div>
    </>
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

// ─── Free Block Renderer ───────────────────────────────────────

function FreeBlockView(props: {
  node: FreeNode;
  stageId: string;
  vars: Record<string, string>;
}): JSX.Element {
  const { dispatch, engine } = useSwipeEngine();
  const stageData = useStageData<StageData>(props.stageId);
  const [text, setText] = createSignal(props.node.userContent || "");
  const [submitted, setSubmitted] = createSignal(props.node.closed);
  let inputRef: HTMLTextAreaElement | undefined;

  const freeData = () => stageData()?.values?.freeText;

  function submit() {
    const trimmed = text().trim();
    if (!trimmed) return;
    setSubmitted(true);

    // Mutate the AST node in-place (open → closed)
    props.node.userContent = trimmed;
    props.node.closed = true;

    // Store in engine state
    const nextId = engine.graph.stages.get(props.stageId)?.transitions.next;
    if (nextId) {
      dispatch(SubmitStage(
        props.stageId,
        { freeText: trimmed },
        [
          { speaker: "user", content: trimmed },
          { speaker: "action", content: "free exchange submitted." },
        ],
        nextId,
      ));
    }
  }

  return (
    <div class="flex flex-col gap-3 w-full" style="animation: fade-up 0.4s ease both">
      <Show when={!submitted() && !freeData()} fallback={
        <div class="flex flex-col gap-2">
          <div class="px-4 py-3 rounded-xl"
               style="background: rgba(232,220,190,0.015); border: 1px solid rgba(232,220,190,0.08)">
            <p class="font-body text-sm italic tracking-wide leading-relaxed"
               style="color: rgba(232,220,190,0.6)">
              {freeData() || props.node.userContent}
            </p>
          </div>
          <Show when={props.node.agentSuggestions}>
            <div class="flex flex-col gap-1.5 px-2">
              <span class="font-cinzel text-[8px] tracking-[0.4em] uppercase"
                    style="color: rgba(201,168,76,0.4)">Agent Suggestions</span>
              <For each={props.node.agentSuggestions!}>
                {(suggestion) => (
                  <div class="px-3 py-2 rounded-lg"
                       style="background: rgba(201,168,76,0.025); border: 1px solid rgba(201,168,76,0.08)">
                    <p class="font-body text-xs leading-relaxed" style="color: rgba(201,168,76,0.6)">
                      {suggestion}
                    </p>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </div>
      }>
        <textarea
          ref={inputRef}
          class="ave-input font-body text-sm w-full min-h-[80px] p-3 resize-none"
          placeholder="speak freely..."
          value={text()}
          onInput={(e) => setText(e.currentTarget.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
        />
        <button
          class="card px-4 py-2.5 focus:outline-none font-cinzel text-sm text-gold tracking-widest"
          onClick={submit}
        >
          Submit
        </button>
      </Show>
    </div>
  );
}

// ─── Act Indicator Renderer ────────────────────────────────────

function ActIndicator(props: { node: ActNode }): JSX.Element {
  const reqCount = () => props.node.requires.length;
  // For now, all requirements start at 0 met (will be driven by context store later)
  const metCount = () => 0;
  const dots = () => Array.from({ length: reqCount() }, (_, i) => i < metCount());

  return (
    <div class="flex items-center gap-3 w-full py-2"
         style="animation: fade-up 0.4s ease both">
      <div class="h-px flex-1" style="background: rgba(201,168,76,0.12)" />
      <span class="font-cinzel text-[9px] tracking-[0.3em] uppercase"
            style="color: rgba(201,168,76,0.4)">
        ACT: {props.node.name}
      </span>
      <Show when={reqCount() > 0}>
        <span class="flex items-center gap-1">
          <For each={dots()}>
            {(met) => (
              <span class="inline-block w-1.5 h-1.5 rounded-full"
                    style={`background: rgba(201,168,76,${met ? "0.6" : "0.15"})`} />
            )}
          </For>
          <span class="font-body text-[8px] tracking-wider ml-1"
                style="color: rgba(201,168,76,0.3)">
            {metCount()}/{reqCount()}
          </span>
        </span>
      </Show>
      <div class="h-px flex-1" style="background: rgba(201,168,76,0.12)" />
    </div>
  );
}

// ─── Generic Content Renderer ──────────────────────────────────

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
        <p class="font-body text-sm text-parchment leading-relaxed">
          <InlineRenderer nodes={props.node.children} vars={props.vars} />
        </p>
      );
    case "free":
      return <FreeBlockView node={props.node} stageId={props.stageId ?? ""} vars={props.vars} />;
    case "act":
      return <ActIndicator node={props.node} />;
    case "custom":
      return <UnknownBlockFallback node={props.node} />;
    default:
      return <></>;
  }
}

/** Fallback for unregistered :::directive blocks. */
function UnknownBlockFallback(props: { node: CustomNode }): JSX.Element {
  return (
    <div class="flex flex-col gap-2 w-full px-4 py-3 rounded-xl"
         style="background: rgba(201,168,76,0.015); border: 1px dashed rgba(201,168,76,0.15)">
      <div class="flex items-center gap-2">
        <span class="font-cinzel text-[9px] tracking-[0.3em] uppercase"
              style="color: rgba(201,168,76,0.3)">
          :::{props.node.directive}
        </span>
        <Show when={props.node.modifier}>
          <span class="font-body text-[8px] tracking-wider"
                style="color: rgba(201,168,76,0.2)">
            {props.node.modifier}
          </span>
        </Show>
      </div>
      <p class="font-body text-[10px] italic" style="color: rgba(232,220,190,0.25)">
        No renderer for this block type. Build a plugin to display it.
      </p>
    </div>
  );
}
