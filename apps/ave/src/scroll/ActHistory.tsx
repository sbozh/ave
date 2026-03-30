import { For, Show, type JSX } from "solid-js";
import { useSwipeEngine } from "@ave/swipes/solid";
import type { StageData, StageMessage } from "./types";
import { speakerName, speakerRole } from "./speakers";

const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

const BUBBLE = {
  ave: {
    name:   "rgba(201,168,76,0.4)",
    line:   "rgba(201,168,76,0.15)",
    border: "rgba(201,168,76,0.10)",
    bg:     "rgba(201,168,76,0.025)",
    text:   "text-gold",
    font:   "font-cinzel text-base tracking-wide leading-relaxed",
  },
  user: {
    name:   "rgba(232,220,190,0.35)",
    line:   "rgba(232,220,190,0.1)",
    border: "rgba(232,220,190,0.08)",
    bg:     "rgba(232,220,190,0.015)",
    text:   "rgba(232,220,190,0.6)",
    font:   "font-body text-sm italic tracking-wide leading-relaxed",
  },
} as const;

interface Props {
  stageId: string;
  picked?: string;
  options?: string[];
}

export function ActHistory(props: Props): JSX.Element {
  const { state, engine } = useSwipeEngine();

  const messages = () => {
    const data = state.stageData[props.stageId] as StageData | undefined;
    return data?.messages ?? [];
  };

  const stageIndex = () => engine.stageIds.indexOf(props.stageId);
  const label = () => `ACT ${ROMAN[stageIndex()] ?? stageIndex() + 1}`;

  return (
    <div class="flex flex-col gap-4 w-full">
      <div class="flex items-center gap-3 w-full">
        <div class="h-px flex-1" style="background: rgba(201,168,76,0.15)" />
        <span class="font-cinzel text-[10px] tracking-[0.3em] uppercase"
              style="color: rgba(201,168,76,0.5)">
          {label()}
        </span>
        <div class="h-px flex-1" style="background: rgba(201,168,76,0.15)" />
      </div>

      <div class="flex flex-col gap-3 px-2 min-w-0">
        <For each={messages()}>
          {(m) => {
            const role = speakerRole(m.speaker);
            if (role === "event") return <EventLine msg={m} />;
            return <ChatBubble msg={m} />;
          }}
        </For>
      </div>

      <Show when={props.options?.length}>
        <div class="flex flex-col gap-2 px-2">
          <For each={props.options}>
            {(opt) => {
              const isPicked = () => opt === props.picked;
              return (
                <div class="px-4 py-2.5 rounded-xl"
                     style={`
                       background: rgba(201,168,76,0.025);
                       border: 1px solid rgba(201,168,76,${isPicked() ? "0.15" : "0.06"});
                       opacity: ${isPicked() ? 1 : 0.5};
                     `}>
                  <span class="font-cinzel text-sm tracking-widest"
                        style={`color: rgba(201,168,76,${isPicked() ? "0.7" : "0.35"})`}>
                    {opt}
                  </span>
                </div>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  );
}

function ChatBubble(props: { msg: StageMessage }): JSX.Element {
  const role = () => speakerRole(props.msg.speaker);
  const isUser = () => role() === "user";
  const s = () => isUser() ? BUBBLE.user : BUBBLE.ave;
  const name = () => speakerName(props.msg.speaker);

  return (
    <div class={`flex flex-col gap-1.5 min-w-0 ${isUser() ? "items-end" : "items-start"}`}>
      <div class={`flex items-center gap-2 ${isUser() ? "flex-row-reverse" : ""}`}>
        <span class="font-cinzel text-[8px] tracking-[0.4em] uppercase"
              style={`color: ${s().name}`}>
          {name()}
        </span>
        <div class="h-px w-8" style={`background: ${s().line}`} />
      </div>
      <div
        class={`max-w-[88%] px-4 py-2.5 ${isUser()
          ? "rounded-tl-xl rounded-bl-xl rounded-br-sm text-right"
          : "rounded-tr-xl rounded-br-xl rounded-bl-sm"
        }`}
        style={`background: ${s().bg}; border: 1px solid ${s().border}`}
      >
        <p class={s().font}
           style={isUser() ? `color: ${s().text}` : undefined}>
          {props.msg.content}
        </p>
      </div>
    </div>
  );
}

function EventLine(props: { msg: StageMessage }): JSX.Element {
  const name = () => speakerName(props.msg.speaker);

  return (
    <div class="flex flex-col gap-1 w-full">
      <div class="flex items-center gap-3 w-full">
        <div class="h-px flex-1" style="background: rgba(201,168,76,0.12)" />
        <span class="font-cinzel text-[7px] tracking-[0.35em] uppercase whitespace-nowrap"
              style="color: rgba(201,168,76,0.35)">
          {name()}
        </span>
        <div class="h-px flex-1" style="background: rgba(201,168,76,0.12)" />
      </div>
      <p class="font-body text-xs italic leading-relaxed text-center"
         style="color: rgba(232,220,190,0.45)">
        {props.msg.content}
      </p>
    </div>
  );
}
