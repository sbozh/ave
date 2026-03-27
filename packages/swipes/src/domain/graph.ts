import type {
  StageGraph,
  StageNode,
  StageId,
  SwipeScript,
  SwipeScriptStage,
} from "./types";

// ─── Graph Builder ─────────────────────────────────────────────

export class StageGraphBuilder<TMeta = unknown> {
  private stages = new Map<StageId, StageNode<TMeta>>();
  private rootId: StageId | null = null;

  /** Set the entry-point stage. */
  root(id: StageId): this {
    this.rootId = id;
    return this;
  }

  /** Add a stage node. First stage added becomes root if none set. */
  stage(node: StageNode<TMeta>): this {
    if (this.stages.has(node.id)) {
      throw new Error(`Duplicate stage id: "${node.id}"`);
    }
    this.stages.set(node.id, node);
    if (!this.rootId) this.rootId = node.id;
    return this;
  }

  /** Convenience: add a linear chain of stage ids. */
  linear(ids: StageId[], opts?: { undoable?: boolean; meta?: TMeta }): this {
    for (let i = 0; i < ids.length; i++) {
      this.stage({
        id: ids[i],
        undoable: opts?.undoable ?? false,
        transitions: {
          next: ids[i + 1],
          prev: ids[i - 1],
        },
        meta: opts?.meta,
      });
    }
    return this;
  }

  /** Build and validate the graph. */
  build(): StageGraph<TMeta> {
    if (!this.rootId) {
      throw new Error("StageGraph requires at least one stage");
    }
    if (!this.stages.has(this.rootId)) {
      throw new Error(`Root stage "${this.rootId}" not found in graph`);
    }

    // Validate all transition targets exist
    for (const [id, node] of this.stages) {
      const { next, prev, branches } = node.transitions;
      if (next && !this.stages.has(next)) {
        throw new Error(
          `Stage "${id}" references unknown next stage "${next}"`,
        );
      }
      if (prev && !this.stages.has(prev)) {
        throw new Error(
          `Stage "${id}" references unknown prev stage "${prev}"`,
        );
      }
      if (branches) {
        for (const branch of branches) {
          if (!this.stages.has(branch.to)) {
            throw new Error(
              `Stage "${id}" has branch to unknown stage "${branch.to}"`,
            );
          }
        }
      }
    }

    // Validate reachability from root
    const visited = new Set<StageId>();
    const queue: StageId[] = [this.rootId];
    while (queue.length > 0) {
      const current = queue.pop()!;
      if (visited.has(current)) continue;
      visited.add(current);
      const node = this.stages.get(current)!;
      if (node.transitions.next) queue.push(node.transitions.next);
      if (node.transitions.prev) queue.push(node.transitions.prev);
      if (node.transitions.branches) {
        for (const b of node.transitions.branches) queue.push(b.to);
      }
    }

    const orphans = [...this.stages.keys()].filter((id) => !visited.has(id));
    if (orphans.length > 0) {
      throw new Error(
        `Unreachable stages from root "${this.rootId}": ${orphans.join(", ")}`,
      );
    }

    return {
      root: this.rootId,
      stages: new Map(this.stages),
    };
  }
}

// ─── Script → Graph ────────────────────────────────────────────

/** Compile a declarative SwipeScript into a validated StageGraph. */
export function compileScript<TMeta = unknown>(
  script: SwipeScript<TMeta>,
): StageGraph<TMeta> {
  const builder = new StageGraphBuilder<TMeta>();

  for (let i = 0; i < script.stages.length; i++) {
    const def = script.stages[i];
    const node = scriptStageToNode(def, script.stages, i);
    builder.stage(node);
  }

  return builder.build();
}

function scriptStageToNode<TMeta>(
  def: SwipeScriptStage<TMeta>,
  all: SwipeScriptStage<TMeta>[],
  index: number,
): StageNode<TMeta> {
  return {
    id: def.id,
    undoable: def.undoable ?? false,
    transitions: {
      // Explicit overrides, otherwise infer from array order
      next: def.next ?? all[index + 1]?.id,
      prev: def.prev ?? all[index - 1]?.id,
      branches: def.branches,
    },
    meta: def.meta,
  };
}
