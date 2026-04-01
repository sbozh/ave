import { createSignal, createResource, For, Show, type JSX, type ParentProps } from "solid-js";

interface LcbSession {
  session_id: string;
  session_name: string;
  lcb_port: number;
  registered_at: string;
}

interface ApolloNotification {
  session_id: string;
  question: string;
  context: string | null;
  received_at: string;
}

async function fetchSessions(): Promise<LcbSession[]> {
  const resp = await fetch("/api/sessions");
  const data = await resp.json();
  return data.sessions ?? [];
}

async function fetchApollo(): Promise<ApolloNotification[]> {
  const resp = await fetch("/api/apollo");
  const data = await resp.json();
  return data.notifications ?? [];
}

export function AdminShell(props: ParentProps): JSX.Element {
  const [sessions, { refetch: refetchSessions }] = createResource(fetchSessions);
  const [apollo, { refetch: refetchApollo }] = createResource(fetchApollo);
  const [activeTab, setActiveTab] = createSignal<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = createSignal(true);

  // Poll for updates
  setInterval(() => { refetchSessions(); refetchApollo(); }, 3000);

  const activeSession = () => sessions()?.find(s => s.session_id === activeTab());
  const iframeUrl = () => {
    const s = activeSession();
    return s ? `http://localhost:${s.lcb_port}` : null;
  };

  return (
    <div class="admin-shell">
      {/* Sidebar */}
      <aside class={`admin-sidebar ${sidebarOpen() ? "open" : "closed"}`}>
        <div class="sidebar-header">
          <span class="sidebar-title">AVE</span>
          <button class="sidebar-toggle" onClick={() => setSidebarOpen(!sidebarOpen())}>
            {sidebarOpen() ? "\u2190" : "\u2192"}
          </button>
        </div>

        <Show when={sidebarOpen()}>
          {/* oKtavian root */}
          <div class="sidebar-section">
            <div class="section-label">Root</div>
            <button
              class={`tab-item ${activeTab() === null ? "active" : ""}`}
              onClick={() => setActiveTab(null)}
            >
              <span class="tab-icon">&#9670;</span>
              <span class="tab-name">oKtavian</span>
              <span class="tab-badge">root</span>
            </button>
          </div>

          {/* LCB Sessions */}
          <div class="sidebar-section">
            <div class="section-label">
              Sessions
              <span class="count-badge">{sessions()?.length ?? 0}</span>
            </div>
            <For each={sessions()} fallback={<div class="empty-state">No active LCBs</div>}>
              {(session) => (
                <button
                  class={`tab-item ${activeTab() === session.session_id ? "active" : ""}`}
                  onClick={() => setActiveTab(session.session_id)}
                >
                  <span class="tab-icon">&#9671;</span>
                  <span class="tab-name">{session.session_name}</span>
                  <span class="tab-port">:{session.lcb_port}</span>
                </button>
              )}
            </For>
          </div>

          {/* Apollo Notifications */}
          <div class="sidebar-section">
            <div class="section-label">
              Apollo
              <Show when={(apollo()?.length ?? 0) > 0}>
                <span class="count-badge alert">{apollo()?.length}</span>
              </Show>
            </div>
            <For each={apollo()} fallback={<div class="empty-state">No notifications</div>}>
              {(notif) => (
                <div class="apollo-item">
                  <span class="apollo-question">{notif.question}</span>
                  <span class="apollo-from">{notif.session_id}</span>
                </div>
              )}
            </For>
          </div>
        </Show>
      </aside>

      {/* Content area */}
      <main class="admin-content">
        <Show
          when={activeTab() !== null && iframeUrl()}
          fallback={<div class="root-content">{props.children}</div>}
        >
          <iframe
            src={iframeUrl()!}
            class="lcb-iframe"
            title={activeSession()?.session_name ?? "LCB"}
          />
        </Show>
      </main>
    </div>
  );
}
