/**
 * AVE MCP — tool registration
 *
 * Registers ave_init, ave_update, ave_close with the MCP server.
 * Each tool handler manages session state: DB + HTTP server.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  createSessionDb,
  sessionDbPath,
  insertSession,
  insertEvent,
  closeSession,
  getSession,
  getLatestEvent,
  findInterruptedSessions,
} from "./session-db";
import { startHttpServer, setTabState, pushEvent, findLcbPort, spawnLcbVite, notifyMainAve } from "./http";
import { registerTabulariumTools } from "@ave/tabularium/mcp";
import { writeFileSync } from "fs";
import { join } from "path";
import type { ActiveSession, LcbSession, MeanwhileQuestion, SessionEventRow } from "./types";

// Module-level state: active sessions keyed by session_id
const sessions = new Map<string, ActiveSession>();
const lcbSessions = new Map<string, LcbSession>();
const meanwhileQuestions = new Map<string, MeanwhileQuestion>();

export function registerTools(server: McpServer, projectRoot: string): void {
  // ---- tabularium vault tools (owned by @ave/tabularium) ----
  registerTabulariumTools(server, projectRoot);

  // ---- ave_init ----
  server.tool(
    "ave_init",
    "Open an AVE session. Creates session DB, starts tab HTTP server, detects interrupted sessions.",
    {
      session_id: z.string().describe("Session ID, e.g. cc-1743370000"),
      session_name: z.string().describe("Session name from -w flag"),
      tab_port: z.number().int().describe("Tab port from -t flag"),
      pid: z.number().int().optional().describe("Process ID to kill on ave_close"),
    },
    async ({ session_id, session_name, tab_port, pid }) => {
      // 1. Detect interrupted sessions from previous runs
      const interrupted = findInterruptedSessions(projectRoot);

      // 2. Create session DB
      const dbPath = sessionDbPath(projectRoot, session_name);
      const db = createSessionDb(dbPath);

      // 3. Insert session row
      insertSession(db, session_id, session_name, tab_port);

      // 4. Log init event
      const event: Omit<SessionEventRow, "id" | "created_at"> = {
        session_id,
        phase_id: null,
        type: "init",
        status: "working",
        summary: `Session opened: ${session_name} on port ${tab_port}`,
        context_used: null,
      };
      insertEvent(db, event);

      // 5. Start HTTP server on tab_port
      let tabReady = false;
      let httpServer;
      try {
        httpServer = startHttpServer(tab_port);
        setTabState({
          sessionId: session_id,
          sessionName: session_name,
          db,
          eventBuffer: [],
        });
        tabReady = true;
      } catch (err) {
        // Port in use or other error — proceed without tab
        const errMsg = err instanceof Error ? err.message : String(err);
        insertEvent(db, {
          session_id,
          phase_id: null,
          type: "update",
          status: "working",
          summary: `TAB_OFFLINE: HTTP server failed on port ${tab_port} — ${errMsg}`,
          context_used: null,
        });
      }

      // 6. Write session.env for other tools
      const envPath = join(dbPath, "..", "session.env");
      writeFileSync(envPath, [
        `SESSION_ID=${session_id}`,
        `SESSION_NAME=${session_name}`,
        `TAB_PORT=${tab_port}`,
        `TAB_READY=${tabReady}`,
        `DB_PATH=${dbPath}`,
        `STATUS=open`,
        "",
      ].join("\n"));

      // 7. Store active session
      if (httpServer) {
        sessions.set(session_id, {
          id: session_id,
          name: session_name,
          tabPort: tab_port,
          provider: "ave",
          providerHost: `http://localhost:${tab_port}`,
          pid,
          db,
          server: httpServer,
        });
      }

      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify({
            tab_ready: tabReady,
            tab_port,
            session_id,
            session_name,
            db_path: dbPath,
            interrupted_sessions: interrupted,
          }),
        }],
      };
    },
  );

  // ---- ave_update ----
  server.tool(
    "ave_update",
    "Log a session event. Called after each meaningful action.",
    {
      session_id: z.string().describe("Active session ID"),
      status: z.enum(["working", "waiting", "done", "blocked"]).describe("Current status"),
      summary: z.string().describe("One sentence — what just happened"),
      context_used: z.number().int().nullable().optional().describe("Token count if known"),
    },
    async ({ session_id, status, summary, context_used }) => {
      const active = sessions.get(session_id);
      if (!active) {
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({ error: "no active session", session_id }),
          }],
          isError: true,
        };
      }

      // Check if session was previously interrupted (detected on next call)
      const latest = getLatestEvent(active.db, session_id);
      const wasInterrupted = latest?.type === "interrupted";

      const event: Omit<SessionEventRow, "id" | "created_at"> = {
        session_id,
        phase_id: null,
        type: "update",
        status,
        summary,
        context_used: context_used ?? null,
      };
      const eventId = insertEvent(active.db, event);

      // Push to tab UI buffer
      pushEvent({ ...event, id: eventId });

      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify({
            logged: true,
            event_id: eventId,
            was_interrupted: wasInterrupted,
          }),
        }],
      };
    },
  );

  // ---- ave_close ----
  server.tool(
    "ave_close",
    "Close an AVE session. Only call on intentional completion.",
    {
      session_id: z.string().describe("Session ID to close"),
    },
    async ({ session_id }) => {
      const active = sessions.get(session_id);
      if (!active) {
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({ error: "no active session", session_id }),
          }],
          isError: true,
        };
      }

      // 1. Log close event
      insertEvent(active.db, {
        session_id,
        phase_id: null,
        type: "close",
        status: "done",
        summary: "Session closed by agent",
        context_used: null,
      });

      // 2. Mark session closed in DB
      closeSession(active.db, session_id);

      // 3. Update session.env
      const envPath = join(sessionDbPath(projectRoot, active.name), "..", "session.env");
      try {
        writeFileSync(envPath, [
          `SESSION_ID=${session_id}`,
          `SESSION_NAME=${active.name}`,
          `TAB_PORT=${active.tabPort}`,
          `TAB_READY=false`,
          `DB_PATH=${sessionDbPath(projectRoot, active.name)}`,
          `STATUS=closed`,
          "",
        ].join("\n"));
      } catch {
        // Best effort
      }

      // 4. Stop HTTP server (if present — oKtavian sessions don't have one)
      active.server?.stop();

      // 5. Kill process if pid was registered
      if (active.pid) {
        try { process.kill(active.pid); } catch {}
      }

      // 6. Close DB and remove from active map
      active.db.close();
      sessions.delete(session_id);

      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify({ closed: true, session_id }),
        }],
      };
    },
  );

  // ---- ave_claude ----
  server.tool(
    "ave_claude",
    "Register an LCB (Local Context Box) session. Called from a worktree Claude. Spawns LCB frontend, notifies main AVE.",
    {
      session_name: z.string().describe("Worktree/session name, e.g. 'MCP-SCP'"),
      worktree_path: z.string().describe("Absolute path to the worktree root"),
      ave_host: z.string().default("http://localhost:5173").describe("Main AVE app host, e.g. http://localhost:5173"),
    },
    async ({ session_name, worktree_path, ave_host }) => {
      const sessionId = `lcb-${Date.now()}`;

      // 1. Create local session DB inside the worktree
      const dbPath = sessionDbPath(worktree_path, session_name);
      const db = createSessionDb(dbPath);
      insertSession(db, sessionId, session_name, 0);
      insertEvent(db, {
        session_id: sessionId,
        phase_id: null,
        type: "lcb_spawn",
        status: "working",
        summary: `LCB spawned: ${session_name} at ${worktree_path}`,
        context_used: null,
      });

      // 2. Find available port and spawn LCB Vite frontend
      let lcbPort = 0;
      let viteProcess = null;
      try {
        lcbPort = await findLcbPort();
        viteProcess = spawnLcbVite(worktree_path, lcbPort);
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        insertEvent(db, {
          session_id: sessionId,
          phase_id: null,
          type: "update",
          status: "blocked",
          summary: `LCB_OFFLINE: Vite spawn failed — ${errMsg}`,
          context_used: null,
        });
      }

      // 3. Notify main AVE — capture response with session/tab IDs
      let notifyResult = null;
      if (lcbPort > 0) {
        notifyResult = await notifyMainAve(ave_host, sessionId, session_name, lcbPort);
      }
      const registered = notifyResult?.registered ?? false;

      // 4. Store registration data from main AVE in local DB
      if (notifyResult) {
        insertEvent(db, {
          session_id: sessionId,
          phase_id: null,
          type: "update",
          status: "working",
          summary: `REGISTERED with main AVE: session=${notifyResult.session_id} tab=:${notifyResult.lcb_port} at=${notifyResult.registered_at}`,
          context_used: null,
        });
      }

      // 5. Write session.env in worktree (includes main AVE registration data)
      const envPath = join(dbPath, "..", "session.env");
      writeFileSync(envPath, [
        `SESSION_ID=${sessionId}`,
        `SESSION_NAME=${session_name}`,
        `WORKTREE_PATH=${worktree_path}`,
        `LCB_PORT=${lcbPort}`,
        `AVE_HOST=${ave_host}`,
        `REGISTERED=${registered}`,
        `REGISTERED_AT=${notifyResult?.registered_at ?? ""}`,
        `DB_PATH=${dbPath}`,
        `STATUS=open`,
        "",
      ].join("\n"));

      // 6. Track LCB session
      lcbSessions.set(sessionId, {
        session_id: sessionId,
        session_name,
        worktree_path,
        lcb_port: lcbPort,
        ave_host,
        vite_process: viteProcess,
        registered,
      });

      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify({
            session_id: sessionId,
            session_name,
            worktree_path,
            lcb_port: lcbPort,
            lcb_url: lcbPort > 0 ? `http://localhost:${lcbPort}` : null,
            ave_host,
            registered,
            registered_at: notifyResult?.registered_at ?? null,
            db_path: dbPath,
          }),
        }],
      };
    },
  );

  // ---- ave_oKtavian ----
  server.tool(
    "ave_oKtavian",
    "Spawn the main AVE app as root. Manages root context, launches the admin panel (Vite on default port). Direct emperor channel.",
    {
      ave_host: z.string().default("http://localhost:5173").describe("Host for main AVE app"),
    },
    async ({ ave_host }) => {
      const sessionId = `oktavian-${Date.now()}`;

      // 1. Create root session DB
      const dbPath = sessionDbPath(projectRoot, "oktavian");
      const db = createSessionDb(dbPath);
      insertSession(db, sessionId, "oKtavian", 5173);
      insertEvent(db, {
        session_id: sessionId,
        phase_id: null,
        type: "oktavian",
        status: "working",
        summary: "oKtavian root session opened. Main AVE app managing root context.",
        context_used: null,
      });

      // 2. Spawn main AVE app (Vite on default port)
      let viteProcess = null;
      let appRunning = false;
      try {
        // Check if main app already running
        const resp = await fetch(`${ave_host}/`).catch(() => null);
        if (resp?.ok) {
          appRunning = true;
        } else {
          const { spawn } = await import("child_process");
          viteProcess = spawn("bunx", ["vite"], {
            cwd: join(projectRoot, "apps", "ave"),
            stdio: ["ignore", "pipe", "pipe"],
            env: { ...process.env, FORCE_COLOR: "1" },
            detached: true,
          });
          viteProcess.unref();
          viteProcess.stderr?.on("data", (chunk: Buffer) => {
            console.error(`[oKtavian:vite] ${chunk.toString().trim()}`);
          });
          // Wait for Vite to be ready
          for (let i = 0; i < 10; i++) {
            await new Promise(r => setTimeout(r, 500));
            const check = await fetch(`${ave_host}/`).catch(() => null);
            if (check?.ok) { appRunning = true; break; }
          }
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        insertEvent(db, {
          session_id: sessionId,
          phase_id: null,
          type: "update",
          status: "blocked",
          summary: `MAIN_AVE_OFFLINE: ${errMsg}`,
          context_used: null,
        });
      }

      // 3. Register in sessions map so ave_apollo can find it
      sessions.set(sessionId, {
        id: sessionId,
        name: "oKtavian",
        tabPort: 5173,
        provider: "oKtavian",
        providerHost: ave_host,
        role: "emperor",
        pid: viteProcess?.pid,
        db,
      });

      // 4. Write session.env
      const envPath = join(dbPath, "..", "session.env");
      writeFileSync(envPath, [
        `SESSION_ID=${sessionId}`,
        `SESSION_NAME=oKtavian`,
        `AVE_HOST=${ave_host}`,
        `APP_RUNNING=${appRunning}`,
        `DB_PATH=${dbPath}`,
        `STATUS=open`,
        "",
      ].join("\n"));

      // 5. List any existing LCB sessions for the admin view
      const activeLcbs = Array.from(lcbSessions.values()).map(s => ({
        session_id: s.session_id,
        session_name: s.session_name,
        lcb_port: s.lcb_port,
        registered: s.registered,
      }));

      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify({
            session_id: sessionId,
            role: "oKtavian",
            ave_host,
            app_running: appRunning,
            db_path: dbPath,
            active_lcbs: activeLcbs,
          }),
        }],
      };
    },
  );

  // ---- ave_apollo ----
  server.tool(
    "ave_apollo",
    "Guidance tool. Required params: session_id, mode ('guide' or 'meanwhile'), question. Use mode='guide' when confused — notifies user. Use mode='meanwhile' for temporary questions that get purged from LCB after resolution.",
    {
      session_id: z.string().describe("Active session ID"),
      mode: z.enum(["guide", "meanwhile"]).describe("'guide' = request help/notify user. 'meanwhile' = temporary question that gets deleted after answer."),
      question: z.string().describe("What the AI is confused about, or the meanwhile question"),
      context: z.string().optional().describe("Relevant context for the question"),
    },
    async ({ session_id, mode, question, context }) => {
      // Check if root session exists
      const active = sessions.get(session_id);
      const lcb = lcbSessions.get(session_id);
      if (!active && !lcb) {
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              error: "root_unavailable",
              session_id,
              message: "No active session found. Call ave_oKtavian or ave_init first to establish a root session.",
            }),
          }],
          isError: true,
        };
      }

      const db = active?.db ?? null;

      if (mode === "guide") {
        if (db) {
          insertEvent(db, {
            session_id,
            phase_id: null,
            type: "apollo",
            status: "waiting",
            summary: `APOLLO: ${question}`,
            context_used: null,
          });
        }

        // Notify main AVE if any LCB is registered
        for (const s of lcbSessions.values()) {
          if (s.registered && s.ave_host) {
            await fetch(`${s.ave_host}/api/notify/${encodeURIComponent(session_id)}/apollo`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ session_id, question, context: context ?? null }),
            }).catch(() => {});
          }
        }

        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              mode: "guide",
              notified: true,
              question,
              instruction: "User has been notified. Wait for their response before proceeding.",
            }),
          }],
        };
      }

      // mode === "meanwhile"
      const mwId = `mw-${Date.now()}`;
      const mw: MeanwhileQuestion = {
        id: mwId,
        session_id,
        question,
        answer: null,
        resolved: false,
        created_at: new Date().toISOString(),
      };
      meanwhileQuestions.set(mwId, mw);

      // Log it — this event will be purged when resolved
      if (db) {
        insertEvent(db, {
          session_id,
          phase_id: null,
          type: "meanwhile",
          status: "waiting",
          summary: `MEANWHILE: ${question}`,
          context_used: null,
        });
      }

      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify({
            mode: "meanwhile",
            meanwhile_id: mwId,
            question,
            instruction: "This is a temporary question. Once resolved, call ave_apollo_resolve to purge it from LCB context.",
          }),
        }],
      };
    },
  );

  // ---- ave_context ----
  server.tool(
    "ave_context",
    "Retrieve current session context. Fetches GET providerHost/context for main sessions, GET ave_host/api/context for LCBs. Returns role, events, apollo state.",
    {
      session_id: z.string().optional().describe("Session ID. If omitted, uses the first active session."),
    },
    async ({ session_id }) => {
      // Find the session
      let active: ActiveSession | undefined;
      let lcb: LcbSession | undefined;

      if (session_id) {
        active = sessions.get(session_id);
        lcb = lcbSessions.get(session_id);
      } else {
        // First active session
        active = sessions.values().next().value ?? undefined;
        if (!active) lcb = lcbSessions.values().next().value ?? undefined;
      }

      if (!active && !lcb) {
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({ error: "no_session", message: "No active session. Call ave_oKtavian or ave_claude first." }),
          }],
          isError: true,
        };
      }

      // Determine fetch URL
      const url = active
        ? (active.provider === "oKtavian" ? `${active.providerHost}/api/context` : `${active.providerHost}/context`)
        : `${lcb!.ave_host}/api/context`;

      try {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error(`${resp.status} ${resp.statusText}`);
        const context = await resp.json();

        // Enrich with role from session
        const role = active?.role ?? undefined;
        const sid = active?.id ?? lcb!.session_id;
        const name = active?.name ?? lcb!.session_name;

        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              session_id: sid,
              session_name: name,
              role: role ?? "peregrini",
              ...context,
            }),
          }],
        };
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              session_id: active?.id ?? lcb!.session_id,
              role: active?.role ?? "peregrini",
              provider_offline: true,
              error: errMsg,
            }),
          }],
          isError: true,
        };
      }
    },
  );

  // ---- ave_apollo_resolve ----
  server.tool(
    "ave_apollo_resolve",
    "Resolve and purge a meanwhile question from LCB. The question and answer are deleted — they never happened in the LCB context.",
    {
      meanwhile_id: z.string().describe("The meanwhile question ID to resolve"),
      answer: z.string().describe("The answer before it gets purged"),
    },
    async ({ meanwhile_id, answer }) => {
      const mw = meanwhileQuestions.get(meanwhile_id);
      if (!mw) {
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({ error: "meanwhile question not found", meanwhile_id }),
          }],
          isError: true,
        };
      }

      // Purge meanwhile events from session DB
      const active = sessions.get(mw.session_id);
      if (active?.db) {
        active.db.prepare(
          "DELETE FROM session_events WHERE session_id = ? AND type = 'meanwhile'"
        ).run(mw.session_id);
      }

      // Remove from memory
      meanwhileQuestions.delete(meanwhile_id);

      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify({
            purged: true,
            meanwhile_id,
            message: "Meanwhile question resolved and purged. It never happened.",
          }),
        }],
      };
    },
  );
}
