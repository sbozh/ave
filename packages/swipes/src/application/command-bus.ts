import type { Command, EngineContext, EngineEvent } from "../domain/types";
import { EVENTS } from "../domain/types";
import type { EventBus } from "./event-bus";

export class CommandBus {
  private undoStack: Command[] = [];

  constructor(private events: EventBus) {}

  /** Dispatch a command. Returns true if executed, false if rejected. */
  async dispatch(command: Command, ctx: EngineContext): Promise<boolean> {
    if (command.canExecute && !command.canExecute(ctx)) {
      this.events.emit({
        type: EVENTS.COMMAND_REJECTED,
        commandId: command.id,
        data: { reason: "canExecute returned false" },
        timestamp: Date.now(),
      });
      return false;
    }

    const result = command.execute(ctx);
    if (result instanceof Promise) await result;

    this.events.emit({
      type: EVENTS.COMMAND_EXECUTED,
      commandId: command.id,
      data: command.payload,
      timestamp: Date.now(),
    });

    // Push to undo stack if the command supports undo
    if (command.undo) {
      this.undoStack.push(command);
    }

    return true;
  }

  /** Undo the most recent undoable command. Returns true if undone. */
  async undo(ctx: EngineContext): Promise<boolean> {
    const command = this.undoStack.at(-1);
    if (!command?.undo) return false;
    if (command.canUndo && !command.canUndo(ctx)) return false;

    this.undoStack.pop();
    const result = command.undo(ctx);
    if (result instanceof Promise) await result;

    this.events.emit({
      type: EVENTS.COMMAND_UNDONE,
      commandId: command.id,
      data: command.payload,
      timestamp: Date.now(),
    });

    return true;
  }

  /** Check if undo is available. */
  canUndo(ctx: EngineContext): boolean {
    const command = this.undoStack.at(-1);
    if (!command?.undo) return false;
    if (command.canUndo) return command.canUndo(ctx);
    return true;
  }

  /** Clear the undo stack. */
  clearHistory(): void {
    this.undoStack.length = 0;
  }
}
