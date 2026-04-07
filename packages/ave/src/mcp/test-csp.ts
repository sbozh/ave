/**
 * CSP Handshake Test
 *
 * Tests: ave_claude → LCB spawn → main AVE notification
 * Run with: bun run packages/ave/src/mcp/test-csp.ts
 */

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const transport = new StdioClientTransport({
  command: "bun",
  args: ["run", "packages/ave/src/mcp/index.ts"],
});

const client = new Client({ name: "csp-test", version: "0.1.0" });
await client.connect(transport);

// List tools — should include all 6
const tools = await client.listTools();
const names = tools.tools.map(t => t.name);
console.log("Tools:", names);

const expected = ["ave_init", "ave_update", "ave_close", "ave_claude", "ave_oKtavian", "ave_apollo", "ave_apollo_resolve"];
for (const name of expected) {
  console.log(`  ${names.includes(name) ? "PASS" : "FAIL"}: ${name}`);
}

// Call ave_claude — use current directory as a fake worktree
const result = await client.callTool({
  name: "ave_claude",
  arguments: {
    session_name: "csp-test-session",
    worktree_path: process.cwd(),
    ave_host: "http://localhost:3000",
  },
});

const response = JSON.parse((result.content as any)[0].text);
console.log("ave_claude response:", response);

// Verify response shape
const checks = [
  ["session_id", typeof response.session_id === "string"],
  ["session_name", response.session_name === "csp-test-session"],
  ["lcb_port in 31xx", response.lcb_port >= 3100 && response.lcb_port <= 3199],
  ["lcb_url set", response.lcb_url?.startsWith("http://localhost:31")],
  ["db_path set", typeof response.db_path === "string"],
];

for (const [name, ok] of checks) {
  console.log(`  ${ok ? "PASS" : "FAIL"}: ${name}`);
}

// Give Vite a moment to start, then check if it responds
if (response.lcb_port > 0) {
  await new Promise(r => setTimeout(r, 3000));
  try {
    const viteResp = await fetch(`http://localhost:${response.lcb_port}/`);
    console.log(`  ${viteResp.ok ? "PASS" : "FAIL"}: LCB Vite responds on :${response.lcb_port} (status ${viteResp.status})`);
  } catch (err) {
    console.log(`  FAIL: LCB Vite not responding on :${response.lcb_port}`);
  }
}

// Check if main AVE was notified (it might not be running)
console.log(`  INFO: registered with main AVE: ${response.registered}`);

// Cleanup
await client.close();

// Kill any remaining Vite process
process.exit(0);
