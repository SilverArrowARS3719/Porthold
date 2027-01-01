import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const downloads = path.join(root, "site", "downloads");
const siteText = (name) => fs.readFileSync(path.join(root, "site", name), "utf8");

test("the Windows download is an installer program", () => {
  const body = fs.readFileSync(path.join(downloads, "Porthold-Setup.exe"));
  assert.equal(body.subarray(0, 2).toString(), "MZ");
  assert.equal(body.includes(Buffer.from("Inno Setup")), true);
});

test("the Windows installer carries its own runtime and runs setup", () => {
  const iss = fs.readFileSync(path.join(root, "windows", "Porthold.iss"), "utf8");
  const make = fs.readFileSync(path.join(root, "scripts", "make-setup.mjs"), "utf8");
  assert.match(iss, /DefaultDirName=\{localappdata\}\\Programs\\Porthold/);
  assert.match(iss, /keepr\.mjs setup --no-open/);
  assert.match(iss, /open\.vbs/);
  assert.match(make, /node\.exe/);
  assert.match(make, /SHASUMS256/);
});

test("the Mac download is a real disk image", () => {
  const body = fs.readFileSync(path.join(downloads, "Porthold.dmg"));
  assert.equal(body.subarray(-512, -508).toString(), "koly");
});

test("no zip downloads are left on the site", () => {
  assert.equal(fs.existsSync(path.join(downloads, "Porthold-Mac.zip")), false);
  assert.equal(fs.existsSync(path.join(downloads, "Porthold-Windows.zip")), false);
  for (const name of ["index.html", "download.html", "app.js", "boot.js", "version.json"]) {
    assert.equal(siteText(name).includes("Porthold-Mac.zip"), false, name);
    assert.equal(siteText(name).includes("Porthold-Windows.zip"), false, name);
  }
});

test("the download manifest names both computer files", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(downloads, "manifest.json"), "utf8"));
  assert.equal(manifest.windows.file, "Porthold-Setup.exe");
  assert.equal(manifest.windows.kind, "exe");
  assert.equal(manifest.mac.file, "Porthold.dmg");
});

test("neither download is empty", () => {
  assert.equal(fs.statSync(path.join(downloads, "Porthold-Setup.exe")).size > 1000000, true);
  assert.equal(fs.statSync(path.join(downloads, "Porthold.dmg")).size > 1000, true);
});
