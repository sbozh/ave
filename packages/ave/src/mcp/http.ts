/**
 * AVE MCP — HTTP server for tab UI
 *
 * Runs on TAB_PORT alongside the stdio MCP server.
 * The AVE tab UI connects here to get session state and receive notifications.
 */

import type { Database } from "bun:sqlite";
import { getSession, getLatestEvent, getPhases } from "./session-db";
import type { SessionEventRow } from "./types";

// In-memory event buffer for the tab UI to poll
const MAX_BUFFER = 50;

interface TabState {
  sessionId: string;
  sessionName: string;
  db: Database;
  /** Recent events the tab hasn't seen yet */
  eventBuffer: SessionEventRow[];
}

let tabState: TabState | null = null;

export function setTabState(state: TabState): void {
  tabState = state;
}

export function pushEvent(event: SessionEventRow): void {
  if (!tabState) return;
  tabState.eventBuffer.push(event);
  if (tabState.eventBuffer.length > MAX_BUFFER) {
    tabState.eventBuffer = tabState.eventBuffer.slice(-MAX_BUFFER);
  }
}

/**
 * Start the HTTP server on the given port.
 * Routes:
 *   GET  /me     — session info + current status
 *   GET  /events — recent events (poll endpoint for tab)
 *   POST /mcp    — reserved for future push notifications
 */
export function startHttpServer(port: number) {
  return Bun.serve({
    port,
    fetch(req) {
      const url = new URL(req.url);

      if (req.method === "GET" && url.pathname === "/me") {
        return handleMe();
      }

      if (req.method === "GET" && url.pathname === "/context") {
        return handleContext();
      }

      if (req.method === "GET" && url.pathname === "/events") {
        return handleEvents(url);
      }

      if (req.method === "POST" && url.pathname === "/mcp") {
        return handleMcpPost(req);
      }

      return new Response(JSON.stringify({ error: "not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

function handleMe(): Response {
  if (!tabState) {
    return json({ error: "no active session" }, 503);
  }

  const session = getSession(tabState.db, tabState.sessionId);
  const latest = getLatestEvent(tabState.db, tabState.sessionId);
  const phases = getPhases(tabState.db, tabState.sessionId);

  return json({
    session_id: tabState.sessionId,
    session_name: tabState.sessionName,
    status: session?.status ?? "unknown",
    latest_event: latest
      ? { type: latest.type, status: latest.status, summary: latest.summary, at: latest.created_at }
      : null,
    phases: phases.map((p) => ({ id: p.id, name: p.name, owner: p.owner, chapter: p.chapter, status: p.status })),
  });
}

function handleContext(): Response {
  if (!tabState) {
    return json({ error: "no active session" }, 503);
  }

  const session = getSession(tabState.db, tabState.sessionId);
  const latest = getLatestEvent(tabState.db, tabState.sessionId);
  const phases = getPhases(tabState.db, tabState.sessionId);
  const events = tabState.db.prepare(
    "SELECT type, status, summary, created_at FROM session_events WHERE session_id = ? ORDER BY id DESC LIMIT 20"
  ).all(tabState.sessionId) as Pick<SessionEventRow, "type" | "status" | "summary" | "created_at">[];

  return json({
    session_id: tabState.sessionId,
    session_name: tabState.sessionName,
    status: session?.status ?? "unknown",
    latest: latest ? { type: latest.type, status: latest.status, summary: latest.summary } : null,
    events,
    phases: phases.map(p => ({ id: p.id, name: p.name, owner: p.owner, status: p.status })),
  });
}

function handleEvents(url: URL): Response {
  if (!tabState) {
    return json({ error: "no active session" }, 503);
  }

  const since = url.searchParams.get("since");

  // If "since" is provided, query DB for events after that ID
  if (since) {
    const sinceId = parseInt(since, 10);
    const events = tabState.db.prepare(
      "SELECT * FROM session_events WHERE session_id = ? AND id > ? ORDER BY id ASC"
    ).all(tabState.sessionId, sinceId) as SessionEventRow[];
    return json({ events });
  }

  // Otherwise return buffered events and clear
  const events = [...tabState.eventBuffer];
  tabState.eventBuffer = [];
  return json({ events });
}

async function handleMcpPost(req: Request): Promise<Response> {
  // Reserved for future push/webhook integrations
  const body = await req.json().catch(() => null);
  return json({ received: true, body });
}

// ---- LCB Frontend Spawner ----

import { spawn, type ChildProcess } from "child_process";
import { createServer } from "net";

const LCB_PORT_MIN = 3100;
const LCB_PORT_MAX = 3199;

/** Find an available port in the 31xx range. */
export async function findLcbPort(): Promise<number> {
  for (let port = LCB_PORT_MIN; port <= LCB_PORT_MAX; port++) {
    const available = await checkPort(port);
    if (available) return port;
  }
  throw new Error(`No available port in ${LCB_PORT_MIN}-${LCB_PORT_MAX}`);
}

function checkPort(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });
    server.listen(port, "127.0.0.1");
  });
}

/**
 * Spawn a Vite dev server for an LCB worktree.
 * Runs `bunx vite --port <port>` inside the worktree's apps/ave/ directory.
 */
export function spawnLcbVite(worktreePath: string, port: number): ChildProcess {
  const appDir = `${worktreePath}/apps/ave`;
  const child = spawn("bunx", ["vite", "--port", String(port), "--strictPort"], {
    cwd: appDir,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, FORCE_COLOR: "1" },
  });

  child.stderr?.on("data", (chunk: Buffer) => {
    console.error(`[lcb:${port}] ${chunk.toString().trim()}`);
  });

  child.on("exit", (code) => {
    console.error(`[lcb:${port}] vite exited with code ${code}`);
  });

  return child;
}

export interface NotifyResult {
  registered: boolean;
  session_id: string;
  session_name: string;
  lcb_port: number;
  registered_at: string;
}

/**
 * Notify main AVE that an LCB has spawned.
 * POST $AVE_HOST/api/notify/:sessionCode/tab
 * Returns the registration data from main AVE (session + tab IDs) for local DB storage.
 */
export async function notifyMainAve(
  aveHost: string,
  sessionId: string,
  sessionName: string,
  lcbPort: number,
): Promise<NotifyResult | null> {
  try {
    const url = `${aveHost}/api/notify/${encodeURIComponent(sessionId)}/tab`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId, session_name: sessionName, lcb_port: lcbPort }),
    });
    if (!resp.ok) return null;
    return await resp.json() as NotifyResult;
  } catch {
    console.error(`[ave_claude] Failed to notify main AVE at ${aveHost}`);
    return null;
  }
}
