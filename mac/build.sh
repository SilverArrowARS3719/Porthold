#!/bin/bash
set -euo pipefail

if [ "$(uname -s)" != "Darwin" ]; then
  echo "Build Porthold.app on the Mac itself."
  exit 1
fi

if ! command -v swiftc >/dev/null 2>&1; then
  echo "Porthold on a Mac needs the Swift compiler. Install Xcode Command Line Tools, then run setup again."
  exit 1
fi

if ! command -v python3 >/dev/null 2>&1 || ! command -v iconutil >/dev/null 2>&1; then
  echo "Porthold on a Mac needs python3 and iconutil to build the app icon."
  exit 1
fi

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/.." && pwd)"
source_folder="${1:-$root}"
bundle="${2:-$HOME/Applications/Porthold.app}"
sdk="$(xcrun --sdk macosx --show-sdk-path)"
arch="$(uname -m)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

mkdir -p "$bundle/Contents/MacOS" "$bundle/Contents/Resources"
cp "$here/Info.plist" "$bundle/Contents/Info.plist"

slices=()
for target in ${PORTHOLD_ARCHS:-$arch}; do
  swiftc -O -parse-as-library \
    -target "${target}-apple-macos13.0" \
    -sdk "$sdk" \
    -framework SwiftUI \
    -framework AppKit \
    "$here/Sources/PortholdApp.swift" \
    "$here/Sources/Store.swift" \
    "$here/Sources/Installer.swift" \
    "$here/Sources/SheetView.swift" \
    -o "$work/Porthold-$target"
  slices+=("$work/Porthold-$target")
done
lipo -create "${slices[@]}" -output "$bundle/Contents/MacOS/Porthold"

# The downloadable app carries its own runtime, so it opens on any Mac.
if [ -n "${PORTHOLD_NODE:-}" ]; then
  cp "$PORTHOLD_NODE" "$bundle/Contents/MacOS/node"
  chmod 755 "$bundle/Contents/MacOS/node"
  codesign --force -s - "$bundle/Contents/MacOS/node"
fi

for name in server.js keepr.mjs launch.mjs package.json lib public; do
  rm -rf "$bundle/Contents/Resources/$name"
  cp -R "$source_folder/$name" "$bundle/Contents/Resources/$name"
done
date +%s > "$bundle/Contents/Resources/build-id.txt"
if [ -f "$source_folder/node-path.txt" ]; then
  cp "$source_folder/node-path.txt" "$bundle/Contents/Resources/node-path.txt"
fi

iconset="$work/AppIcon.iconset"
mkdir -p "$iconset"
logo="$here/AppIcon.png"
if [ -f "$logo" ] && command -v sips >/dev/null 2>&1; then
  for name_size in \
    "icon_16x16.png:16" \
    "diana.k@example.org:32" \
    "icon_32x32.png:32" \
    "ivan.p@example.net:64" \
    "icon_128x128.png:128" \
    "julia.r@example.org:256" \
    "icon_256x256.png:256" \
    "wendy.h@example.net:512" \
    "icon_512x512.png:512" \
    "walt.e@example.net:1024"
  do
    name="${name_size%%:*}"
    size="${name_size##*:}"
    sips -z "$size" "$size" "$logo" --out "$iconset/$name" >/dev/null
  done
else
  python3 - "$iconset" <<'PY'
import struct, zlib, sys, os
out = sys.argv[1]

def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xffffffff)

def png(size):
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            if y < max(2, size // 10):
                row += bytes((196, 132, 29, 255))
            else:
                row += bytes((247, 246, 242, 255))
        rows.append(bytes(row))
    raw = b"".join(rows)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")

for name, size in (
    ("icon_16x16.png", 16),
    ("diana.k@example.org", 32),
    ("icon_32x32.png", 32),
    ("ivan.p@example.net", 64),
    ("icon_128x128.png", 128),
    ("julia.r@example.org", 256),
    ("icon_256x256.png", 256),
    ("wendy.h@example.net", 512),
    ("icon_512x512.png", 512),
    ("walt.e@example.net", 1024),
):
    open(os.path.join(out, name), "wb").write(png(size))
PY
fi
iconutil -c icns "$iconset" -o "$bundle/Contents/Resources/AppIcon.icns"

codesign --force -s - "$bundle" >/dev/null
codesign --verify --strict "$bundle"
echo "Porthold.app is in Applications."
