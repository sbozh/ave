import { describe, it, expect } from "bun:test";
import { AveStore, NullPersistence, activeIframeUrl } from "../index";
import type { AveEvent, LcbSession } from "../index";

const session: LcbSession = {
  session_id: "lcb-1",
  session_name: "test-session",
  lcb_port: 3101,
  provider: "see",
  providerHost: "http://localhost:3101",
  registered_at: "2026-04-01T00:00:00Z",
};

describe("AveStore", () => {
  it("starts with empty state", () => {
    const store = new AveStore();
    const s = store.getState();
    expect(s.sessions).toEqual([]);
    expect(s.apollo).toEqual([]);
    expect(s.activeTab).toBeNull();
    expect(activeIframeUrl(s)).toBeNull();
    expect(s.sidebarOpen).toBe(true);
  });

  it("registers a session via dispatch", () => {
    const store = new AveStore();
    store.dispatch({ type: "session:register", session });
    expect(store.getState().sessions).toHaveLength(1);
    expect(store.getState().sessions[0].session_id).toBe("lcb-1");
  });

  it("deduplicates sessions on re-register", () => {
    const store = new AveStore();
    store.dispatch({ type: "session:register", session });
    store.dispatch({ type: "session:register", session: { ...session, lcb_port: 3102 } });
    expect(store.getState().sessions).toHaveLength(1);
    expect(store.getState().sessions[0].lcb_port).toBe(3102);
  });

  it("selects a session and derives iframe URL from session.see", () => {
    const store = new AveStore();
    store.dispatch({ type: "session:register", session });
    store.dispatch({ type: "session:select", sessionId: "lcb-1" });
    expect(store.getState().activeTab).toBe("lcb-1");
    expect(activeIframeUrl(store.getState())).toBe("http://localhost:3101");
  });

  it("clears iframe when selecting null (root)", () => {
    const store = new AveStore();
    store.dispatch({ type: "session:register", session });
    store.dispatch({ type: "session:select", sessionId: "lcb-1" });
    store.dispatch({ type: "session:select", sessionId: null });
    expect(activeIframeUrl(store.getState())).toBeNull();
  });

  it("removes a session and resets tab if active", () => {
    const store = new AveStore();
    store.dispatch({ type: "session:register", session });
    store.dispatch({ type: "session:select", sessionId: "lcb-1" });
    store.dispatch({ type: "session:remove", sessionId: "lcb-1" });
    expect(store.getState().sessions).toHaveLength(0);
    expect(store.getState().activeTab).toBeNull();
    expect(activeIframeUrl(store.getState())).toBeNull();
  });

  it("toggles sidebar", () => {
    const store = new AveStore();
    expect(store.getState().sidebarOpen).toBe(true);
    store.dispatch({ type: "sidebar:toggle" });
    expect(store.getState().sidebarOpen).toBe(false);
    store.dispatch({ type: "sidebar:toggle" });
    expect(store.getState().sidebarOpen).toBe(true);
  });

  it("notifies subscribers on dispatch", () => {
    const store = new AveStore();
    const events: AveEvent[] = [];
    store.subscribe((e) => events.push(e));
    store.dispatch({ type: "session:register", session });
    store.dispatch({ type: "sidebar:toggle" });
    expect(events).toHaveLength(2);
    expect(events[0].type).toBe("session:register");
    expect(events[1].type).toBe("sidebar:toggle");
  });

  it("supports typed event listeners via on()", () => {
    const store = new AveStore();
    const ids: string[] = [];
    store.on("session:register", (e) => ids.push(e.session.session_id));
    store.dispatch({ type: "session:register", session });
    store.dispatch({ type: "sidebar:toggle" }); // should NOT fire
    expect(ids).toEqual(["lcb-1"]);
  });

  it("unsubscribes cleanly", () => {
    const store = new AveStore();
    let count = 0;
    const unsub = store.subscribe(() => count++);
    store.dispatch({ type: "sidebar:toggle" });
    unsub();
    store.dispatch({ type: "sidebar:toggle" });
    expect(count).toBe(1);
  });

  it("maintains event log for replay", () => {
    const store = new AveStore();
    store.dispatch({ type: "session:register", session });
    store.dispatch({ type: "session:select", sessionId: "lcb-1" });
    const log = store.getLog();
    expect(log).toHaveLength(2);
    expect(log[0].seq).toBe(0);
    expect(log[1].seq).toBe(1);
    expect(log[0].event.type).toBe("session:register");
  });

  it("replays events from a given sequence", () => {
    const store = new AveStore();
    store.dispatch({ type: "session:register", session });
    store.dispatch({ type: "session:select", sessionId: "lcb-1" });

    // New store, replay from log
    const store2 = new AveStore();
    // Manually copy log entries and replay
    for (const entry of store.getLog()) {
      store2.dispatch(entry.event);
    }
    expect(store2.getState().sessions).toHaveLength(1);
    expect(store2.getState().activeTab).toBe("lcb-1");
    expect(activeIframeUrl(store2.getState())).toBe("http://localhost:3101");
  });

  it("prunes log at maxLogSize", () => {
    const store = new AveStore({ maxLogSize: 3 });
    for (let i = 0; i < 5; i++) {
      store.dispatch({ type: "sidebar:toggle" });
    }
    expect(store.getLog()).toHaveLength(3);
    expect(store.getLog()[0].seq).toBe(2); // first two pruned
  });

  it("calls persistence adapter on dispatch", async () => {
    const saved: any[] = [];
    const persistence = {
      async load() { return null; },
      async save(snapshot: any) { saved.push(snapshot); },
    };
    const store = new AveStore({ persistence });
    store.dispatch({ type: "sidebar:toggle" });
    // save is async fire-and-forget, give it a tick
    await new Promise(r => setTimeout(r, 10));
    expect(saved).toHaveLength(1);
    expect(saved[0].sidebarOpen).toBe(false);
  });

  it("hydrates from persistence on init", async () => {
    const persistence = {
      async load() {
        return {
          activeTab: "lcb-saved",
          sessions: [{ ...session, session_id: "lcb-saved" }],
          apollo: [],
          sidebarOpen: false,
        };
      },
      async save() {},
    };
    const store = new AveStore({ persistence });
    await store.init();
    expect(store.getState().activeTab).toBe("lcb-saved");
    expect(store.getState().sidebarOpen).toBe(false);
    expect(store.getState().sessions).toHaveLength(1);
  });

  it("bridges transport — incoming events reduce locally", async () => {
    let receiveCb: ((e: AveEvent) => void) | null = null;
    const transport = {
      send() {},
      onReceive(cb: (e: AveEvent) => void) { receiveCb = cb; },
      destroy() {},
    };
    const store = new AveStore({ transport });
    await store.init();

    // Simulate event arriving from other side
    receiveCb!({ type: "session:register", session });
    expect(store.getState().sessions).toHaveLength(1);
  });

  it("forwards dispatched events to transport", () => {
    const sent: AveEvent[] = [];
    const transport = {
      send(e: AveEvent) { sent.push(e); },
      onReceive() {},
      destroy() {},
    };
    const store = new AveStore({ transport });
    store.dispatch({ type: "sidebar:toggle" });
    expect(sent).toHaveLength(1);
    expect(sent[0].type).toBe("sidebar:toggle");
  });

  it("apollo: notify, sync, dismiss", () => {
    const store = new AveStore();
    const notif = { id: "a-1", session_id: "lcb-1", question: "What?", context: null, received_at: "now" };
    store.dispatch({ type: "apollo:notify", notification: notif });
    expect(store.getState().apollo).toHaveLength(1);

    // Dedup
    store.dispatch({ type: "apollo:notify", notification: notif });
    expect(store.getState().apollo).toHaveLength(1);

    // Dismiss
    store.dispatch({ type: "apollo:dismiss", id: "a-1" });
    expect(store.getState().apollo).toHaveLength(0);

    // Sync
    store.dispatch({ type: "apollo:sync", notifications: [notif, { ...notif, id: "a-2" }] });
    expect(store.getState().apollo).toHaveLength(2);
  });
});
