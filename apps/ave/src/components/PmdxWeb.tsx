import { type JSX, For, Show } from "solid-js";
import type { PmdxDocument, PmdxBlock } from "@ave/pmdx";
import { field } from "@ave/pmdx";
import { useGlossarium } from "../glossarium/context";
import { dispatch } from "../admin/useAveStore";

/**
 * Renders a PmdxDocument as styled web HTML.
 * Each block type gets a distinct visual treatment.
 */
export function PmdxWeb(props: { doc: PmdxDocument }): JSX.Element {
  return (
    <div class="pmdx-web flex flex-col gap-6">
      <For each={props.doc}>
        {(block) => <PmdxBlockView block={block} />}
      </For>
    </div>
  );
}

/** Render a list key as a link if it matches a content page. */
function ListKey(props: { text: string }): JSX.Element {
  const { resolveByName } = useGlossarium();
  const pageId = () => resolveByName(props.text);

  return (
    <Show when={pageId()} fallback={
      <span class="text-gold/90 font-cinzel text-xs tracking-wider">{props.text}</span>
    }>
      {(id) => (
        <button
          class="text-gold/90 font-cinzel text-xs tracking-wider hover:text-gold cursor-pointer bg-transparent border-none p-0 underline decoration-gold/25 underline-offset-2 hover:decoration-gold/50 transition-colors"
          onClick={() => dispatch({ type: "page:navigate", pageId: id() })}
        >
          {props.text}
        </button>
      )}
    </Show>
  );
}

function PmdxBlockView(props: { block: PmdxBlock }): JSX.Element {
  const b = props.block;

  switch (b.type) {
    case "heading": {
      const text = field(b, "text") ?? "";
      const id = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      return (
        <h2 id={id} class="font-cinzel text-xl text-gold tracking-[0.12em] border-b border-gold/15 pb-2 scroll-mt-6">
          {text}
        </h2>
      );
    }

    case "paragraph":
      return (
        <p class="font-body text-sm text-parchment/85 leading-relaxed">
          {field(b, "text") ?? ""}
        </p>
      );

    case "term":
      return (
        <div class="pl-4 border-l-2 border-gold/25">
          <dt class="font-cinzel text-sm text-gold/90 tracking-wider">
            {field(b, "name") ?? ""}
          </dt>
          <dd class="font-body text-sm text-parchment/75 mt-1 leading-relaxed">
            {field(b, "def") ?? ""}
          </dd>
        </div>
      );

    case "fact":
      return (
        <div class="bg-surface/60 border border-border rounded-lg px-4 py-3">
          <span class="font-cinzel text-xs text-gold/50 tracking-widest uppercase">
            {field(b, "topic") ?? "fact"}
          </span>
          <p class="font-body text-sm text-parchment/80 mt-1 leading-relaxed">
            {field(b, "decision") ?? field(b, "finding") ?? ""}
          </p>
        </div>
      );

    case "list":
      return (
        <ul class="flex flex-col gap-2 pl-4">
          <For each={b.fields}>
            {(f) => (
              <li class="font-body text-sm text-parchment/80 leading-relaxed list-none">
                <span class="text-gold/40 mr-2">&#x2022;</span>
                <ListKey text={f.key} />
                {" "}<span class="text-muted">&#8212;</span>{" "}
                {f.value}
              </li>
            )}
          </For>
        </ul>
      );

    case "note":
      return (
        <div class="bg-gold/[0.04] border border-gold/10 rounded px-4 py-3">
          <p class="font-body text-sm text-parchment/75 italic leading-relaxed">
            {field(b, "text") ?? b.fields.map(f => f.value).join(" ")}
          </p>
        </div>
      );

    default:
      return (
        <div class="pl-4 border-l border-muted/30">
          <span class="font-cinzel text-[10px] text-muted tracking-widest uppercase">{b.type}</span>
          <For each={b.fields}>
            {(f) => (
              <p class="font-body text-sm text-parchment/70 mt-1">
                <span class="text-muted">{f.key}:</span> {f.value}
              </p>
            )}
          </For>
        </div>
      );
  }
}
