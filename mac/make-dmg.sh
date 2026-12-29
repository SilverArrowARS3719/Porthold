#!/bin/bash
set -euo pipefail

if [ "$(uname -s)" != "Darwin" ]; then
  echo "Build Porthold.dmg on a Mac."
  exit 1
fi

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/.." && pwd)"
out="${1:-$root/site/downloads/Porthold.dmg}"
node_version="v22.24.0"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

curl -fsSL "https://nodejs.org/dist/$node_version/SHASUMS256.txt" -o "$work/SHASUMS256.txt"
for arch in arm64 x64; do
  pkg="node-$node_version-darwin-$arch"
  curl -fsSL "https://nodejs.org/dist/$node_version/$pkg.tar.xz" -o "$work/$pkg.tar.xz"
  (cd "$work" && grep " $pkg.tar.xz\$" SHASUMS256.txt | shasum -a 256 -c -)
  tar -xJf "$work/$pkg.tar.xz" -C "$work" "$pkg/bin/node"
done
lipo -create "$work/node-$node_version-darwin-arm64/bin/node" "$work/node-$node_version-darwin-x64/bin/node" -output "$work/node"

app="$work/Porthold.app"
PORTHOLD_ARCHS="arm64 x86_64" PORTHOLD_NODE="$work/node" bash "$here/build.sh" "$root" "$app"

python3 -m venv "$work/venv"
"$work/venv/bin/pip" install --quiet dmgbuild==1.6.7

mkdir -p "$(dirname "$out")"
rm -f "$out"
for attempt in 1 2 3; do
  if "$work/venv/bin/dmgbuild" -s "$here/dmg-settings.py" \
      -D "app=$app" -D "background=$here/dmg-background.png" \
      "Porthold" "$out"; then
    break
  fi
  [ "$attempt" = 3 ] && exit 1
  sleep 5
done
hdiutil verify "$out"
echo "Porthold.dmg is ready."
