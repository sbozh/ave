/**
 * AVE Vite API Plugin
 *
 * Adds server middleware to handle /api routes on :3000.
 * Main endpoint: POST /api/notify/:sessionCode/tab — LCB registration.
 */

import type { Plugin, ViteDevServer } from "vite";

export interface LcbRegistration {
  session_id: string;
  session_name: string;
  lcb_port: number;
  registered_at: string;
}

export interface ApolloNotification {
  session_id: string;
  question: string;
  context: string | null;
  received_at: string;
}

// In-memory registry of active LCB sessions
const lcbRegistry = new Map<string, LcbRegistration>();
const apolloNotifications: ApolloNotification[] = [];

export function aveApiPlugin(): Plugin {
  return {
    name: "ave-api",
    configureServer(server: ViteDevServer) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();

        // POST /api/notify/:sessionCode/tab
        const notifyMatch = req.url.match(/^\/api\/notify\/([^/]+)\/tab$/);
        if (req.method === "POST" && notifyMatch) {
          const sessionCode = decodeURIComponent(notifyMatch[1]);
          let body = "";
          req.on("data", (chunk: Buffer) => { body += chunk.toString(); });
          req.on("end", () => {
            try {
              const data = JSON.parse(body);
              const registration: LcbRegistration = {
                session_id: data.session_id ?? sessionCode,
                session_name: data.session_name ?? "unknown",
                lcb_port: data.lcb_port ?? 0,
                registered_at: new Date().toISOString(),
              };
              lcbRegistry.set(sessionCode, registration);
              console.log(`[ave-api] LCB registered: ${registration.session_name} on :${registration.lcb_port}`);
              res.writeHead(200, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ registered: true, ...registration }));
            } catch {
              res.writeHead(400, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ error: "invalid JSON" }));
            }
          });
          return;
        }

        // POST /api/notify/:sessionCode/apollo — AI guidance notification
        const apolloMatch = req.url.match(/^\/api\/notify\/([^/]+)\/apollo$/);
        if (req.method === "POST" && apolloMatch) {
          const sessionCode = decodeURIComponent(apolloMatch[1]);
          let body = "";
          req.on("data", (chunk: Buffer) => { body += chunk.toString(); });
          req.on("end", () => {
            try {
              const data = JSON.parse(body);
              const notification: ApolloNotification = {
                session_id: data.session_id ?? sessionCode,
                question: data.question ?? "",
                context: data.context ?? null,
                received_at: new Date().toISOString(),
              };
              apolloNotifications.push(notification);
              console.log(`[ave-api] APOLLO from ${sessionCode}: ${notification.question}`);
              res.writeHead(200, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ received: true, ...notification }));
            } catch {
              res.writeHead(400, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ error: "invalid JSON" }));
            }
          });
          return;
        }

        // GET /api/apollo — list pending apollo notifications
        if (req.method === "GET" && req.url === "/api/apollo") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ notifications: apolloNotifications }));
          return;
        }

        // GET /api/context — full admin context for MCP consumers
        if (req.method === "GET" && req.url === "/api/context") {
          const sessions = Array.from(lcbRegistry.values());
          res.writeHead(200, {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          });
          res.end(JSON.stringify({
            role: "oKtavian",
            sessions,
            apollo: apolloNotifications,
            lcb_count: sessions.length,
            apollo_pending: apolloNotifications.length,
          }));
          return;
        }

        // GET /api/sessions — list all registered LCBs
        if (req.method === "GET" && req.url === "/api/sessions") {
          const sessions = Array.from(lcbRegistry.values());
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ sessions }));
          return;
        }

        // GET /api/sessions/:id — single LCB info
        const sessionMatch = req.url.match(/^\/api\/sessions\/([^/]+)$/);
        if (req.method === "GET" && sessionMatch) {
          const id = decodeURIComponent(sessionMatch[1]);
          const session = lcbRegistry.get(id);
          if (session) {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify(session));
          } else {
            res.writeHead(404, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "not found" }));
          }
          return;
        }

        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "unknown api route" }));
      });
    },
  };
}
