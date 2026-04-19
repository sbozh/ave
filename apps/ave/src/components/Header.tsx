import { Show, type JSX } from "solid-js";
import { useAveState, dispatch } from "../admin/useAveStore";

export function Header(): JSX.Element {
  const state = useAveState();

  return (
    <header class="admin-header">
      <div class="admin-header-left">
        <Show
          when={state().activePage}
          fallback={<span class="admin-header-brand">AVE</span>}
        >
          <button
            class="admin-header-back"
            onClick={() => dispatch({ type: "page:navigate", pageId: null })}
          >
            &larr; Back
          </button>
        </Show>
      </div>

      <nav class="admin-header-nav">
        <button
          class={`admin-header-link ${state().activePage?.startsWith("codex/") ? "active" : ""}`}
          onClick={() => dispatch({ type: "page:navigate", pageId: "codex/abs" })}
        >
          Glossarium
        </button>
      </nav>

      <div class="admin-header-right">
        <button
          class="admin-header-avatar"
          onClick={() => dispatch({ type: "page:navigate", pageId: null })}
          title="oKtavian"
        >
          <span class="admin-header-avatar-letter">O</span>
        </button>
      </div>
    </header>
  );
}
