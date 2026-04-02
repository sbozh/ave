/**
 * AdminShell — Slack-like sidebar + content area.
 *
 * Reads from @ave/state via the Solid.js reactive binding.
 * All mutations go through dispatch(). The store is the mediator.
 */

import { For, Show, onMount, onCleanup, type JSX, type ParentProps } from "solid-js";
import { useAveState, useIframeUrl, dispatch } from "./useAveStore";
import { initStore, startPolling } from "../store";

export function AdminShell(props: ParentProps): JSX.Element {
  const state = useAveState();
  const iframeUrl = useIframeUrl();
  let stopPolling: (() => void) | undefined;

  onMount(async () => {
    await initStore();
    stopPolling = startPolling();
  });
  onCleanup(() => { stopPolling?.(); });

  return (
    <div class="admin-shell">
      <aside class={`admin-sidebar ${state().sidebarOpen ? "open" : "closed"}`}>
        <div class="sidebar-header">
          <span class="sidebar-title">AVE</span>
          <button class="sidebar-toggle" onClick={() => dispatch({ type: "sidebar:toggle" })}>
            {state().sidebarOpen ? "\u2190" : "\u2192"}
          </button>
        </div>

        <Show when={state().sidebarOpen}>
          <div class="sidebar-section">
            <div class="section-label">Avatars</div>
            <button
              class={`tab-item ${state().activeTab === null ? "active" : ""}`}
              onClick={() => dispatch({ type: "session:select", sessionId: null })}
            >
              <span class="tab-icon">&#9670;</span>
              <span class="tab-name">oKtavian</span>
              <span class="tab-badge">root</span>
            </button>
          </div>

          <div class="sidebar-section">
            <div class="section-label">
              Sessions
              <span class="count-badge">{state().sessions.length}</span>
            </div>
            <For each={state().sessions} fallback={<div class="empty-state">No active LCBs</div>}>
              {(session) => (
                <button
                  class={`tab-item ${state().activeTab === session.session_id ? "active" : ""}`}
                  onClick={() => dispatch({ type: "session:select", sessionId: session.session_id })}
                >
                  <span class="tab-icon">&#9671;</span>
                  <span class="tab-name">{session.session_name}</span>
                  <span class="tab-port">:{session.lcb_port}</span>
                </button>
              )}
            </For>
          </div>

          <div class="sidebar-section">
            <div class="section-label">
              Apollo
              <Show when={state().apollo.length > 0}>
                <span class="count-badge alert">{state().apollo.length}</span>
              </Show>
            </div>
            <For each={state().apollo} fallback={<div class="empty-state">No notifications</div>}>
              {(notif) => (
                <div class="apollo-item" onClick={() => dispatch({ type: "apollo:dismiss", id: notif.id })}>
                  <span class="apollo-question">{notif.question}</span>
                  <span class="apollo-from">{notif.session_id}</span>
                </div>
              )}
            </For>
          </div>
        </Show>
      </aside>

      <main class="admin-content">
        <Show
          when={iframeUrl()}
          fallback={<div class="root-content">{props.children}</div>}
        >
          <iframe
            src={iframeUrl()!}
            class="lcb-iframe"
            title={state().sessions.find(s => s.session_id === state().activeTab)?.session_name ?? "LCB"}
          />
        </Show>
      </main>
    </div>
  );
}
