// ─── Identifiers ───────────────────────────────────────────────

export type StageId = string;
export type CommandId = string;
export type EventType = string;

// ─── Stage Graph ───────────────────────────────────────────────

export interface StageTransitions {
  /** Default next stage (linear flow). */
  next?: StageId;
  /** Default previous stage. */
  prev?: StageId;
  /** Conditional branches: evaluated in order, first match wins. */
  branches?: Branch[];
}

export interface Branch {
  /** Predicate receives current engine context. */
  when: (ctx: EngineContext) => boolean;
  /** Target stage if predicate passes. */
  to: StageId;
}

export interface StageNode<TMeta = unknown> {
  id: StageId;
  /** Whether SwipePrev can undo back into this stage. */
  undoable: boolean;
  transitions: StageTransitions;
  /** Arbitrary per-stage metadata (UI hints, labels, etc). */
  meta?: TMeta;
}

export interface StageGraph<TMeta = unknown> {
  root: StageId;
  stages: Map<StageId, StageNode<TMeta>>;
}

// ─── Commands ──────────────────────────────────────────────────

export interface Command<TPayload = unknown> {
  id: CommandId;
  payload?: TPayload;
  execute(ctx: EngineContext): void | Promise<void>;
  undo?(ctx: EngineContext): void | Promise<void>;
  canExecute?(ctx: EngineContext): boolean;
  canUndo?(ctx: EngineContext): boolean;
}

/** Factory signature for commands that carry data. */
export type CommandFactory<TPayload = unknown> = (
  payload: TPayload,
) => Command<TPayload>;

// ─── Events ────────────────────────────────────────────────────

export interface EngineEvent<TData = unknown> {
  type: EventType;
  stageId?: StageId;
  commandId?: CommandId;
  data?: TData;
  timestamp: number;
}

// Built-in event type constants
export const EVENTS = {
  STAGE_ENTERED: "stage:entered",
  STAGE_EXITED: "stage:exited",
  STAGE_SETTLED: "stage:settled",
  COMMAND_EXECUTED: "command:executed",
  COMMAND_UNDONE: "command:undone",
  COMMAND_REJECTED: "command:rejected",
  ENGINE_READY: "engine:ready",
  ENGINE_DESTROYED: "engine:destroyed",
} as const;

export type BuiltInEventType = (typeof EVENTS)[keyof typeof EVENTS];

// ─── Engine State ──────────────────────────────────────────────

export interface EngineState {
  currentStage: StageId;
  /** Ordered history of visited stages. */
  history: StageId[];
  /** Furthest stage reached (index into ordered stage list). */
  maxReached: StageId;
  /** Whether the current stage transition has settled (animations done). */
  settled: boolean;
  /** Per-stage arbitrary data slots. */
  stageData: Record<StageId, unknown>;
}

// ─── Engine Context ────────────────────────────────────────────

/** Read/write handle passed to commands and branch predicates. */
export interface EngineContext {
  readonly state: EngineState;
  readonly graph: StageGraph;
  /** Mutate per-stage data. */
  setStageData<T>(stageId: StageId, data: T): void;
  /** Get typed per-stage data. */
  getStageData<T>(stageId: StageId): T | undefined;
  /** Transition to a stage (used internally by navigation commands). */
  transitionTo(stageId: StageId): void;
  /** Mark current stage as settled. */
  settle(): void;
  /** Emit an event on the bus. */
  emit<T>(type: EventType, data?: T): void;
}

// ─── Event Listener ────────────────────────────────────────────

export type EventListener<TData = unknown> = (
  event: EngineEvent<TData>,
) => void;

export type Unsubscribe = () => void;

// ─── Swipe Script (Declarative Flow Definition) ────────────────

export interface SwipeScript<TMeta = unknown> {
  /** Human-readable name for the flow. */
  name: string;
  /** Ordered stage definitions. */
  stages: SwipeScriptStage<TMeta>[];
  /** Command factories to register on the engine. */
  commands?: CommandFactory[];
}

export interface SwipeScriptStage<TMeta = unknown> {
  id: StageId;
  undoable?: boolean;
  next?: StageId;
  prev?: StageId;
  branches?: Branch[];
  meta?: TMeta;
}
