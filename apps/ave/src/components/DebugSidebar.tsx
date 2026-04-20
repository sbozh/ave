import { For, createSignal, type JSX } from "solid-js";
import type { PmdxDocument } from "@ave/pmdx";

interface Tab {
  id: string;
  label: string;
  render: () => JSX.Element;
}

interface Props {
  doc: PmdxDocument;
  pageId: string;
}

export function DebugSidebar(props: Props): JSX.Element {
  const tabs: Tab[] = [
    { id: "ast", label: "AST", render: () => <AstTab doc={props.doc} /> },
  ];
  const [active, setActive] = createSignal(tabs[0].id);
  const current = () => tabs.find(t => t.id === active()) ?? tabs[0];

  return (
    <aside class="debug-sidebar">
      <div class="debug-sidebar-header">
        <span class="debug-sidebar-title">Debug</span>
        <span class="debug-sidebar-pageid">{props.pageId}</span>
      </div>
      <div class="debug-sidebar-tabs">
        <For each={tabs}>
          {(tab) => (
            <button
              class={`debug-tab ${active() === tab.id ? "active" : ""}`}
              onClick={() => setActive(tab.id)}
            >
              {tab.label}
            </button>
          )}
        </For>
      </div>
      <div class="debug-sidebar-body">
        {current().render()}
      </div>
    </aside>
  );
}

function AstTab(props: { doc: PmdxDocument }): JSX.Element {
  const json = () => JSON.stringify(props.doc, null, 2);
  return <pre class="debug-json">{json()}</pre>;
}
