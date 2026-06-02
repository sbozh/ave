# Tabularium — the knowledge vault

Tabularium is an Obsidian vault wired into AVE as a **git submodule** and rendered
through a **ready-made** web viewer (Quartz). AVE writes no viewer of its own.

```
vaults/tabularium  ──submodule──▶  git@github.com:sbozh/tabularium-business.git
```

## Flow

After cloning the **ave** repo, run the one-time setup:

```bash
./scripts/setup.sh
```

It checks out the vault submodule on `main`, runs `bun install`, and clones the
local Quartz preview scaffold. Then the working loop is:

```
edit vaults/tabularium/*.md
  → ave tabularium view            # preview locally on :8080 (optional)
  → ave tabularium commit -m "…"   # validated against the vault commit rules
  → ave tabularium push            # push to the vault's main branch
      → GitHub Action redeploys to Cloudflare Pages (Basic Auth)
```

A coding agent does exactly the same via the `ave_tabularium_*` MCP tools.

> **Why `main` matters.** `git submodule update --init` checks the vault out at a
> *detached HEAD*. `ave tabularium install` switches it to `main` so commit/push
> target the branch the CI watches. `.gitmodules` pins `branch = main`.

## Packages & files

| Path | Role |
|------|------|
| `packages/tabularium/src/index.ts` | Core: vault-path resolver, git ops, Quartz spawner |
| `packages/tabularium/src/cli.ts`   | `tabulariumCommand` — mounted by the `ave` CLI |
| `packages/tabularium/src/mcp.ts`   | `registerTabulariumTools` — mounted by the AVE MCP server |
| `packages/tabularium/src/commit-rules.ts` | Vault commit conventions + validator |
| `vaults/tabularium/` | The submodule (its own repo; never committed to from the monorepo) |
| `.ave/quartz/` | One-time Quartz scaffold (gitignored), content dir pointed at the vault |

## CLI surface (`ave tabularium …`)

| Command | Effect |
|---------|--------|
| `install` | `git submodule update --init --recursive vaults/tabularium` |
| `status` | Branch, dirty flag, changed files |
| `pull` | `git pull --ff-only` inside the vault |
| `commit` | Prints the commit **rules + status** — no commit (guidance) |
| `commit -m "note: …"` | Validates against the rules, `git add -A` + commit |
| `push` | `git push` inside the vault |
| `view [--port N]` | Launch Quartz against the vault |
| `view --setup` | One-time: clone + `npm install` the Quartz scaffold |
| `view --build` | Build only, no serve |
| `deploy [-n name]` | Build + deploy to Cloudflare Pages, Basic-Auth gated |
| `deploy --build` | Build + write the auth gate, skip the upload |

## MCP surface (for code agents)

The same operations are exposed as MCP tools by the AVE server so agents can drive
the vault in-session: `ave_tabularium_status`, `_install`, `_pull`, `_commit`,
`_push`, `_view`.

**Commit is guidance-first.** `ave_tabularium_commit` *without* a message returns the
commit rules + current status; the agent reads them, composes a conforming message,
then calls again *with* `message`. This keeps vault history readable rather than a
stream of blind `wip` commits. See `commit-rules.ts` for the allowed types
(`note`, `edit`, `link`, `move`, `prune`, `meta`).

## The view: Quartz (ready-made, no AVE viewer code)

[Quartz](https://quartz.jzhao.xyz) renders an Obsidian vault as a static site with:

- **Graph view** — local + global, like Obsidian's.
- **`contentIndex.json`** — the link graph (nodes, links, backlinks) as machine-readable
  JSON. Same shape AVE's `glossarium/loader.ts` builds for `.pmdx`, so the vault graph
  can later be ingested into AVE directly.
- **Backlinks + full-text search** out of the box.

We keep a Quartz scaffold under `.ave/quartz` and run
`npx quartz build --serve --directory vaults/tabularium`, so the vault's `.md` is
rendered without converting files or maintaining a fork.

Web-based on purpose — AVE may run under WSL where the Obsidian **desktop** app isn't available.

## Deploy

There are two deploy paths to the **same** Cloudflare Pages project (`tabularium`),
both gated by **HTTP Basic Auth**, per [Quartz hosting](https://quartz.jzhao.xyz/hosting):

### 1. CI on push (primary)

`vaults/tabularium/.github/workflows/deploy.yml` runs on every push to the vault's
`main`: it clones Quartz v4, writes the Basic Auth `functions/_middleware.js`,
`quartz build --directory ../vault`, then `wrangler pages deploy public --branch main`.
This is the **push → redeploy** loop — no local machine involved.

Repo secrets required on `tabularium-business` (set once via `gh secret set`):
`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.

> The Basic Auth middleware exists in two places by necessity: `src/deploy-template.ts`
> (local deploy) and the workflow's heredoc (CI, since the vault repo can't import
> from the ave repo). Keep them in sync.

### 2. Local direct-upload (`ave tabularium deploy`)

The same build + deploy from your machine via the local Quartz scaffold — handy for
a one-off push without going through git.

What it does, in order:
1. Writes `.ave/quartz/functions/_middleware.js` — a Pages Function that runs on
   every request and returns `401 WWW-Authenticate: Basic` unless the
   `Authorization: Basic` header matches `BASIC_AUTH_USER:BASIC_AUTH_PASS`
   (constant-time compare; source in `src/deploy-template.ts`).
2. `npx quartz build --directory vaults/tabularium` → static site in `.ave/quartz/public`.
3. `npx wrangler pages deploy public --project-name <name>` → returns the `*.pages.dev` URL.

`--build` (CLI) / `build_only` (MCP) stops after step 2 — useful to verify the build
and the auth gate without uploading.

### One-time prerequisites (outside the command)
```bash
ave tabularium view --setup                     # clone the Quartz scaffold
npx wrangler login                              # or export CLOUDFLARE_API_TOKEN
npx wrangler pages project create tabularium    # create the Pages project once
# set credentials as project env vars (NOT baked into the bundle):
npx wrangler pages secret put BASIC_AUTH_USER --project-name tabularium
npx wrangler pages secret put BASIC_AUTH_PASS --project-name tabularium
```

> Credentials live only as Pages environment variables — the generated middleware
> reads `env.BASIC_AUTH_USER` / `env.BASIC_AUTH_PASS`, nothing is committed.
> Alternative for later: swap Basic Auth for **Cloudflare Access** (zero-trust) by
> dropping the middleware and configuring an Access policy on the project.
