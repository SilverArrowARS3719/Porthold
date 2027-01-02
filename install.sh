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

if ! command -v swiftc >/dev/null 2>&1; then
  echo "Porthold on a Mac needs the Swift compiler. Install Xcode Command Line Tools, then run this again."
  exit 1
fi

if ! command -v python3 >/dev/null 2>&1 || ! command -v iconutil >/dev/null 2>&1; then
  echo "Porthold on a Mac needs python3 and iconutil to build the app icon."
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
  if [ -d "$dest/.git" ]; then
    git -C "$dest" pull --ff-only
  elif [ ! -f "$dest/server.js" ]; then
    git clone https://github.com/SilverArrowARS3719/Porthold.git "$dest"
  fi
  cd "$dest"
fi

node keepr.mjs setup "$@"
