import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const downloads = path.join(root, "site", "downloads");

function zipNames(file) {
  if (process.platform === "win32") {
    const script = `Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::OpenRead(${JSON.stringify(file)}).Entries.FullName`;
    return execFileSync("powershell", ["-NoProfile", "-Command", script], { encoding: "utf8" })
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return execFileSync("unzip", ["-Z1", file], { encoding: "utf8" })
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

test("the Windows zip includes the installer and the app", () => {
  const names = zipNames(path.join(downloads, "Porthold-Windows.zip")).map((name) => name.replaceAll("\\", "/"));
  assert.equal(names.some((name) => name.endsWith("Install Porthold.cmd")), true);
  assert.equal(names.some((name) => name.endsWith("install.ps1")), true);
  assert.equal(names.some((name) => name.endsWith("server.js")), true);
  assert.equal(names.some((name) => name.endsWith("public/logo.png")), true);
  assert.equal(names.some((name) => name.endsWith("lib/update.js")), true);
  assert.equal(names.some((name) => name.endsWith("lib/connect.js")), true);
  assert.equal(names.some((name) => name.endsWith("lib/rules.js")), true);
});

test("the Mac zip includes the installer and the app", () => {
  const names = zipNames(path.join(downloads, "Porthold-Mac.zip")).map((name) => name.replaceAll("\\", "/"));
  assert.equal(names.some((name) => name.endsWith("Install Porthold.command")), true);
  assert.equal(names.some((name) => name.endsWith("install.sh")), true);
  assert.equal(names.some((name) => name.endsWith("server.js")), true);
  assert.equal(names.some((name) => name.endsWith("mac/build.sh")), true);
  assert.equal(names.some((name) => name.endsWith("public/logo.png")), true);
});

test("the download manifest names both computer files", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(downloads, "manifest.json"), "utf8"));
  assert.equal(manifest.windows.file, "Porthold-Windows.zip");
  assert.equal(manifest.mac.file === "Porthold-Mac.zip" || manifest.mac.file === "Porthold.dmg", true);
});

test("neither download zip is empty", () => {
  assert.equal(fs.statSync(path.join(downloads, "Porthold-Windows.zip")).size > 1000, true);
  assert.equal(fs.statSync(path.join(downloads, "Porthold-Mac.zip")).size > 1000, true);
});
