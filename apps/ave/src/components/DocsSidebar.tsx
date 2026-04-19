import { For, Show, type JSX, createSignal } from "solid-js";
import { useAveState, dispatch } from "../admin/useAveStore";
import { useGlossarium } from "../glossarium/context";
import type { ContentTreeEntry, ContentFolder, ContentLeaf } from "../glossarium/types";

export function DocsSidebar(): JSX.Element {
  const { tree } = useGlossarium();

  return (
    <nav class="docs-sidebar">
      <div class="docs-sidebar-header">Glossarium</div>
      <SidebarTree entries={tree} depth={0} />
    </nav>
  );
}

function SidebarTree(props: { entries: ContentTreeEntry[]; depth: number }): JSX.Element {
  return (
    <For each={props.entries}>
      {(entry) =>
        entry.kind === "folder"
          ? <SidebarFolder folder={entry} depth={props.depth} />
          : <SidebarLeaf leaf={entry} depth={props.depth} />
      }
    </For>
  );
}

function SidebarFolder(props: { folder: ContentFolder; depth: number }): JSX.Element {
  const state = useAveState();
  const activePage = () => state().activePage;
  const prefix = () => props.folder.id + "/";
  const containsActive = () => activePage()?.startsWith(prefix()) ?? false;
  const [open, setOpen] = createSignal(false);
  const isOpen = () => open() || containsActive();

  function toggle(e: MouseEvent) {
    e.stopPropagation();
    setOpen(prev => !prev);
  }

  return (
    <div class="docs-sidebar-section">
      <button
        class="docs-section-toggle"
        style={{ "padding-left": `${16 + props.depth * 12}px` }}
        onClick={toggle}
      >
        <span class={`docs-section-arrow ${isOpen() ? "open" : ""}`}>&#9656;</span>
        {props.folder.label}
        <span class="docs-section-count">{countPages(props.folder)}</span>
      </button>
      <Show when={isOpen()}>
        <SidebarTree entries={props.folder.children} depth={props.depth + 1} />
      </Show>
    </div>
  );
}

function SidebarLeaf(props: { leaf: ContentLeaf; depth: number }): JSX.Element {
  const state = useAveState();
  const activePage = () => state().activePage;
  const isActive = () => activePage() === props.leaf.id;
  const [expanded, setExpanded] = createSignal(false);
  const showHeadings = () => expanded() || isActive();

  function toggleHeadings(e: MouseEvent) {
    e.stopPropagation();
    setExpanded(prev => !prev);
  }

  function scrollTo(headingId: string) {
    document.getElementById(headingId)?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div class="docs-sidebar-page">
      <div class="docs-sidebar-row" style={{ "padding-left": `${props.depth * 12}px` }}>
        <button
          class={`docs-sidebar-arrow ${showHeadings() ? "open" : ""}`}
          onClick={toggleHeadings}
        >
          &#9656;
        </button>
        <button
          class={`docs-sidebar-link ${isActive() ? "active" : ""}`}
          onClick={() => dispatch({ type: "page:navigate", pageId: props.leaf.id })}
        >
          {props.leaf.label}
        </button>
      </div>
      <Show when={showHeadings()}>
        <div class="docs-sidebar-headings" style={{ "padding-left": `${props.depth * 12}px` }}>
          <For each={props.leaf.headings}>
            {(h) => (
              <button class="docs-sidebar-heading" onClick={() => scrollTo(h.id)}>
                {h.text}
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}

function countPages(folder: ContentFolder): number {
  let count = 0;
  for (const child of folder.children) {
    if (child.kind === "page") count++;
    else count += countPages(child);
  }
  return count;
}
