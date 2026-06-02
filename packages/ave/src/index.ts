#!/usr/bin/env bun
/**
 * AVE CLI — the spine of the empire.
 * Every `ave [command]` routes through here.
 */

import { Command } from "commander";
import { cowork } from "./cowork";
import { previewCowork } from "./preview";
import { memoCommand } from "@ave/memo/cli";
import { chronosCommand } from "@ave/chronos/cli";
import { tabulariumCommand } from "@ave/tabularium/cli";

const program = new Command();

program
  .name("ave")
  .description("AVE — Avatar Virtual Engine")
  .version("0.0.1");

// --- cowork command ---
program
  .command("cowork")
  .description("Bootstrap governance context. Load facts. Detect mismatches. Ready the empire.")
  .option("-q, --quiet", "Suppress output (return result only)")
  .option("--old <techs>", "Stale tech to flag as conflicting, comma-separated (e.g. React,Next.js)")
  .option("--new <techs>", "Replacement tech that law mandates, comma-separated (e.g. Solid.js,bun)")
  .option("--file <path>", "External context file to scan for mismatches")
  .action((opts) => {
    const result = cowork({
      verbose: !opts.quiet,
      oldTech: opts.old?.split(","),
      newTech: opts.new?.split(","),
      inputFile: opts.file,
    });
    if (opts.quiet) {
      console.log(JSON.stringify(result));
    }
    process.exit(result.status === "OPERATIONAL" ? 0 : 1);
  });

// --- memo command (owned by @ave/memo) ---
// Sub-commands: list, get, add, scope
program.addCommand(memoCommand);

// memo cowork --preview lives here because it depends on packages/ave internals
memoCommand
  .command("cowork")
  .description("Diff gov files against memo. Show what cowork would change.")
  .option("-q, --quiet", "Suppress output (return JSON only)")
  .action((opts) => {
    const result = previewCowork(!opts.quiet);
    if (opts.quiet) console.log(JSON.stringify(result));
  });

// --- chronos command (owned by @ave/chronos) ---
program.addCommand(chronosCommand);

// --- tabularium command (owned by @ave/tabularium) ---
program.addCommand(tabulariumCommand);

// Future commands registered here by avatars
// program.command("see")...

program.parse();
