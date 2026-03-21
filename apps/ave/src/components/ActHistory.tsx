import { For, Show, type JSX } from "solid-js";
import { session, actLabel, speakerName, speakerRole, type Message, type MessageRole } from "../state/session";

/** Visual style per role */
const ROLE_STYLE: Record<MessageRole, {
  name:   string;
  border: string;
  bg:     string;
  text:   string;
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
  event: {
    name:   "rgba(201,168,76,0.4)",
    border: "rgba(201,168,76,0.12)",
    bg:     "rgba(201,168,76,0.03)",
    text:   "rgba(232,220,190,0.5)",
  },
};

function styleFor(speaker: string) {
  return ROLE_STYLE[speakerRole(speaker)];
}

/** Alignment: user role → right, ave role → left, event → center */
function align(speaker: string): "left" | "right" | "center" {
  const role = speakerRole(speaker);
  if (role === "user") return "right";
  if (role === "ave")  return "left";
  return "center";
}

function alignClass(a: string) {
  if (a === "right")  return "items-end";
  if (a === "center") return "items-center";
  return "items-start";
}

function labelDir(a: string) {
  return a === "right" ? "flex-row-reverse" : "";
}

function bubbleRadius(a: string) {
  if (a === "right")  return "rounded-tl-xl rounded-bl-xl rounded-br-sm";
  if (a === "center") return "rounded-xl";
  return "rounded-tr-xl rounded-br-xl rounded-bl-sm";
}

// ── Components ──

interface Props { act: number }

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

      <div class="flex flex-col gap-3 px-2 min-w-0">
        <For each={messages()}>
          {(m) => (
            <Show when={speakerRole(m.speaker) !== "event"} fallback={<EventLine msg={m} />}>
              <ChatBubble msg={m} />
            </Show>
          )}
        </For>
      </div>
    </div>
  );
}

function ChatBubble(props: { msg: Message }): JSX.Element {
  const a     = () => align(props.msg.speaker);
  const style = () => styleFor(props.msg.speaker);
  const name  = () => speakerName(props.msg.speaker);

  return (
    <div class={`flex flex-col gap-1.5 min-w-0 ${alignClass(a())}`}>
      <div class={`flex items-center gap-2 ${labelDir(a())}`}>
        <span class="font-cinzel text-[8px] tracking-[0.4em] uppercase"
              style={`color: ${style().name}`}>
          {name()}
        </span>
        <div class="h-px w-6" style={`background: ${style().border}`} />
      </div>

      <div
        class={`max-w-[88%] px-4 py-3 overflow-hidden ${bubbleRadius(a())}`}
        style={`
          background: ${style().bg};
          border: 1px solid ${style().border};
          box-shadow: 0 1px 8px rgba(0,0,0,0.15);
        `}
      >
        <p class={`font-body text-sm leading-relaxed ${a() === "right" ? "text-right italic" : a() === "center" ? "text-center" : ""}`}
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
    <div class="flex flex-col gap-1 w-full">
      <div class="flex items-center gap-3 w-full">
        <div class="h-px flex-1" style={`background: ${style().border}`} />
        <span class="font-cinzel text-[7px] tracking-[0.35em] uppercase whitespace-nowrap"
              style={`color: ${style().name}; opacity: 0.6`}>
          {name()}
        </span>
        <div class="h-px flex-1" style={`background: ${style().border}`} />
      </div>
      <p class="font-body text-xs italic leading-relaxed text-center"
         style={`color: ${style().text}; opacity: 0.5`}>
        {props.msg.content}
      </p>
    </div>
  );
}
