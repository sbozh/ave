#!/usr/bin/env bun
/**
 * AVE CLI — the spine of the empire.
 * Every `ave [command]` routes through here.
 */

import { Command } from "commander";

const program = new Command();

program
  .name("ave")
  .description("AVE — Avatar Virtual Engine")
  .version("0.0.1");

// Commands will be registered in Phase 4
// For now, the spine exists.

program.parse();
