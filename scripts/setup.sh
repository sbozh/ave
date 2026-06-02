#!/usr/bin/env bash
#
# AVE / Tabularium — one-time setup.
#
# Run this once after cloning the ave repo. It checks out the Tabularium vault
# submodule, installs workspace deps, and sets up the local Quartz preview.
#
# After this, the loop is:
#   edit vaults/tabularium/*.md  →  ave tabularium commit -m "note: …"  →  ave tabularium push
# A push to the vault's main branch triggers its GitHub Action, which rebuilds
# with Quartz and redeploys to Cloudflare Pages (behind Basic Auth).
#
set -euo pipefail
cd "$(dirname "$0")/.."

ave() { bun run packages/ave/src/index.ts "$@"; }

echo "▶ Checking out the Tabularium vault submodule (on main)…"
ave tabularium install

echo "▶ Installing workspace dependencies…"
bun install

echo "▶ Setting up the local Quartz preview scaffold (one-time clone)…"
ave tabularium view --setup

cat <<'DONE'

✓ Setup complete.

  Edit notes:       vaults/tabularium/*.md
  Preview locally:  bun run packages/ave/src/index.ts tabularium view   # http://localhost:8080
  Publish:          bun run packages/ave/src/index.ts tabularium commit -m "note: …"
                    bun run packages/ave/src/index.ts tabularium push
                    → the vault's GitHub Action redeploys to Cloudflare Pages.

DONE
