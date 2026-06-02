/**
 * @ave/chronos CLI — `ave chronos` subcommand surface.
 *
 * Mounted by packages/ave's commander program via `chronosCommand`.
 */

import { Command } from "commander";
import { startChronos } from "./index";

export const chronosCommand = new Command("chronos").description(
  "Time provider — sessions, presence, replay log, host/guest rooms",
);

chronosCommand
  .command("open")
  .description("Start the chronos server (sessions, presence, WS)")
  .option("-p, --port <port>", "Port to bind", "4000")
  .option("--db <path>", "SQLite path", ".ave/chronos.db")
  .action(async (opts) => {
    const handle = await startChronos({
      port: parseInt(opts.port, 10),
      dbPath: opts.db,
    });
    console.log(`chronos listening on :${handle.port}`);
    if (handle.tunnelUrl) console.log(`tunnel: ${handle.tunnelUrl}`);
    process.on("SIGINT", async () => {
      await handle.stop();
      process.exit(0);
    });
  });

chronosCommand
  .command("status")
  .description("Show active rooms and sessions")
  .action(() => {
    console.log("[chronos] status (skeleton — wire to running server in phase 3)");
  });

chronosCommand
  .command("close")
  .argument("<code>", "Room code to close")
  .description("Close a room by code")
  .action((code: string) => {
    console.log(`[chronos] close ${code} (skeleton — wire to running server in phase 3)`);
  });

chronosCommand
  .command("doctor")
  .description("Check chronos prerequisites (cloudflared, ports)")
  .action(() => {
    console.log("[chronos] doctor (skeleton — implemented in phase 5)");
  });
