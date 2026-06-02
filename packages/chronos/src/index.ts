/**
 * @ave/chronos — time provider for AVE.
 *
 * Sessions are presences in LCBs. Chronos assigns a global monotonic seq#
 * to every event and persists the full log so any session timeline can be
 * replayed. Augments existing AVE infra (does not replace Vite api-plugin
 * or per-session MCP HTTP).
 *
 * Public surface:
 *   startChronos(config) → ChronosHandle
 */

export type { ChronosConfig, ChronosHandle } from "./types";

import type { ChronosConfig, ChronosHandle } from "./types";

const DEFAULT_PORT = 4000;

export async function startChronos(
  config: Partial<ChronosConfig> = {},
): Promise<ChronosHandle> {
  const port = config.port ?? DEFAULT_PORT;
  const dbPath = config.dbPath ?? ".ave/chronos.db";

  console.log(`[chronos] would start on :${port}, db=${dbPath} (skeleton)`);

  return {
    port,
    tunnelUrl: null,
    async stop() {
      console.log(`[chronos] stop (skeleton)`);
    },
  };
}
