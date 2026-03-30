import type { ScrollDocument, StageNode, ContentNode } from "./types";
import type { SwipeScript, SwipeScriptStage } from "@ave/swipes";

/**
 * Compiled output — SwipeScript for the engine + the full AST
 * for the renderer to walk.
 */
export interface CompiledScroll {
  script: SwipeScript;
  document: ScrollDocument;
}

/**
 * Compile a parsed ScrollDocument into a SwipeScript + keep the AST.
 * The renderer uses the AST to generate UI; the engine uses the script
 * to manage navigation and state.
 */
export function compile(doc: ScrollDocument): CompiledScroll {
  const stages: SwipeScriptStage[] = doc.stages.map((stage, i) => ({
    id: stage.id,
    undoable: i > 0, // first stage not undoable by default
  }));

  const script: SwipeScript = {
    name: doc.config.name,
    stages,
  };

  return { script, document: doc };
}

// ─── AST Query Utilities ───────────────────────────────────────

/** Find the first node of a given type in a stage. */
export function findNode<T extends ContentNode["type"]>(
  stage: StageNode,
  type: T,
): Extract<ContentNode, { type: T }> | undefined {
  return stage.children.find((n) => n.type === type) as
    | Extract<ContentNode, { type: T }>
    | undefined;
}

/** Find all nodes of a given type in a stage. */
export function findNodes<T extends ContentNode["type"]>(
  stage: StageNode,
  type: T,
): Extract<ContentNode, { type: T }>[] {
  return stage.children.filter((n) => n.type === type) as Extract<
    ContentNode,
    { type: T }
  >[];
}

/** Check if a stage contains an input expression anywhere in headings. */
export function hasInput(stage: StageNode): boolean {
  for (const child of stage.children) {
    if (child.type === "heading") {
      for (const inline of child.children) {
        if (inline.type === "input") return true;
      }
    }
  }
  return false;
}

/** Extract all input expression names from a stage. */
export function getInputNames(stage: StageNode): string[] {
  const names: string[] = [];
  for (const child of stage.children) {
    if (child.type === "heading") {
      for (const inline of child.children) {
        if (inline.type === "input") names.push(inline.name);
      }
    }
  }
  return names;
}
