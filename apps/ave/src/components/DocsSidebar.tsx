import { For, Show, type JSX, createSignal } from "solid-js";
import { useAveState, dispatch } from "../admin/useAveStore";
import { sections } from "../admin/content";
import type { ContentSection, ContentPage } from "../admin/content";

export function DocsSidebar(): JSX.Element {
  return (
    <nav class="docs-sidebar">
      <div class="docs-sidebar-header">Glossarium</div>
      <For each={sections}>
        {(section) => <SidebarSection section={section} />}
      </For>
    </nav>
  );
}

function SidebarSection(props: { section: ContentSection }): JSX.Element {
  const state = useAveState();
  const activePage = () => state().activePage;
  const hasActivePage = () => props.section.pages.some(p => p.id === activePage());
  const [open, setOpen] = createSignal(false);
  const isOpen = () => open() || hasActivePage();

  const [expandedPages, setExpandedPages] = createSignal<Set<string>>(new Set());

  function toggleSection(e: MouseEvent) {
    e.stopPropagation();
    setOpen(prev => !prev);
  }

  function isPageExpanded(pageId: string) {
    return expandedPages().has(pageId) || activePage() === pageId;
  }

  function togglePage(e: MouseEvent, pageId: string) {
    e.stopPropagation();
    setExpandedPages(prev => {
      const next = new Set(prev);
      if (next.has(pageId)) next.delete(pageId);
      else next.add(pageId);
      return next;
    });
  }

  function scrollTo(headingId: string) {
    document.getElementById(headingId)?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div class="docs-sidebar-section">
      <button class="docs-section-toggle" onClick={toggleSection}>
        <span class={`docs-section-arrow ${isOpen() ? "open" : ""}`}>&#9656;</span>
        {props.section.label}
        <span class="docs-section-count">{props.section.pages.length}</span>
      </button>
      <Show when={isOpen()}>
        <For each={props.section.pages}>
          {(page: ContentPage) => (
            <div class="docs-sidebar-page">
              <div class="docs-sidebar-row">
                <button
                  class={`docs-sidebar-arrow ${isPageExpanded(page.id) ? "open" : ""}`}
                  onClick={(e) => togglePage(e, page.id)}
                >
                  &#9656;
                </button>
                <button
                  class={`docs-sidebar-link ${activePage() === page.id ? "active" : ""}`}
                  onClick={() => dispatch({ type: "page:navigate", pageId: page.id })}
                >
                  {page.title}
                </button>
              </div>
              <Show when={isPageExpanded(page.id)}>
                <div class="docs-sidebar-headings">
                  <For each={page.headings}>
                    {(h) => (
                      <button class="docs-sidebar-heading" onClick={() => scrollTo(h.id)}>
                        {h.text}
                      </button>
                    )}
                  </For>
                </div>
              </Show>
            </div>
          )}
        </For>
      </Show>
    </div>
  );
}
