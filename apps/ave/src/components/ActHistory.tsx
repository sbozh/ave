import { For, Show, type JSX } from "solid-js";
import { session, actLabel, AVE_NAME, type Message } from "../state/session";

interface Props {
  act: number;
}

export function ActHistory(props: Props): JSX.Element {
  const messages = () => session.messages.filter(m => m.act === props.act);

  return (
    <div class="flex flex-col gap-4 w-full">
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
            <MessageBubble msg={msg} />
          )}
        </For>
      </div>
    </div>
  );
}

function MessageBubble(props: { msg: Message }): JSX.Element {
  const role = () => props.msg.role;

  return (
    <div class={`flex flex-col gap-1 ${
      role() === "user"  ? "items-end" :
      role() === "event" ? "items-center" :
      "items-start"
    }`}>
      {/* Label */}
      <div class={`flex items-center gap-2 ${role() === "user" ? "flex-row-reverse" : ""}`}>
        <span class="font-cinzel text-[7px] tracking-[0.45em] uppercase"
              style={role() === "user"
                ? "color: rgba(201,168,76,0.35)"
                : "color: rgba(201,168,76,0.2)"}>
          {role() === "user" ? session.name : AVE_NAME}
        </span>
        <div class="h-px w-5"
             style={role() === "user"
               ? "background: rgba(201,168,76,0.15)"
               : "background: rgba(201,168,76,0.08)"} />
      </div>

      {/* Content */}
      <p class={`font-body text-xs leading-relaxed ${
        role() === "user"  ? "text-right italic max-w-[85%]" :
        role() === "event" ? "text-center italic" :
        "max-w-[85%]"
      }`}
         style={
           role() === "user"
             ? "color: rgba(232,220,190,0.55)"
             : role() === "event"
               ? "color: rgba(201,168,76,0.2)"
               : "color: rgba(232,220,190,0.3)"
         }>
        {props.msg.content}
      </p>
    </div>
  );
}
