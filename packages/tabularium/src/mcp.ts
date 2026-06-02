/**
 * @ave/tabularium — MCP tools.
 *
 * Registers ave_tabularium_* tools so code agents can drive the vault in-session:
 * status, pull, commit, push, view. Mirrors the registration style of
 * packages/ave/src/mcp/tools.ts.
 *
 * `ave_tabularium_commit` without a message returns the commit *rules* + status
 * as guidance — the agent composes a conforming message, then calls again with it.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { install, pull, push, status, commit, view, deploy } from "./index";

function text(data: unknown, isError = false) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data) }],
    ...(isError ? { isError: true } : {}),
  };
}

export function registerTabulariumTools(server: McpServer, projectRoot: string): void {
  // ---- ave_tabularium_status ----
  server.tool(
    "ave_tabularium_status",
    "Show the Tabularium vault's git status (branch, dirty flag, changed files).",
    {},
    async () => text(status(projectRoot)),
  );

  // ---- ave_tabularium_install ----
  server.tool(
    "ave_tabularium_install",
    "Checkout the Tabularium vault submodule (git submodule update --init).",
    {},
    async () => {
      const r = install(projectRoot);
      return text(r, !r.ok);
    },
  );

  // ---- ave_tabularium_pull ----
  server.tool(
    "ave_tabularium_pull",
    "Fast-forward pull the Tabularium vault from its remote.",
    {},
    async () => {
      const r = pull(projectRoot);
      return text(r, !r.ok);
    },
  );

  // ---- ave_tabularium_commit ----
  server.tool(
    "ave_tabularium_commit",
    "Commit the vault. WITHOUT message: returns commit rules + status as guidance (nothing is committed) — read the rules, compose a conforming message, then call again WITH message. WITH message: validates against the rules, stages all, commits.",
    {
      message: z
        .string()
        .optional()
        .describe("Commit message following the vault rules (e.g. 'note: ...'). Omit to fetch the rules first."),
    },
    async ({ message }) => {
      const r = commit(message, projectRoot);
      return text(r, !r.ok);
    },
  );

  // ---- ave_tabularium_push ----
  server.tool(
    "ave_tabularium_push",
    "Push the Tabularium vault to its remote.",
    {},
    async () => {
      const r = push(projectRoot);
      return text(r, !r.ok);
    },
  );

  // ---- ave_tabularium_view ----
  server.tool(
    "ave_tabularium_view",
    "Launch the ready-made Quartz web view against the vault (detached). Returns the URL. Run `ave tabularium view --setup` once first if the Quartz scaffold is missing.",
    {
      port: z.number().int().optional().describe("Port to serve on (default 8080)"),
    },
    async ({ port }) => {
      const r = view({ root: projectRoot, port, detached: true });
      // Drop the non-serializable child handle before returning.
      const { process: _proc, ...rest } = r;
      return text(rest, !r.ok);
    },
  );

  // ---- ave_tabularium_deploy ----
  server.tool(
    "ave_tabularium_deploy",
    "Build the vault with Quartz and deploy it to Cloudflare Pages behind Basic Auth. Prereqs: scaffold cloned (`ave tabularium view --setup`), wrangler authed, and BASIC_AUTH_USER/BASIC_AUTH_PASS set on the Pages project. Use build_only to verify the build + auth gate without uploading.",
    {
      project_name: z.string().optional().describe("Cloudflare Pages project name (default 'tabularium')"),
      branch: z.string().optional().describe("Deploy branch — must match the project's production branch (default 'main') so production env vars apply"),
      build_only: z.boolean().optional().describe("Build + write the auth gate but skip the wrangler upload"),
    },
    async ({ project_name, branch, build_only }) => {
      const r = deploy({ root: projectRoot, projectName: project_name, branch, buildOnly: build_only });
      return text(r, !r.ok);
    },
  );
}
