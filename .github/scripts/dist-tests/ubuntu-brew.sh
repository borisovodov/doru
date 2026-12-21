#!/usr/bin/env bash
# Installs the locally built AppImage through the Homebrew cask taken live
# from borisovodov/homebrew-taps (`main`) and verifies the install location,
# the desktop entry (name, icon, MimeType), the installed icon, the
# .doru/.ged/.gdz file associations, the doru:// URL scheme (registration
# after first launch plus a warm and a cold-start link open through the
# desktop entry), a real launch under xvfb, and the first-run files.
#
# The architecture under test is the runner's own: on an arm64 runner the
# arm64 AppImage is served and the cask's arm64_linux hash is rewritten (the
# cask picks the arch itself via on_arch_conditional).
#
# Discrepancies with a real user install, decided case by case:
# - the app is launched headless under xvfb/dbus with software GL (no display
#   server on CI). The Chromium sandbox is left enabled, and the stock Ubuntu
#   AppArmor userns restriction is restored first (GitHub's runner image
#   disables it), so the AppImage starts under the same conditions as on a
#   real Ubuntu desktop;
# - the cask url is rewritten to a local HTTP server (the artifact is not
#   published anywhere yet).
set -euo pipefail

WORKSPACE=${GITHUB_WORKSPACE:-$(pwd)}
TAP="$WORKSPACE/external/homebrew-taps"
if [ "$(uname -m)" = aarch64 ]; then
  APPIMAGE_ARCH=arm64
  HASH_KEY=arm64_linux
else
  APPIMAGE_ARCH=x86_64
  HASH_KEY=x86_64_linux
fi
SERVED_APPIMAGE="doru-linux-${APPIMAGE_ARCH}.AppImage"
APPIMAGE=$(ls "$WORKSPACE"/apps/desktop/release/"$SERVED_APPIMAGE" 2>/dev/null | head -1)
PORT=8474

fail() { echo "::error::$1"; exit 1; }

echo "::group::Install system dependencies"
sudo apt-get update -qq
sudo apt-get install -y -qq \
  libgtk-3-0 libnotify4 libnss3 libxss1 libasound2t64 libgbm1 \
  xvfb dbus-x11 libfuse2t64 desktop-file-utils xdg-utils \
  || sudo apt-get install -y -qq \
  libgtk-3-0 libnotify4 libnss3 libxss1 libasound2 libgbm1 \
  xvfb dbus-x11 libfuse2 desktop-file-utils xdg-utils
echo "::endgroup::"

echo "::group::Restore the stock AppArmor userns restriction"
# GitHub's Ubuntu 24.04 image sets kernel.apparmor_restrict_unprivileged_userns=0
# for CI compatibility (actions/runner-images#10443), while stock Ubuntu 24.04
# ships with 1. Without this, the AppImage test would pass only because the
# runner disabled the very restriction that breaks Electron AppImages.
if [ -f /proc/sys/kernel/apparmor_restrict_unprivileged_userns ]; then
  sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=1 >/dev/null
  value=$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns)
  echo "kernel.apparmor_restrict_unprivileged_userns=$value"
  [ "$value" = "1" ] || fail "could not restore the stock AppArmor userns restriction"
fi
echo "::endgroup::"

echo "::group::Install Homebrew on Linux"
if ! command -v brew >/dev/null; then
  NONINTERACTIVE=1 /bin/bash -c \
    "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
fi
eval "$(/home/linuxbrew/.linuxbrew/bin/brew shellenv)"
brew --version
echo "::endgroup::"

echo "::group::Serve the artifact"
cd "$(dirname "$APPIMAGE")"
python3 -m http.server "$PORT" >/tmp/doru-http.log 2>&1 &
HTTP_PID=$!
trap 'kill "$HTTP_PID" 2>/dev/null || true' EXIT
for _ in $(seq 1 30); do
  curl -fsSI "http://127.0.0.1:$PORT/$SERVED_APPIMAGE" >/dev/null && break
  sleep 1
done
curl -fsSI "http://127.0.0.1:$PORT/$SERVED_APPIMAGE" >/dev/null \
  || fail "local artifact server did not come up"
echo "::endgroup::"

echo "::group::Install through the cask"
export HOMEBREW_NO_AUTO_UPDATE=1
brew tap borisovodov/taps "$TAP"
brew trust borisovodov/taps
# `brew tap` clones the tap, which carries only committed state — rewrite the
# *cloned* cask so brew installs the test artifact, not the published release.
CASK="$(brew --repo borisovodov/taps)/Casks/doru.rb"
HASH=$(sha256sum "$APPIMAGE" | awk '{print $1}')
ARTIFACT_URL="http://127.0.0.1:$PORT/$SERVED_APPIMAGE"
python3 - "$CASK" "$HASH" "$ARTIFACT_URL" "$HASH_KEY" <<'PY'
import re, sys
path, new_hash, new_url, hash_key = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
text = open(path).read()
text = re.sub(r'^  version .*$', '  version "0.0.0-test"', text, flags=re.M)
text = re.sub(r'^  url .*$', f'  url "{new_url}"', text, flags=re.M)
text, n = re.subn(rf'({hash_key}:\s*")[0-9a-f]{{64}}', r'\g<1>' + new_hash, text)
assert n == 1, f"the {hash_key} hash line was not found (rewrote {n})"
open(path, 'w').write(text)
PY
grep -E '^(  url|  version)' "$CASK"
grep -q "${HASH_KEY}:.*$HASH" "$CASK" \
  || { grep -n 'sha256' "$CASK"; fail "the cask hash rewrite did not stick"; }
brew install --cask borisovodov/taps/doru
echo "::endgroup::"

echo "::group::Install location"
INSTALLED="$HOME/Applications/Doru.AppImage"
test -x "$INSTALLED" || fail "$INSTALLED is missing or not executable"
echo "::endgroup::"

echo "::group::Local inference engine shipped inside the AppImage"
# The Dóru AI sidecar must be inside the AppImage: a release built without
# scripts/fetch-llama.ts is otherwise undetectable until the first chat.
EXTRACT_DIR=$(mktemp -d)
(cd "$EXTRACT_DIR" && "$INSTALLED" --appimage-extract resources/llama/llama-server >/dev/null 2>&1)
test -x "$EXTRACT_DIR/squashfs-root/resources/llama/llama-server" \
  || fail "the AppImage does not ship resources/llama/llama-server (fetch-llama.ts did not run before packaging)"
rm -rf "$EXTRACT_DIR"
echo "::endgroup::"

echo "::group::Desktop entry"
DESKTOP="$HOME/.local/share/applications/org.doru.doru.desktop"
test -f "$DESKTOP" || fail "desktop entry not written"
grep -q '^Name=Dóru$' "$DESKTOP" || fail "desktop Name is not Dóru"
grep -q '^Icon=org.doru.doru$' "$DESKTOP" || fail "desktop Icon is not org.doru.doru"
grep -q "^Exec=.*Doru.AppImage %U$" "$DESKTOP" || fail "desktop Exec is wrong"
grep -q '^MimeType=.*application/x-doru;' "$DESKTOP" || fail "MimeType lacks application/x-doru"
grep -q '^MimeType=.*application/x-gedzip;' "$DESKTOP" || fail "MimeType lacks application/x-gedzip"
grep -q '^MimeType=.*text/vnd.familysearch.gedcom;' "$DESKTOP" || fail "MimeType lacks text/vnd.familysearch.gedcom"
grep -q '^StartupWMClass=org.doru.doru$' "$DESKTOP" || true # informational
echo "::endgroup::"

echo "::group::Icon"
ICON="$HOME/.local/share/icons/hicolor/512x512/apps/org.doru.doru.png"
test -f "$ICON" || fail "icon not installed at $ICON"
file "$ICON" | grep -q 'PNG image data' || fail "installed icon is not a PNG"
# The cask fetches the icon from the tap repository: the installed file must
# be byte-identical to the source there.
cmp "$ICON" "$TAP/icons/org.doru.doru.png" || fail "installed icon differs from the tap's source icon"
echo "::endgroup::"

echo "::group::File associations (.doru/.ged/.gdz)"
test -f "$HOME/.local/share/mime/packages/org.doru.doru.xml" || fail "MIME package not installed"
python3 - "$WORKSPACE" <<'PY'
import os, sqlite3, sys, zipfile
d = sys.argv[1] + '/build/test-files'
os.makedirs(d, exist_ok=True)
con = sqlite3.connect(d + '/real.doru')
con.execute('CREATE TABLE t(x)')
con.execute('INSERT INTO t VALUES (1)')
con.commit(); con.close()
with open(d + '/real.ged', 'w') as f:
    f.write('0 HEAD\n1 GEDC\n2 VERS 7.0\n0 TRLR\n')
with zipfile.ZipFile(d + '/real.gdz', 'w') as z:
    z.writestr('gedcom.ged', '0 HEAD\n0 TRLR\n')
PY
# gio may serve stale caches right after the database update: poll, then assert.
check_type() { # file expected-type — returns 1 (no exit) on mismatch
  local ct
  ct=$(gio info "$1" | awk -F': ' '/standard::content-type/{print $2}')
  echo "$1 -> $ct"
  [ "$ct" = "$2" ]
}
for pair in \
  "$WORKSPACE/build/test-files/real.doru application/x-doru" \
  "$WORKSPACE/build/test-files/real.ged text/vnd.familysearch.gedcom" \
  "$WORKSPACE/build/test-files/real.gdz application/x-gedzip"; do
  set -- $pair
  ok=0
  for _ in $(seq 1 15); do
    check_type "$1" "$2" && { ok=1; break; }
    sleep 2
  done
  [ "$ok" = 1 ] || fail "$1 did not resolve to $2"
done
for mime in application/x-doru application/x-gedzip text/vnd.familysearch.gedcom; do
  default=""
  for _ in $(seq 1 15); do
    default=$(xdg-mime query default "$mime" || true)
    [ -n "$default" ] && break
    sleep 2
  done
  echo "$mime -> $default"
  [ "$default" = "org.doru.doru.desktop" ] || fail "no default handler for $mime (got: '$default')"
done
echo "::endgroup::"

echo "::group::Launch, first-run files, and doru:// deep links"
export DEEP_LINK_FILE="$HOME/doru-deeplink-test/family.doru"
export DEEP_LINK_URL="doru://open?path=$DEEP_LINK_FILE"
rm -rf "$HOME/doru-deeplink-test"
# The first instance is launched through the desktop entry (`gio launch`),
# the way a real user opens the app: GIO sets GIO_LAUNCHED_DESKTOP_FILE,
# Chromium turns it into CHROME_DESKTOP, and Electron's
# setAsDefaultProtocolClient uses it to register the doru:// scheme. A direct
# binary launch has no desktop entry context, so registration is silently
# skipped there. The Chromium sandbox is deliberately not disabled: hiding a
# sandbox failure here would hide a real launch failure on Ubuntu 24.04+.
xvfb-run --auto-servernum dbus-run-session -- bash -c '
  set -e
  export LIBGL_ALWAYS_SOFTWARE=1
  DORU_LOG_LEVEL=debug gio launch "$HOME/.local/share/applications/org.doru.doru.desktop" \
    >/tmp/doru-app.log 2>&1
  APP_PID=""
  for _ in $(seq 1 15); do
    # The AppImage wrapper execs the payload, whose cmdline is the mounted
    # path; anchoring avoids matching this test script itself.
    APP_PID=$(pgrep -f "^/tmp/.mount_Doru" | head -1 || true)
    [ -n "$APP_PID" ] && break
    sleep 2
  done
  if [ -z "$APP_PID" ]; then
    echo "app did not start through the desktop entry"
    cat /tmp/doru-app.log
    exit 1
  fi
  sleep 8
  kill -0 "$APP_PID" 2>/dev/null || { echo "app died within 8s of startup"; cat /tmp/doru-app.log; exit 1; }
  # The launch registered the doru:// scheme: Electron set it as the default
  # handler for x-scheme-handler/doru in mimeapps.list.
  default=""
  for _ in $(seq 1 15); do
    default=$(xdg-mime query default x-scheme-handler/doru || true)
    [ -n "$default" ] && break
    sleep 2
  done
  [ -n "$default" ] || { echo "no default handler for x-scheme-handler/doru"; cat /tmp/doru-app.log; exit 1; }
  echo "x-scheme-handler/doru -> $default"
  handler="$HOME/.local/share/applications/$default"
  test -f "$handler" || { echo "the registered handler desktop entry is missing: $handler"; exit 1; }
  grep -q "^Exec=.*Doru.AppImage %U" "$handler" \
    || { echo "$handler Exec does not point at the AppImage with %U"; exit 1; }
  # Warm open: xdg-open resolves the scheme and starts a second instance,
  # which forwards the link to the running one via the single-instance lock.
  # The timeout guards against xdg-open waiting on a desktop portal the
  # headless runner does not have.
  timeout 30 xdg-open "$DEEP_LINK_URL" >/dev/null 2>&1 || true
  # The link points at a path that does not exist yet: openProject creates
  # the .doru file itself — the file appearing proves the link went through
  # registration → delivery → parsing → opening.
  for _ in $(seq 1 30); do
    [ -f "$DEEP_LINK_FILE" ] && break
    sleep 1
  done
  [ -f "$DEEP_LINK_FILE" ] || { echo "the link did not open the project"; cat /tmp/doru-app.log; exit 1; }
  # The durable proof of the open is the session entry (session.json); it
  # lands a beat after the project file (window creation and recents come
  # first), so poll like the other markers.
  for _ in $(seq 1 30); do
    grep -q "$DEEP_LINK_FILE" "$HOME/.config/Doru/session.json" 2>/dev/null && break
    sleep 1
  done
  grep -q "$DEEP_LINK_FILE" "$HOME/.config/Doru/session.json" \
    || { echo "session.json does not contain the linked project path"; cat /tmp/doru-app.log; exit 1; }
  echo "deep link opened: $DEEP_LINK_FILE"
  kill "$APP_PID"
'
FIRST_RUN="$HOME/.config/Doru"
# settings.json is written by readSettings on boot — the deterministic
# first-run marker. (The log file is not: it only exists once something has
# been logged or the settings page created it.)
for _ in $(seq 1 30); do
  [ -f "$FIRST_RUN/settings.json" ] && break
  sleep 1
done
test -f "$FIRST_RUN/settings.json" || fail "first-run settings not created at $FIRST_RUN/settings.json"
echo "first-run files: $(ls "$FIRST_RUN" | tr '\n' ' ')"
echo "::endgroup::"

echo "::group::doru:// deep link (cold start through the desktop entry)"
rm -rf "$HOME/doru-deeplink-test"
xvfb-run --auto-servernum dbus-run-session -- bash -c '
  set -e
  export LIBGL_ALWAYS_SOFTWARE=1
  timeout 30 xdg-open "$DEEP_LINK_URL" >/dev/null 2>&1 || true
  for _ in $(seq 1 60); do
    [ -f "$DEEP_LINK_FILE" ] && break
    sleep 1
  done
  [ -f "$DEEP_LINK_FILE" ] || { echo "the cold-start link did not open the project"; exit 1; }
  echo "cold-start link opened: $DEEP_LINK_FILE"
'
pkill -f '^/tmp/.mount_Doru' 2>/dev/null || true
echo "::endgroup::"

echo "::group::MCP external agent (stdio, Node mode, staged entry)"
test -f "$FIRST_RUN/mcp/mcp.js" || fail "the AppImage did not stage the MCP entry at $FIRST_RUN/mcp/mcp.js"
MCP_DIR=$(mktemp -d "$HOME/doru-mcp-test.XXXXXX")
MCP_PROJECT="$MCP_DIR/Family Tree.doru"
node "$WORKSPACE/.github/scripts/dist-tests/mcp-agent-test.mjs" "$MCP_PROJECT" --env ELECTRON_RUN_AS_NODE=1 -- \
  "$INSTALLED" "$FIRST_RUN/mcp/mcp.js" "$MCP_PROJECT"
rm -rf "$MCP_DIR"
echo "::endgroup::"

echo "::group::AI chat providers (ACP and OpenAI-compatible)"
xvfb-run --auto-servernum dbus-run-session -- env LIBGL_ALWAYS_SOFTWARE=1 \
  node "$WORKSPACE/.github/scripts/dist-tests/chat-integration-test.mjs" acp \
  --exe "$INSTALLED" --app-arg --disable-gpu
xvfb-run --auto-servernum dbus-run-session -- env LIBGL_ALWAYS_SOFTWARE=1 \
  node "$WORKSPACE/.github/scripts/dist-tests/chat-integration-test.mjs" openai \
  --exe "$INSTALLED" --app-arg --disable-gpu
echo "::endgroup::"

echo "Ubuntu · Homebrew cask install verified."
