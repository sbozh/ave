import type { Command, EngineContext } from "@ave/swipes";
import type { StageData, StageMessage } from "./types";
import { SPEAKERS } from "./speakers";

/**
 * Submit values from a stage (name input, card selection, etc.)
 * and transition to the next stage.
 */
export function SubmitStage(
  stageId: string,
  values: Record<string, string>,
  messages: Omit<StageMessage, "stageId">[],
  nextStageId: string,
): Command {
  return {
    id: `scroll:submit:${stageId}`,
    payload: { stageId, values, nextStageId },
    execute(ctx: EngineContext) {
      if (values.name) {
        SPEAKERS.user = { name: values.name, role: "user" };
      }

      const data: StageData = {
        values,
        messages: messages.map((m) => ({ ...m, stageId })),
      };
      ctx.setStageData(stageId, data);
      ctx.transitionTo(nextStageId);
    },
  };
}

/**
 * Submit free text on a stage WITHOUT transitioning.
 * Used when {free} card is selected — stays on the stage, opens exchange.
 */
export function SubmitFree(
  stageId: string,
  freeText: string,
  messages: Omit<StageMessage, "stageId">[],
): Command {
  return {
    id: `scroll:free:${stageId}`,
    payload: { stageId, freeText },
    execute(ctx: EngineContext) {
      const existing = ctx.getStageData<StageData>(stageId);
      const data: StageData = {
        values: { ...existing?.values, freeText },
        messages: [
          ...(existing?.messages ?? []),
          ...messages.map((m) => ({ ...m, stageId })),
        ],
      };
      ctx.setStageData(stageId, data);
    },
  };
}
