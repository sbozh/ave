/**
 * @ave/tabularium — the knowledge vault.
 *
 * Tabularium is an Obsidian vault wired into AVE as a git submodule
 * (vaults/tabularium → git@github.com:sbozh/tabularium-business.git).
 *
 * This module is the platform-agnostic core: it resolves the vault path,
 * runs git operations against the submodule, and launches a *ready-made*
 * web view (Quartz) — AVE writes no viewer of its own.
 *
 * Both the `ave tabularium` CLI (./cli) and the MCP tools (./mcp) call into here.
 */

import { spawn, spawnSync, type ChildProcess } from "child_process";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { resolve, join } from "path";
import { COMMIT_RULES_TEXT, validateCommitMessage } from "./commit-rules";
import { BASIC_AUTH_MIDDLEWARE } from "./deploy-template";

export { COMMIT_RULES_TEXT, validateCommitMessage, COMMIT_TYPES } from "./commit-rules";

// ─── Config ────────────────────────────────────────────────────

/** Submodule path relative to the repo root. */
export const VAULT_REL = "vaults/tabularium";
/** Branch the vault tracks — commit/push target this, and CI deploys from it. */
export const VAULT_BRANCH = "main";

/** Quartz scaffold lives here; its content dir is pointed at the vault. */
const QUARTZ_REL = ".ave/quartz";
const QUARTZ_REPO = "https://github.com/jackyzha0/quartz.git";
/** Pin to the stable v4 line — its `quartz build --directory` flow is what we drive. */
const QUARTZ_BRANCH = "v4";
const DEFAULT_VIEW_PORT = 8080;

/** Quartz build output dir (relative to the scaffold) and the default CF project. */
const BUILD_OUTPUT = "public";
const DEFAULT_PROJECT = "tabularium";
/**
 * Deploy onto the project's production branch so the production env vars
 * (BASIC_AUTH_USER / BASIC_AUTH_PASS) are exposed — preview deployments get a
 * separate, empty env and the auth gate would 500.
 */
const DEFAULT_BRANCH = "main";

/** Resolve the absolute vault path from a repo root (defaults to cwd). */
export function vaultPath(root: string = process.cwd()): string {
  return resolve(root, VAULT_REL);
}

// ─── git helpers ───────────────────────────────────────────────

interface GitResult {
  ok: boolean;
  code: number;
  stdout: string;
  stderr: string;
}

/** Run a git command inside the vault submodule. */
function git(root: string, args: string[]): GitResult {
  const r = spawnSync("git", ["-C", vaultPath(root), ...args], {
    encoding: "utf-8",
  });
  return {
    ok: r.status === 0,
    code: r.status ?? -1,
    stdout: (r.stdout ?? "").trim(),
    stderr: (r.stderr ?? "").trim(),
  };
}

/** True when the submodule has been checked out (not just an empty gitlink). */
export function isInstalled(root: string = process.cwd()): boolean {
  return existsSync(join(vaultPath(root), ".git"));
}

// ─── Operations ────────────────────────────────────────────────

export interface OpResult {
  op: string;
  ok: boolean;
  message: string;
  detail?: string;
}

/** Ensure the submodule is checked out and sitting on its tracking branch. */
export function install(root: string = process.cwd()): OpResult {
  const r = spawnSync(
    "git",
    ["submodule", "update", "--init", "--recursive", VAULT_REL],
    { cwd: root, encoding: "utf-8" },
  );
  if (r.status !== 0) {
    return {
      op: "install",
      ok: false,
      message: "Failed to init submodule.",
      detail: ((r.stderr ?? "") + (r.stdout ?? "")).trim() || undefined,
    };
  }

  // `submodule update` leaves a detached HEAD; switch to the branch so that
  // commit/push target it (and CI deploys from it) instead of a loose commit.
  const checkout = git(root, ["checkout", VAULT_BRANCH]);
  return {
    op: "install",
    ok: checkout.ok,
    message: checkout.ok
      ? `Vault submodule ready on ${VAULT_BRANCH}.`
      : `Submodule checked out, but couldn't switch to ${VAULT_BRANCH}.`,
    detail: checkout.ok ? undefined : checkout.stderr || undefined,
  };
}

/** Fast-forward pull the vault from its remote. */
export function pull(root: string = process.cwd()): OpResult {
  if (!isInstalled(root)) return notInstalled("pull");
  const r = git(root, ["pull", "--ff-only"]);
  return {
    op: "pull",
    ok: r.ok,
    message: r.ok ? "Vault pulled." : "Pull failed.",
    detail: r.stdout || r.stderr || undefined,
  };
}

/** Working-tree status of the vault. */
export function status(root: string = process.cwd()): OpResult & {
  branch: string;
  dirty: boolean;
  changes: string[];
} {
  if (!isInstalled(root)) {
    return { ...notInstalled("status"), branch: "", dirty: false, changes: [] };
  }
  const branch = git(root, ["rev-parse", "--abbrev-ref", "HEAD"]).stdout;
  const porcelain = git(root, ["status", "--porcelain"]);
  const changes = porcelain.stdout ? porcelain.stdout.split("\n") : [];
  return {
    op: "status",
    ok: porcelain.ok,
    message: changes.length
      ? `${changes.length} change(s) on ${branch}.`
      : `Clean working tree on ${branch}.`,
    branch,
    dirty: changes.length > 0,
    changes,
  };
}

export interface CommitResult extends OpResult {
  /** When no message was supplied: the rules + status the agent must follow. */
  guidance?: { rules: string; status: string[]; branch: string };
}

/**
 * Commit the vault.
 *
 * - Without a message: returns the commit rules + current status as *guidance*.
 *   Nothing is committed — the agent composes a conforming message and calls again.
 * - With a message: validates it, stages everything, and commits inside the vault.
 */
export function commit(message: string | undefined, root: string = process.cwd()): CommitResult {
  if (!isInstalled(root)) return notInstalled("commit");

  const st = status(root);

  if (!message) {
    return {
      op: "commit",
      ok: true,
      message: "Guidance only — no commit made. Compose a message per the rules, then re-run with -m.",
      guidance: { rules: COMMIT_RULES_TEXT, status: st.changes, branch: st.branch },
    };
  }

  if (!st.dirty) {
    return { op: "commit", ok: false, message: "Nothing to commit — vault is clean." };
  }

  const invalid = validateCommitMessage(message);
  if (invalid) {
    return { op: "commit", ok: false, message: `Rejected: ${invalid}`, detail: COMMIT_RULES_TEXT };
  }

  const add = git(root, ["add", "-A"]);
  if (!add.ok) {
    return { op: "commit", ok: false, message: "git add failed.", detail: add.stderr || undefined };
  }
  const c = git(root, ["commit", "-m", message]);
  return {
    op: "commit",
    ok: c.ok,
    message: c.ok ? "Vault committed." : "Commit failed.",
    detail: c.stdout || c.stderr || undefined,
  };
}

/** Push the vault to its remote. */
export function push(root: string = process.cwd()): OpResult {
  if (!isInstalled(root)) return notInstalled("push");
  const r = git(root, ["push"]);
  return {
    op: "push",
    ok: r.ok,
    message: r.ok ? "Vault pushed." : "Push failed.",
    detail: r.stdout || r.stderr || undefined,
  };
}

function notInstalled(op: string): OpResult {
  return {
    op,
    ok: false,
    message: "Vault not installed. Run `ave tabularium install` first.",
  };
}

// ─── View (ready-made Quartz) ──────────────────────────────────

export interface ViewResult extends OpResult {
  url?: string;
  port?: number;
  process?: ChildProcess;
}

/**
 * Launch the ready-made Quartz web view against the vault.
 *
 * Quartz is a normal project (config + layout) that renders a `content`
 * directory; we keep a scaffold under .ave/quartz and point its `--directory`
 * at the vault, so the vault's .md is rendered without any viewer code of ours.
 *
 * `serve` builds + serves with hot-rebuild on :port. Set serve=false to just build.
 */
export function view(
  opts: { root?: string; port?: number; serve?: boolean; detached?: boolean } = {},
): ViewResult {
  const root = opts.root ?? process.cwd();
  const port = opts.port ?? DEFAULT_VIEW_PORT;
  const serve = opts.serve ?? true;
  const detached = opts.detached ?? false;

  if (!isInstalled(root)) return notInstalled("view");

  const quartzDir = resolve(root, QUARTZ_REL);
  if (!existsSync(quartzDir)) {
    return {
      op: "view",
      ok: false,
      message:
        "Quartz scaffold missing. Run `ave tabularium view --setup` to clone it once.",
    };
  }

  const args = [
    "quartz",
    "build",
    ...(serve ? ["--serve", "--port", String(port)] : []),
    "--directory",
    vaultPath(root),
  ];
  const child = spawn("npx", args, {
    cwd: quartzDir,
    stdio: detached ? "ignore" : ["ignore", "inherit", "inherit"],
    env: { ...process.env, FORCE_COLOR: "1" },
    detached,
  });
  if (detached) child.unref();

  return {
    op: "view",
    ok: true,
    message: serve ? `Quartz serving the vault on :${port}.` : "Quartz build started.",
    url: serve ? `http://localhost:${port}` : undefined,
    port: serve ? port : undefined,
    process: child,
  };
}

/** One-time clone + install of the Quartz scaffold under .ave/quartz. */
export function setupQuartz(root: string = process.cwd()): OpResult {
  const quartzDir = resolve(root, QUARTZ_REL);
  if (existsSync(quartzDir)) {
    return { op: "setup", ok: true, message: "Quartz scaffold already present." };
  }
  const clone = spawnSync(
    "git",
    ["clone", "--depth", "1", "--branch", QUARTZ_BRANCH, QUARTZ_REPO, quartzDir],
    { encoding: "utf-8" },
  );
  if (clone.status !== 0) {
    return { op: "setup", ok: false, message: "Failed to clone Quartz.", detail: clone.stderr?.trim() };
  }
  const inst = spawnSync("npm", ["install"], { cwd: quartzDir, encoding: "utf-8" });
  return {
    op: "setup",
    ok: inst.status === 0,
    message: inst.status === 0 ? "Quartz scaffold ready." : "Quartz npm install failed.",
    detail: inst.status === 0 ? undefined : inst.stderr?.trim(),
  };
}

// ─── Deploy (Cloudflare Pages + Basic Auth) ────────────────────

/** Write the Basic Auth Pages Function into the scaffold's functions/ dir. */
export function writeBasicAuthGate(root: string = process.cwd()): OpResult {
  const quartzDir = resolve(root, QUARTZ_REL);
  if (!existsSync(quartzDir)) {
    return { op: "gate", ok: false, message: "Quartz scaffold missing. Run `ave tabularium view --setup` first." };
  }
  const fnDir = join(quartzDir, "functions");
  mkdirSync(fnDir, { recursive: true });
  writeFileSync(join(fnDir, "_middleware.js"), BASIC_AUTH_MIDDLEWARE);
  return { op: "gate", ok: true, message: "Basic Auth middleware written to functions/_middleware.js." };
}

export interface DeployResult extends OpResult {
  url?: string;
  projectName?: string;
}

/**
 * Build the vault with Quartz and deploy it to Cloudflare Pages, gated by Basic Auth.
 *
 * Steps: ensure scaffold → write Basic Auth Function → `quartz build` → `wrangler pages deploy`.
 *
 * Prereqs (one-time, outside this command):
 *   - `ave tabularium view --setup` to clone the Quartz scaffold
 *   - wrangler authed: `wrangler login` or CLOUDFLARE_API_TOKEN
 *   - the Pages project exists, with BASIC_AUTH_USER / BASIC_AUTH_PASS set as env vars
 */
export function deploy(
  opts: { root?: string; projectName?: string; branch?: string; buildOnly?: boolean } = {},
): DeployResult {
  const root = opts.root ?? process.cwd();
  const projectName = opts.projectName ?? DEFAULT_PROJECT;
  const branch = opts.branch ?? DEFAULT_BRANCH;
  const buildOnly = opts.buildOnly ?? false;

  if (!isInstalled(root)) return notInstalled("deploy");

  const quartzDir = resolve(root, QUARTZ_REL);
  if (!existsSync(quartzDir)) {
    return { op: "deploy", ok: false, message: "Quartz scaffold missing. Run `ave tabularium view --setup` first." };
  }

  // 1. Basic Auth gate
  const gate = writeBasicAuthGate(root);
  if (!gate.ok) return { ...gate, op: "deploy" };

  // 2. Build the static site from the vault
  const build = spawnSync(
    "npx",
    ["quartz", "build", "--directory", vaultPath(root)],
    { cwd: quartzDir, encoding: "utf-8" },
  );
  if (build.status !== 0) {
    return { op: "deploy", ok: false, message: "Quartz build failed.", detail: (build.stderr || build.stdout)?.trim() };
  }

  if (buildOnly) {
    return {
      op: "deploy",
      ok: true,
      message: `Built (Basic-Auth-gated) to ${QUARTZ_REL}/${BUILD_OUTPUT}. Skipped upload (--build).`,
      projectName,
    };
  }

  // 3. Deploy to Cloudflare Pages
  const dep = spawnSync(
    "npx",
    [
      "wrangler", "pages", "deploy", BUILD_OUTPUT,
      "--project-name", projectName,
      "--branch", branch,
      "--commit-dirty=true",
    ],
    { cwd: quartzDir, encoding: "utf-8" },
  );
  const out = ((dep.stdout ?? "") + (dep.stderr ?? "")).trim();
  const urlMatch = out.match(/https?:\/\/[^\s]+\.pages\.dev[^\s]*/);
  return {
    op: "deploy",
    ok: dep.status === 0,
    message: dep.status === 0 ? "Deployed to Cloudflare Pages (Basic Auth)." : "wrangler deploy failed.",
    url: urlMatch?.[0],
    projectName,
    detail: out || undefined,
  };
}
