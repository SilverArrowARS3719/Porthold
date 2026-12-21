#!/bin/bash
set -euo pipefail

if [ "$(uname -s)" != "Darwin" ]; then
  echo "Run this on the Mac itself. Porthold does not install from another computer."
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "Porthold needs Node 18 or newer."
  exit 1
fi

dest="$HOME/Applications/Porthold"
mkdir -p "$HOME/Applications"

here="$(cd "$(dirname "$0")" && pwd)"
if [ -f "$here/server.js" ] && [ -f "$here/keepr.mjs" ]; then
  cd "$here"
else
  if ! command -v git >/dev/null 2>&1; then
    echo "Git is needed to download Porthold."
    exit 1
  fi
  if [ ! -f "$dest/server.js" ]; then
    git clone https://github.com/SilverArrowARS3719/Porthold.git "$dest"
  fi
  cd "$dest"
fi

node keepr.mjs setup "$@"
