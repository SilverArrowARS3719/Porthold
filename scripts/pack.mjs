import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { APP_ENTRIES } from "../lib/install.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const downloads = path.join(root, "site", "downloads");

const WINDOWS_INSTALL = `@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1"
if errorlevel 1 pause
`;

const MAC_INSTALL = `#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
bash ./install.sh
`;

function copyEntries(dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const name of APP_ENTRIES) {
    const from = path.join(root, name);
    if (!fs.existsSync(from)) throw new Error(`Porthold is missing ${name}.`);
    fs.cpSync(from, path.join(dest, name), { recursive: true });
  }
}

function zipFolder(source, zipPath) {
  fs.rmSync(zipPath, { force: true });
  if (process.platform === "win32") {
    const result = spawnSync(
      "powershell",
      [
        "-NoProfile",
        "-Command",
        `Compress-Archive -Path ${JSON.stringify(source)} -DestinationPath ${JSON.stringify(zipPath)} -Force`,
      ],
      { stdio: "inherit" },
    );
    if (result.status !== 0) throw new Error(`Could not write ${path.basename(zipPath)}.`);
    return;
  }
  const result = spawnSync("zip", ["-r", "-X", zipPath, path.basename(source)], {
    cwd: path.dirname(source),
    stdio: "inherit",
  });
  if (result.status !== 0) throw new Error(`Could not write ${path.basename(zipPath)}.`);
}

function writeManifest() {
  const macDmg = path.join(downloads, "Porthold.dmg");
  const mac = fs.existsSync(macDmg)
    ? { file: "Porthold.dmg", label: "Mac", kind: "dmg" }
    : { file: "Porthold-Mac.zip", label: "Mac", kind: "zip" };
  const manifest = {
    mac,
    windows: { file: "Porthold-Windows.zip", label: "Windows", kind: "zip" },
  };
  fs.writeFileSync(path.join(downloads, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

fs.mkdirSync(downloads, { recursive: true });
const work = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-pack-"));
try {
  const windowsDir = path.join(work, "Porthold");
  copyEntries(windowsDir);
  fs.writeFileSync(path.join(windowsDir, "Install Porthold.cmd"), WINDOWS_INSTALL);
  zipFolder(windowsDir, path.join(downloads, "Porthold-Windows.zip"));

  fs.rmSync(windowsDir, { recursive: true, force: true });
  const macDir = path.join(work, "Porthold");
  copyEntries(macDir);
  fs.writeFileSync(path.join(macDir, "Install Porthold.command"), MAC_INSTALL, { mode: 0o755 });
  zipFolder(macDir, path.join(downloads, "Porthold-Mac.zip"));

  const payload = path.join(root, "dist", "mac-payload");
  fs.rmSync(payload, { recursive: true, force: true });
  copyEntries(path.join(payload, "Porthold"));
  fs.writeFileSync(path.join(payload, "Porthold", "Install Porthold.command"), MAC_INSTALL, { mode: 0o755 });
  fs.writeFileSync(
    path.join(payload, "Read me.txt"),
    "Open Install Porthold.command. Porthold stays in Applications/Porthold inside the home directory.\n",
  );

  const manifest = writeManifest();
  console.log(`Windows  ${manifest.windows.file}`);
  console.log(`Mac      ${manifest.mac.file}`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
