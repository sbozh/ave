/**
 * @ave/tabularium — CLI surface.
 *
 * Mounted by packages/ave's commander program via `tabulariumCommand`.
 *
 *   ave tabularium install            — checkout the vault submodule
 *   ave tabularium status             — git status of the vault
 *   ave tabularium pull               — fast-forward pull from remote
 *   ave tabularium commit             — print commit rules + status (guidance)
 *   ave tabularium commit -m "<msg>"  — validate, stage all, commit
 *   ave tabularium push               — push to remote
 *   ave tabularium view [--port N]    — launch the Quartz web view
 *   ave tabularium view --setup       — one-time clone of the Quartz scaffold
 */

import { Command } from "commander";
import {
  install,
  pull,
  push,
  status,
  commit,
  view,
  setupQuartz,
  deploy,
  type OpResult,
} from "./index";

function report(r: OpResult): void {
  console.log(r.ok ? `✓ ${r.message}` : `✗ ${r.message}`);
  if (r.detail) console.log(r.detail);
  if (!r.ok) process.exitCode = 1;
}

export const tabulariumCommand = new Command("tabularium").description(
  "Tabularium knowledge vault — install, sync, and view the Obsidian submodule",
);

tabulariumCommand
  .command("install")
  .description("Checkout the vault submodule (git submodule update --init)")
  .action(() => report(install()));

tabulariumCommand
  .command("status")
  .description("Show the vault's working-tree status")
  .action(() => {
    const r = status();
    report(r);
    for (const line of r.changes) console.log(`  ${line}`);
  });

tabulariumCommand
  .command("pull")
  .description("Fast-forward pull the vault from its remote")
  .action(() => report(pull()));

tabulariumCommand
  .command("commit")
  .description("With -m: validate + commit. Without: print commit rules + status.")
  .option("-m, --message <msg>", "Commit message (must follow the vault commit rules)")
  .action((opts) => {
    const r = commit(opts.message);
    if (r.guidance) {
      console.log(r.guidance.rules);
      console.log(`\nVault on ${r.guidance.branch} — ${r.guidance.status.length} change(s):`);
      for (const line of r.guidance.status) console.log(`  ${line}`);
      return;
    }
    report(r);
  });

tabulariumCommand
  .command("push")
  .description("Push the vault to its remote")
  .action(() => report(push()));

tabulariumCommand
  .command("deploy")
  .description("Build with Quartz + deploy to Cloudflare Pages, gated by Basic Auth")
  .option("-n, --project-name <name>", "Cloudflare Pages project name", "tabularium")
  .option("-b, --branch <branch>", "Deploy branch (must match the project's production branch)", "main")
  .option("--build", "Build + write the auth gate, but skip the wrangler upload")
  .action((opts) => {
    const r = deploy({ projectName: opts.projectName, branch: opts.branch, buildOnly: opts.build });
    report(r);
    if (r.url) console.log(`  → ${r.url}`);
  });

tabulariumCommand
  .command("view")
  .description("Launch the ready-made Quartz web view against the vault")
  .option("-p, --port <port>", "Port to serve on", "8080")
  .option("--setup", "One-time: clone + install the Quartz scaffold")
  .option("--build", "Build only, do not serve")
  .action((opts) => {
    if (opts.setup) {
      report(setupQuartz());
      return;
    }
    const r = view({ port: parseInt(opts.port, 10), serve: !opts.build });
    report(r);
    if (r.url) console.log(`  → ${r.url}`);
    // Keep the process alive while Quartz serves.
    if (r.process) {
      process.on("SIGINT", () => {
        r.process?.kill();
        process.exit(0);
      });
    }
  });
