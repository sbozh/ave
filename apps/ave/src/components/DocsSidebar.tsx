/**
 * Glossarium sidebar tree — recursive folder/page rendering.
 * Designed to live inside the main sidebar as a top-level tab.
 */

import { For, Show, type JSX, createSignal } from "solid-js";
import { useAveState, dispatch } from "../admin/useAveStore";
import { useGlossarium } from "../glossarium/context";
import type { ContentTreeEntry, ContentFolder, ContentLeaf } from "../glossarium/types";

/** Top-level Glossarium section for the main sidebar. */
export function GlossariumTab(): JSX.Element {
  const state = useAveState();
  const { tree } = useGlossarium();
  const hasActivePage = () => state().activePage != null;
  const [open, setOpen] = createSignal(false);
  const isOpen = () => open() || hasActivePage();

  function toggle(e: MouseEvent) {
    e.stopPropagation();
    setOpen(prev => !prev);
  }

  return (
    <div class="sidebar-section">
      <button class="section-label section-toggle" onClick={toggle}>
        <span class={`section-arrow ${isOpen() ? "open" : ""}`}>&#9656;</span>
        Glossarium
      </button>
      <Show when={isOpen()}>
        <SidebarTree entries={tree} depth={0} />
      </Show>
    </div>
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

  const indent = () => 10 + props.depth * 12;

  return (
    <div>
      <button
        class="sidebar-folder-toggle"
        style={{ "padding-left": `${indent()}px` }}
        onClick={toggle}
      >
        <span class={`sidebar-folder-arrow ${isOpen() ? "open" : ""}`}>&#9656;</span>
        <span class="sidebar-folder-label">{props.folder.label}</span>
        <span class="sidebar-folder-count">{countPages(props.folder)}</span>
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

  const indent = () => 10 + props.depth * 12;

  return (
    <div>
      <div class="sidebar-leaf-row" style={{ "padding-left": `${indent()}px` }}>
        <button
          class={`sidebar-leaf-arrow ${showHeadings() ? "open" : ""}`}
          onClick={toggleHeadings}
        >
          &#9656;
        </button>
        <button
          class={`tab-item ${isActive() ? "active" : ""}`}
          onClick={() => dispatch({ type: "page:navigate", pageId: props.leaf.id })}
        >
          <span class="tab-name">{props.leaf.label}</span>
        </button>
      </div>
      <Show when={showHeadings()}>
        <div class="sidebar-leaf-headings" style={{ "padding-left": `${indent() + 20}px` }}>
          <For each={props.leaf.headings}>
            {(h) => (
              <button class="sidebar-leaf-heading" onClick={() => scrollTo(h.id)}>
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
