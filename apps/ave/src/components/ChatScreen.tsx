import { For, type JSX } from "solid-js";
import { session } from "../state/session";

export function ChatScreen(): JSX.Element {
  return (
    <div class="flex-1 relative z-10 w-full max-w-lg flex flex-col h-full overflow-hidden">

      {/* Header */}
      <div class="pt-10 pb-6 flex flex-col items-center gap-3 shrink-0">
        <div class="flex items-center gap-3 w-full">
          <div class="h-px flex-1" style="background: rgba(201,168,76,0.15)" />
          <span class="font-cinzel text-xs tracking-[0.5em] uppercase"
                style="color: rgba(201,168,76,0.5)">Memo</span>
          <div class="h-px flex-1" style="background: rgba(201,168,76,0.15)" />
        </div>
        <p class="font-body text-[10px] italic tracking-wide"
           style="color: rgba(232,220,190,0.3)">
          session record — {session.name}
        </p>
      </div>

      {/* Messages */}
      <div class="flex-1 overflow-y-auto flex flex-col gap-5 pb-8 px-1">
        <For each={session.messages}>
          {(msg, i) => (
            <div
              class={`flex flex-col gap-1.5 ${msg.role === "user" ? "items-end" : "items-start"}`}
              style={`animation: fade-up 0.4s ease ${i() * 80}ms`}
            >
              {/* Speaker label */}
              <div class={`flex items-center gap-2 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                <span class="font-cinzel text-[8px] tracking-[0.45em] uppercase"
                      style={msg.role === "user"
                        ? "color: rgba(201,168,76,0.4)"
                        : "color: rgba(232,220,190,0.25)"}>
                  {msg.role === "user" ? session.name : "system"}
                </span>
                <div class="h-px w-6"
                     style={msg.role === "user"
                       ? "background: rgba(201,168,76,0.2)"
                       : "background: rgba(232,220,190,0.1)"} />
              </div>

              {/* Content */}
              <p class={`font-body text-sm leading-relaxed max-w-[85%] ${
                msg.role === "user"
                  ? "text-right italic"
                  : ""
              }`}
                 style={msg.role === "user"
                   ? "color: rgba(232,220,190,0.65)"
                   : "color: rgba(232,220,190,0.35)"}>
                {msg.content}
              </p>
            </div>
          )}
        </For>
      </div>

    </div>
  );
}
