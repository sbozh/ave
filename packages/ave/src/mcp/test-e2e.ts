import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const transport = new StdioClientTransport({
  command: "bun",
  args: ["run", "packages/ave/src/mcp/index.ts"],
});

const client = new Client({ name: "test-client", version: "0.1.0" });
await client.connect(transport);

// List available tools
const tools = await client.listTools();
console.log("Tools:", tools.tools.map(t => t.name));

// Call ave_init
const initResult = await client.callTool({
  name: "ave_init",
  arguments: {
    session_id: "cc-test-1234",
    session_name: "test-session",
    tab_port: 9871,
  },
});
console.log("ave_init:", JSON.parse((initResult.content as any)[0].text));

// Call ave_update
const updateResult = await client.callTool({
  name: "ave_update",
  arguments: {
    session_id: "cc-test-1234",
    status: "working",
    summary: "Testing the MCP server",
    context_used: 500,
  },
});
console.log("ave_update:", JSON.parse((updateResult.content as any)[0].text));

// Test HTTP endpoint
const meResp = await fetch("http://localhost:9871/me");
console.log("GET /me:", await meResp.json());

// Call ave_close
const closeResult = await client.callTool({
  name: "ave_close",
  arguments: { session_id: "cc-test-1234" },
});
console.log("ave_close:", JSON.parse((closeResult.content as any)[0].text));

await client.close();
process.exit(0);
