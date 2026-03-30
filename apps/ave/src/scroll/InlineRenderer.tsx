import { For, type JSX } from "solid-js";
import type { InlineNode } from "@ave/scroll-parser";

interface Props {
  nodes: InlineNode[];
  /** Resolve variable values. */
  vars?: Record<string, string>;
  /** Render input expressions. Return a JSX element. */
  onInput?: (name: string, attrs: Record<string, string>) => JSX.Element;
}

/**
 * Renders an array of InlineNode AST nodes into Solid JSX.
 * Handles text, bold, italic, links, {var}, {input:...}.
 */
export function InlineRenderer(props: Props): JSX.Element {
  return (
    <For each={props.nodes}>
      {(node) => renderNode(node, props.vars, props.onInput)}
    </For>
  );
}

function renderNode(
  node: InlineNode,
  vars?: Record<string, string>,
  onInput?: (name: string, attrs: Record<string, string>) => JSX.Element,
): JSX.Element {
  switch (node.type) {
    case "text":
      return <>{node.value}</>;
    case "strong":
      return (
        <strong>
          <For each={node.children}>
            {(child) => renderNode(child, vars, onInput)}
          </For>
        </strong>
      );
    case "emphasis":
      return (
        <em>
          <For each={node.children}>
            {(child) => renderNode(child, vars, onInput)}
          </For>
        </em>
      );
    case "link":
      return (
        <a href={node.url} target="_blank" rel="noopener noreferrer">
          <For each={node.children}>
            {(child) => renderNode(child, vars, onInput)}
          </For>
        </a>
      );
    case "var":
      return <>{vars?.[node.name] ?? `{${node.name}}`}</>;
    case "input":
      return onInput ? onInput(node.name, node.attrs) : <>{`{input:${node.name}}`}</>;
    default:
      return <></>;
  }
}
