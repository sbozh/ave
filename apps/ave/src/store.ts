/**
 * AVE app store — browser binding for @ave/state.
 *
 * Wires the platform-agnostic AveStore with:
 *   - BrowserPersistence (localStorage)
 *   - API polling (fetch /api/sessions, /api/apollo)
 *
 * This is the only file that touches browser APIs.
 * The store itself is pure JS — runs anywhere.
 */

import { AveStore, type PersistenceAdapter, type StateSnapshot } from "@ave/state";

// ─── Browser Persistence Adapter ────────────────────────────────

const STORAGE_KEY = "ave:state";

class BrowserPersistence implements PersistenceAdapter {
  async load(): Promise<StateSnapshot | null> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async save(snapshot: StateSnapshot): Promise<void> {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        activeTab: snapshot.activeTab,
        sidebarOpen: snapshot.sidebarOpen,
      }));
    } catch {}
  }
}

// ─── Store instance ─────────────────────────────────────────────

export const store = new AveStore({
  persistence: new BrowserPersistence(),
});

// ─── API Polling ────────────────────────────────────────────────

async function pollSessions(): Promise<void> {
  try {
    const resp = await fetch("/api/sessions");
    const data = await resp.json();
    const sessions = (data.sessions ?? []).map((s: any) => ({
      ...s,
      provider: s.provider ?? "see",
      providerHost: s.providerHost ?? `http://localhost:${s.lcb_port}`,
    }));
    store.dispatch({ type: "session:sync", sessions });
  } catch {}
}

async function pollApollo(): Promise<void> {
  try {
    const resp = await fetch("/api/apollo");
    const data = await resp.json();
    const notifications = (data.notifications ?? []).map((n: any, i: number) => ({
      ...n,
      id: n.id ?? `apollo-${i}-${n.received_at}`,
    }));
    store.dispatch({ type: "apollo:sync", notifications });
  } catch {}
}

export async function initStore(): Promise<void> {
  await store.init();
  pollSessions();
  pollApollo();
}

export function startPolling(intervalMs = 3000): () => void {
  const id = setInterval(() => { pollSessions(); pollApollo(); }, intervalMs);
  return () => clearInterval(id);
}
