import { createMemo, For, type JSX } from "solid-js";
import { session } from "../state/session";
import { ActHistory } from "./ActHistory";
import { OPTIONS } from "./CardsScreen";

export function ChatScreen(): JSX.Element {
  const acts = createMemo(() => {
    const seen = new Set<number>();
    for (const m of session.messages) seen.add(m.act);
    return [...seen].sort((a, b) => a - b);
  });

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

      {/* All act histories */}
      <div class="flex-1 overflow-y-auto flex flex-col gap-8 pb-8 px-1">
        <For each={acts()}>
          {(act) => (
            <ActHistory
              act={act}
              {...(act === 1 ? {
                picked: session.command ?? undefined,
                options: OPTIONS.map(o => o.label),
              } : {})}
            />
          )}
        </For>
      </div>

    </div>
  );
}
