import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const downloads = path.join(root, "site", "downloads");

// The Mac download is the disk image from mac/make-dmg.sh.
// The Windows download is the installer from scripts/make-setup.mjs.
fs.mkdirSync(downloads, { recursive: true });
for (const old of ["Porthold-Mac.zip", "Porthold-Windows.zip"]) {
  fs.rmSync(path.join(downloads, old), { force: true });
}
if (!fs.existsSync(path.join(downloads, "Porthold.dmg"))) {
  console.warn("Porthold.dmg is missing. Build it on a Mac with: bash mac/make-dmg.sh");
}
if (!fs.existsSync(path.join(downloads, "Porthold-Setup.exe"))) {
  console.warn("Porthold-Setup.exe is missing. Build it on Windows with: node scripts/make-setup.mjs");
}
const manifest = {
  mac: { file: "Porthold.dmg", label: "Mac", kind: "dmg" },
  windows: { file: "Porthold-Setup.exe", label: "Windows", kind: "exe" },
};
fs.writeFileSync(path.join(downloads, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Windows  ${manifest.windows.file}`);
console.log(`Mac      ${manifest.mac.file}`);
