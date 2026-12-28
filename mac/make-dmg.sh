#!/bin/bash
set -euo pipefail

if [ "$(uname -s)" != "Darwin" ]; then
  echo "Build Porthold.dmg on a Mac."
  exit 1
fi

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/.." && pwd)"
payload="${1:-$root/dist/mac-payload}"
out="${2:-$root/site/downloads/Porthold.dmg}"

if [ ! -d "$payload/Porthold" ]; then
  echo "Pack the Mac files first: node scripts/pack.mjs"
  exit 1
fi

chmod +x "$payload/Porthold/Install Porthold.command" "$payload/Porthold/install.sh" "$payload/Porthold/mac/build.sh"
mkdir -p "$(dirname "$out")"
rm -f "$out"
hdiutil create -volname "Porthold" -srcfolder "$payload" -ov -format UDZO "$out"
echo "Porthold.dmg is ready."
