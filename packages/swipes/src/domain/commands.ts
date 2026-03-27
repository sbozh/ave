import type { Command, EngineContext, StageId } from "./types";
import { EVENTS } from "./types";

// ─── Built-in Navigation Commands ──────────────────────────────

/** Advance to the next stage (linear or first matching branch). */
export function SwipeNext(): Command {
  let previousStage: StageId | undefined;

  return {
    id: "swipe:next",

    canExecute(ctx: EngineContext): boolean {
      const stage = ctx.graph.stages.get(ctx.state.currentStage);
      if (!stage) return false;

      // Check branches first
      if (stage.transitions.branches) {
        for (const branch of stage.transitions.branches) {
          if (branch.when(ctx)) return true;
        }
      }
      return !!stage.transitions.next;
    },

    execute(ctx: EngineContext): void {
      const stage = ctx.graph.stages.get(ctx.state.currentStage)!;
      previousStage = ctx.state.currentStage;

      // Evaluate branches first
      if (stage.transitions.branches) {
        for (const branch of stage.transitions.branches) {
          if (branch.when(ctx)) {
            ctx.transitionTo(branch.to);
            return;
          }
        }
      }

      if (stage.transitions.next) {
        ctx.transitionTo(stage.transitions.next);
      }
    },

    canUndo(ctx: EngineContext): boolean {
      if (!previousStage) return false;
      const stage = ctx.graph.stages.get(previousStage);
      return !!stage?.undoable;
    },

    undo(ctx: EngineContext): void {
      if (previousStage) {
        ctx.transitionTo(previousStage);
        previousStage = undefined;
      }
    },
  };
}

/** Go back to the previous stage. */
export function SwipePrev(): Command {
  let previousStage: StageId | undefined;

  return {
    id: "swipe:prev",

    canExecute(ctx: EngineContext): boolean {
      const stage = ctx.graph.stages.get(ctx.state.currentStage);
      return !!stage?.transitions.prev;
    },

    execute(ctx: EngineContext): void {
      const stage = ctx.graph.stages.get(ctx.state.currentStage)!;
      previousStage = ctx.state.currentStage;
      if (stage.transitions.prev) {
        ctx.transitionTo(stage.transitions.prev);
      }
    },

    undo(ctx: EngineContext): void {
      if (previousStage) {
        ctx.transitionTo(previousStage);
        previousStage = undefined;
      }
    },
  };
}

/** Jump to a specific stage by id. */
export function SwipeTo(targetId: StageId): Command<StageId> {
  let previousStage: StageId | undefined;

  return {
    id: "swipe:to",
    payload: targetId,

    canExecute(ctx: EngineContext): boolean {
      return ctx.graph.stages.has(targetId);
    },

    execute(ctx: EngineContext): void {
      previousStage = ctx.state.currentStage;
      ctx.transitionTo(targetId);
    },

    canUndo(): boolean {
      return !!previousStage;
    },

    undo(ctx: EngineContext): void {
      if (previousStage) {
        ctx.transitionTo(previousStage);
        previousStage = undefined;
      }
    },
  };
}

/** Mark the current stage as settled (animations complete). */
export function Settle(): Command {
  return {
    id: "swipe:settle",
    execute(ctx: EngineContext): void {
      ctx.settle();
    },
  };
}
