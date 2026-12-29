#!/usr/bin/env bash
# One-command dual-channel hot-update publisher (Channel A: GitHub hot-updates branch + jsDelivr purge;
# Channel B: Cloudflare R2 mirror when MDPRO3_R2_* env vars are set).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
cd "$REPO_ROOT"

NODE_BIN="${NODE_BIN:-$REPO_ROOT/.tools/node-v24.21.0/bin/node}"
if [[ ! -x "$NODE_BIN" ]]; then
  NODE_BIN="node"
fi

echo "[publish-hot-updates] Building hot-update pack..."
"$NODE_BIN" ygo/tools/browser-duel/build_hot_updates.cjs

DIST_DIR="${HOT_UPDATES_OUT:-$REPO_ROOT/ygo/work/hot-updates/dist}"
VERSION="$("$NODE_BIN" -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).version)" "$DIST_DIR/manifest.json")"
REMOTE_URL="${HOT_UPDATES_REMOTE_URL:-$(git remote get-url origin)}"
REPO_SLUG="${GITHUB_REPOSITORY:-kuroneko0514/st}"

echo "[publish-hot-updates] Publishing Channel A -> branch hot-updates ($VERSION)..."
TMP_REPO="$(mktemp -d)"
trap 'rm -rf "$TMP_REPO"' EXIT
cp -a "$DIST_DIR/." "$TMP_REPO/"
git -C "$TMP_REPO" init -q -b hot-updates
git -C "$TMP_REPO" config user.name "${GIT_AUTHOR_NAME:-kuroneko0514}"
git -C "$TMP_REPO" config user.email "${GIT_AUTHOR_EMAIL:-kuroneko0514@users.noreply.github.com}"
git -C "$TMP_REPO" add -A
git -C "$TMP_REPO" commit -q -m "chore(hot-updates): publish ${VERSION}"
git -C "$TMP_REPO" remote add origin "$REMOTE_URL"
git -C "$TMP_REPO" push --force origin hot-updates:refs/heads/hot-updates

echo "[publish-hot-updates] Purging jsDelivr manifest cache..."
curl -fsSL "https://purge.jsdelivr.net/gh/${REPO_SLUG}@hot-updates/manifest.json" || true
echo ""

echo "[publish-hot-updates] Publishing Channel B (Cloudflare R2 when configured)..."
python3 ygo/tools/browser-duel/publish_hot_updates_r2.py --dist "$DIST_DIR"

echo "[publish-hot-updates] Done! Version ${VERSION} is live."
