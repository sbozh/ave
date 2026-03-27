import type {
  Command,
  EngineContext,
  EngineState,
  EventListener,
  EventType,
  StageGraph,
  StageId,
  SwipeScript,
  Unsubscribe,
} from "../domain/types";
import { EVENTS } from "../domain/types";
import { compileScript } from "../domain/graph";
import { EventBus } from "./event-bus";
import { CommandBus } from "./command-bus";
import { StateStore } from "./state-store";

export interface SwipeEngineOptions<TMeta = unknown> {
  graph: StageGraph<TMeta>;
}

export class SwipeEngine<TMeta = unknown> {
  readonly graph: StageGraph<TMeta>;
  private readonly events: EventBus;
  private readonly commands: CommandBus;
  private readonly store: StateStore;
  private readonly orderedStageIds: StageId[];

  constructor(options: SwipeEngineOptions<TMeta>) {
    this.graph = options.graph;
    this.events = new EventBus();
    this.commands = new CommandBus(this.events);
    this.store = new StateStore(this.graph);

    // Pre-compute ordered stage list via BFS from root
    this.orderedStageIds = this.computeOrder();
  }

  // ─── Factory ───────────────────────────────────────────────

  static fromScript<TMeta = unknown>(
    script: SwipeScript<TMeta>,
  ): SwipeEngine<TMeta> {
    const graph = compileScript(script);
    return new SwipeEngine({ graph });
  }

  // ─── State ─────────────────────────────────────────────────

  get state(): Readonly<EngineState> {
    return this.store.getState();
  }

  /** Subscribe to state changes (for reactive bindings). */
  onStateChange(
    listener: (state: EngineState, prev: EngineState) => void,
  ): Unsubscribe {
    return this.store.subscribe(listener);
  }

  /** Ordered list of stage IDs (for index-based operations). */
  get stageIds(): readonly StageId[] {
    return this.orderedStageIds;
  }

  /** Index of the current stage. */
  get currentIndex(): number {
    return this.orderedStageIds.indexOf(this.state.currentStage);
  }

  /** Index of the furthest reached stage. */
  get maxReachedIndex(): number {
    return this.orderedStageIds.indexOf(this.state.maxReached);
  }

  // ─── Commands ──────────────────────────────────────────────

  /** Dispatch a command instance. */
  async dispatch(command: Command): Promise<boolean> {
    return this.commands.dispatch(command, this.createContext());
  }

  /** Undo the last undoable command. */
  async undo(): Promise<boolean> {
    return this.commands.undo(this.createContext());
  }

  /** Whether undo is currently possible. */
  get canUndo(): boolean {
    return this.commands.canUndo(this.createContext());
  }

  // ─── Events ────────────────────────────────────────────────

  on<TData = unknown>(
    type: EventType,
    listener: EventListener<TData>,
  ): Unsubscribe {
    return this.events.on(type, listener);
  }

  once<TData = unknown>(
    type: EventType,
    listener: EventListener<TData>,
  ): Unsubscribe {
    return this.events.once(type, listener);
  }

  onAny(listener: EventListener): Unsubscribe {
    return this.events.onAny(listener);
  }

  /** Shorthand: listen to a specific stage's lifecycle event. */
  onStage(
    stageId: StageId,
    event: "entered" | "exited" | "settled",
    listener: EventListener,
  ): Unsubscribe {
    const eventType = `stage:${event}` as EventType;
    return this.on(eventType, (e) => {
      if (e.stageId === stageId) listener(e);
    });
  }

  // ─── Lifecycle ─────────────────────────────────────────────

  /** Boot the engine — emits initial stage:entered + engine:ready. */
  start(): void {
    this.events.emit({
      type: EVENTS.STAGE_ENTERED,
      stageId: this.state.currentStage,
      timestamp: Date.now(),
    });
    this.events.emit({
      type: EVENTS.ENGINE_READY,
      timestamp: Date.now(),
    });
  }

  /** Tear down — clears listeners and undo stack. */
  destroy(): void {
    this.events.emit({
      type: EVENTS.ENGINE_DESTROYED,
      timestamp: Date.now(),
    });
    this.events.clear();
    this.commands.clearHistory();
  }

  // ─── Internals ─────────────────────────────────────────────

  private createContext(): EngineContext {
    return {
      state: this.store.getState(),
      graph: this.graph,
      setStageData: <T>(stageId: StageId, data: T) => {
        this.store.setStageData(stageId, data);
      },
      getStageData: <T>(stageId: StageId) => {
        return this.store.getStageData<T>(stageId);
      },
      transitionTo: (stageId: StageId) => {
        const prev = this.state.currentStage;
        this.events.emit({
          type: EVENTS.STAGE_EXITED,
          stageId: prev,
          timestamp: Date.now(),
        });
        this.store.transitionTo(stageId, this.orderedStageIds);
        this.events.emit({
          type: EVENTS.STAGE_ENTERED,
          stageId,
          timestamp: Date.now(),
        });
      },
      settle: () => {
        this.store.settle();
        this.events.emit({
          type: EVENTS.STAGE_SETTLED,
          stageId: this.state.currentStage,
          timestamp: Date.now(),
        });
      },
      emit: <T>(type: EventType, data?: T) => {
        this.events.emit({
          type,
          stageId: this.state.currentStage,
          data,
          timestamp: Date.now(),
        });
      },
    };
  }

  /** BFS traversal to get deterministic stage order. */
  private computeOrder(): StageId[] {
    const order: StageId[] = [];
    const visited = new Set<StageId>();
    const queue: StageId[] = [this.graph.root];

    while (queue.length > 0) {
      const id = queue.shift()!;
      if (visited.has(id)) continue;
      visited.add(id);
      order.push(id);

      const node = this.graph.stages.get(id);
      if (!node) continue;
      if (node.transitions.next) queue.push(node.transitions.next);
      if (node.transitions.branches) {
        for (const b of node.transitions.branches) queue.push(b.to);
      }
    }

    return order;
  }
}
