#!/usr/bin/env bun
/**
 * AVE MCP Server — entrypoint
 *
 * Spawned by Claude Code as a stdio MCP server.
 * Also starts an HTTP server on TAB_PORT when ave_init is called.
 *
 * Registration in .claude/settings.json:
 *   "mcpServers": { "ave": { "command": "bun", "args": ["run", "packages/ave/src/mcp/index.ts"] } }
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerTools } from "./tools";
import { resolve } from "path";

// Project root — the MCP server is always launched from the repo root
const projectRoot = resolve(process.cwd());

const server = new McpServer({
  name: "ave",
  version: "0.0.1",
});

registerTools(server, projectRoot);

const transport = new StdioServerTransport();
await server.connect(transport);

// stderr only — stdout is the MCP protocol channel
console.error("[ave-mcp] server started, waiting for commands...");
