/**
 * @ave/avatar — Avatar Base Interface
 *
 * Every avatar implements this interface.
 * Avatars are discovered dynamically from avatars/ at CLI startup.
 */

import type { Command } from "commander";

export interface Order {
  name: string;
  scope: string;
  status: "open" | "in-progress" | "done" | "revoked";
  issued: string;
  issuer: string;
}

export interface Avatar {
  /** Avatar name identifier */
  name: string;
  /** Register CLI subcommands for this avatar */
  register(program: Command): void;
  /** Return this avatar's current context string */
  context(): string;
  /** Return open orders for this avatar */
  orders(): Order[];
}

export const AVATAR_VERSION = "0.0.1";
