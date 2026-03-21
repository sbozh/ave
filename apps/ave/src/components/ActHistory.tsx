import { For, Show, type JSX } from "solid-js";
import { session, actLabel, speakerName, type Message } from "../state/session";

/** Per-speaker visual style — extend when new speakers join */
const SPEAKER_STYLE: Record<string, {
  name:   string;  // color for speaker label
  border: string;  // bubble border
  bg:     string;  // bubble background
  text:   string;  // content text color
}> = {
  ave: {
    name:   "rgba(201,168,76,0.6)",
    border: "rgba(201,168,76,0.18)",
    bg:     "rgba(201,168,76,0.04)",
    text:   "rgba(232,220,190,0.7)",
  },
  user: {
    name:   "rgba(232,220,190,0.4)",
    border: "rgba(232,220,190,0.1)",
    bg:     "rgba(232,220,190,0.025)",
    text:   "rgba(232,220,190,0.55)",
  },
  apollo: {
    name:   "rgba(160,190,220,0.6)",
    border: "rgba(160,190,220,0.15)",
    bg:     "rgba(160,190,220,0.03)",
    text:   "rgba(200,215,230,0.6)",
  },
};

const DEFAULT_STYLE = {
  name:   "rgba(201,168,76,0.4)",
  border: "rgba(201,168,76,0.12)",
  bg:     "rgba(201,168,76,0.03)",
  text:   "rgba(232,220,190,0.5)",
};

function styleFor(speaker: string) {
  return SPEAKER_STYLE[speaker] ?? DEFAULT_STYLE;
}

interface Props {
  act: number;
}

export function ActHistory(props: Props): JSX.Element {
  const messages = () => session.messages.filter(m => m.act === props.act);

  return (
    <div class="flex flex-col gap-5 w-full">
      {/* Act header */}
      <div class="flex items-center gap-3 w-full">
        <div class="h-px flex-1" style="background: rgba(201,168,76,0.15)" />
        <span class="font-cinzel text-[10px] tracking-[0.3em] uppercase"
              style="color: rgba(201,168,76,0.5)">
          {actLabel(props.act)}
        </span>
        <div class="h-px flex-1" style="background: rgba(201,168,76,0.15)" />
      </div>

      {/* Messages */}
      <div class="flex flex-col gap-3 px-1">
        <For each={messages()}>
          {(msg) => (
            <Show when={msg.role !== "event"} fallback={<EventLine msg={msg} />}>
              <ChatBubble msg={msg} />
            </Show>
          )}
        </For>
      </div>
    </div>
  );
}

function ChatBubble(props: { msg: Message }): JSX.Element {
  const isUser = () => props.msg.role === "user";
  const style  = () => styleFor(props.msg.speaker);
  const name   = () => speakerName(props.msg.speaker);

  return (
    <div class={`flex flex-col gap-1.5 ${isUser() ? "items-end" : "items-start"}`}>
      {/* Speaker label */}
      <div class={`flex items-center gap-2 ${isUser() ? "flex-row-reverse" : ""}`}>
        <span class="font-cinzel text-[8px] tracking-[0.4em] uppercase"
              style={`color: ${style().name}`}>
          {name()}
        </span>
        <div class="h-px w-6" style={`background: ${style().border}`} />
      </div>

      {/* Bubble */}
      <div
        class={`max-w-[88%] px-4 py-3 ${isUser() ? "rounded-tl-xl rounded-bl-xl rounded-br-sm" : "rounded-tr-xl rounded-br-xl rounded-bl-sm"}`}
        style={`
          background: ${style().bg};
          border: 1px solid ${style().border};
          box-shadow: 0 1px 8px rgba(0,0,0,0.15);
        `}
      >
        <p class={`font-body text-sm leading-relaxed ${isUser() ? "text-right italic" : ""}`}
           style={`color: ${style().text}`}>
          {props.msg.content}
        </p>
      </div>
    </div>
  );
}

function EventLine(props: { msg: Message }): JSX.Element {
  const style = () => styleFor(props.msg.speaker);
  const name  = () => speakerName(props.msg.speaker);

  return (
    <div class="flex items-center gap-3 w-full py-1">
      <div class="h-px flex-1" style={`background: ${style().border}`} />
      <span class="font-cinzel text-[7px] tracking-[0.35em] uppercase whitespace-nowrap"
            style={`color: ${style().name}; opacity: 0.6`}>
        {name()} · {props.msg.content}
      </span>
      <div class="h-px flex-1" style={`background: ${style().border}`} />
    </div>
  );
}
