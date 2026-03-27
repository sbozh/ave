import { createMemo, For, type JSX } from "solid-js";
import { useSwipeEngine } from "@ave/swipes/solid";
import { STAGES, type GreetData, type SelectData, type Message } from "../script";
import { ActHistory } from "./ActHistory";
import { OPTIONS } from "./CardsScreen";

export function ChatScreen(): JSX.Element {
  const { state, engine } = useSwipeEngine();

  const greetData  = () => state.stageData[STAGES.GREET] as GreetData | undefined;
  const selectData = () => state.stageData[STAGES.SELECT] as SelectData | undefined;

  /** Collect all messages across stages, in stage order. */
  const stagesWithMessages = createMemo(() => {
    const result: { stageId: string; index: number }[] = [];
    for (let i = 0; i < engine.stageIds.length; i++) {
      const id = engine.stageIds[i];
      const data = state.stageData[id] as { messages?: Message[] } | undefined;
      if (data?.messages?.length) {
        result.push({ stageId: id, index: i });
      }
    }
    return result;
  });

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
          session record — {greetData()?.name ?? ""}
        </p>
      </div>

      <div class="flex-1 overflow-y-auto flex flex-col gap-8 pb-8 px-1">
        <For each={stagesWithMessages()}>
          {(entry) => (
            <ActHistory
              stageId={entry.stageId}
              {...(entry.stageId === STAGES.SELECT ? {
                picked: selectData()?.command,
                options: OPTIONS.map(o => o.label),
              } : {})}
            />
          )}
        </For>
      </div>

    </div>
  );
}
