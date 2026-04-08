import { For, Show, type JSX, createSignal } from "solid-js";
import { useAveState, dispatch } from "../admin/useAveStore";
import { pages } from "../admin/content";
import type { ContentPage } from "../admin/content";

export function DocsSidebar(): JSX.Element {
  const state = useAveState();
  const [expanded, setExpanded] = createSignal<Set<string>>(new Set());

  function isExpanded(pageId: string) {
    return expanded().has(pageId) || state().activePage === pageId;
  }

  function toggleExpand(e: MouseEvent, pageId: string) {
    e.stopPropagation();
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(pageId)) next.delete(pageId);
      else next.add(pageId);
      return next;
    });
  }

  function navigateTo(pageId: string) {
    dispatch({ type: "page:navigate", pageId });
  }

  function scrollTo(headingId: string) {
    document.getElementById(headingId)?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <nav class="docs-sidebar">
      <div class="docs-sidebar-header">Codex</div>
      <For each={pages}>
        {(page: ContentPage) => {
          const isActive = () => state().activePage === page.id;
          return (
            <div class="docs-sidebar-page">
              <div class="docs-sidebar-row">
                <button
                  class={`docs-sidebar-arrow ${isExpanded(page.id) ? "open" : ""}`}
                  onClick={(e) => toggleExpand(e, page.id)}
                >
                  &#9656;
                </button>
                <button
                  class={`docs-sidebar-link ${isActive() ? "active" : ""}`}
                  onClick={() => navigateTo(page.id)}
                >
                  {page.title}
                </button>
              </div>
              <Show when={isExpanded(page.id)}>
                <div class="docs-sidebar-headings">
                  <For each={page.headings}>
                    {(h) => (
                      <button
                        class="docs-sidebar-heading"
                        onClick={() => scrollTo(h.id)}
                      >
                        {h.text}
                      </button>
                    )}
                  </For>
                </div>
              </Show>
            </div>
          );
        }}
      </For>
    </nav>
  );
}
