#!/bin/bash
# Installs Porthold from the disk image the way a person does, then checks it works.
set -euo pipefail

dmg="${1:?Give the path to Porthold.dmg}"
mount_dir="$(mktemp -d)"
app="/Applications/Porthold.app"
folder="$HOME/Applications/Porthold"
base="http://127.0.0.1:24767"

fail() { echo "FAIL: $1"; exit 1; }
pass() { echo "PASS: $1"; }

hdiutil attach "$dmg" -nobrowse -mountpoint "$mount_dir" >/dev/null
trap 'hdiutil detach "$mount_dir" -force >/dev/null 2>&1 || true; pkill -x Porthold || true' EXIT

[ -d "$mount_dir/Porthold.app" ] || fail "Porthold.app is missing from the disk image"
pass "disk image holds Porthold.app"
[ "$(readlink "$mount_dir/Applications")" = "/Applications" ] || fail "Applications shortcut is missing"
pass "disk image has the Applications shortcut"
[ -f "$mount_dir/.DS_Store" ] || fail "window layout is missing"
visible="$(ls "$mount_dir" | LC_ALL=C sort | tr '\n' ' ')"
[ "$visible" = "Applications Porthold.app " ] || fail "unexpected files in the disk image: $visible"
pass "only the app and Applications are shown"

rm -rf "$app" "$folder"
ditto "$mount_dir/Porthold.app" "$app"
hdiutil detach "$mount_dir" >/dev/null
codesign --verify --deep --strict "$app" || fail "app signature is broken"
archs="$(lipo -archs "$app/Contents/MacOS/Porthold")"
case "$archs" in *arm64*) ;; *) fail "no Apple silicon build";; esac
case "$archs" in *x86_64*) ;; *) fail "no Intel build";; esac
pass "app copied to Applications and supports Apple silicon and Intel"

open "$app"
for _ in $(seq 1 60); do
  curl -fs "$base/api/state" >/dev/null && break
  sleep 1
done
curl -fs "$base/api/state" | grep -q '"nextFree"' || fail "Porthold did not start"
pgrep -x Porthold >/dev/null || fail "the app window closed"
pass "opening the app starts Porthold"

for rule in .claude/CLAUDE.md .cursor/rules/localhost-keepr.mdc .codex/AGENTS.md .gemini/AGENTS.md .agents/AGENTS.md; do
  grep -q "keepr.mjs claim" "$HOME/$rule" || fail "rule missing in ~/$rule"
  pass "rule written to ~/$rule"
done

[ -x "$folder/node" ] || fail "runtime missing from ~/Applications/Porthold"
for ai in Claude "Grok Build" ChatGPT; do
  reply="$(cd "$folder" && ./node keepr.mjs claim --ai "$ai" --project "Test $ai" --path "$HOME")" || fail "$ai could not claim: $reply"
  echo "$reply" | grep -q '"port"' || fail "$ai got no port"
  pass "$ai claimed a port"
done

[ -f "$HOME/Library/LaunchAgents/porthold.plist" ] || fail "startup item missing"
pass "Porthold will start again after a restart"

sleep 3
screencapture -x "${2:-/tmp/porthold-mac.png}" || true

pkill -x Porthold
sleep 2
curl -fs "$base/api/state" >/dev/null || fail "the port list stopped when the window closed"
open "$app"
sleep 4
pgrep -x Porthold >/dev/null || fail "the app did not reopen"
pass "closing and reopening the app works"
echo "All Mac install checks passed."
