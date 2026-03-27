import type { EngineState, StageId, StageGraph } from "../domain/types";

export type StateChangeListener = (
  state: EngineState,
  prev: EngineState,
) => void;

export class StateStore {
  private state: EngineState;
  private listeners = new Set<StateChangeListener>();

  constructor(graph: StageGraph) {
    this.state = {
      currentStage: graph.root,
      history: [graph.root],
      maxReached: graph.root,
      settled: false,
      stageData: {},
    };
  }

  /** Get current immutable snapshot. */
  getState(): Readonly<EngineState> {
    return this.state;
  }

  /** Subscribe to state changes. */
  subscribe(listener: StateChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Transition to a new stage. */
  transitionTo(stageId: StageId, orderedStageIds: StageId[]): void {
    const prev = this.state;
    const maxIndex = orderedStageIds.indexOf(stageId);
    const currentMaxIndex = orderedStageIds.indexOf(prev.maxReached);

    this.state = {
      ...prev,
      currentStage: stageId,
      history: [...prev.history, stageId],
      maxReached:
        maxIndex > currentMaxIndex ? stageId : prev.maxReached,
      settled: false,
    };
    this.notify(prev);
  }

  /** Mark current stage as settled. */
  settle(): void {
    const prev = this.state;
    this.state = { ...prev, settled: true };
    this.notify(prev);
  }

  /** Set data for a specific stage. */
  setStageData<T>(stageId: StageId, data: T): void {
    const prev = this.state;
    this.state = {
      ...prev,
      stageData: { ...prev.stageData, [stageId]: data },
    };
    this.notify(prev);
  }

  /** Get data for a specific stage. */
  getStageData<T>(stageId: StageId): T | undefined {
    return this.state.stageData[stageId] as T | undefined;
  }

  private notify(prev: EngineState): void {
    for (const listener of this.listeners) {
      listener(this.state, prev);
    }
  }
}
