import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { APP_ENTRIES } from "../lib/install.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const LIMIT = 400 * 1024 * 1024;

function folderBytes(dir) {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const next = path.join(dir, entry.name);
    if (entry.isDirectory()) total += folderBytes(next);
    else total += fs.statSync(next).size;
  }
  return total;
}

function appBytes() {
  let total = 0;
  for (const name of APP_ENTRIES) {
    const next = path.join(root, name);
    total += fs.statSync(next).isDirectory() ? folderBytes(next) : fs.statSync(next).size;
  }
  return total;
}

test("the Windows download stays under 400 MB", () => {
  const size = fs.statSync(path.join(root, "site", "downloads", "Porthold-Windows.zip")).size;
  assert.equal(size < LIMIT, true);
  assert.equal(size < 5 * 1024 * 1024, true);
});

test("the Mac download stays under 400 MB", () => {
  const size = fs.statSync(path.join(root, "site", "downloads", "Porthold-Mac.zip")).size;
  assert.equal(size < LIMIT, true);
  assert.equal(size < 5 * 1024 * 1024, true);
});

test("the Porthold app files stay under 400 MB", () => {
  const size = appBytes();
  assert.equal(size < LIMIT, true);
  assert.equal(size < 5 * 1024 * 1024, true);
});

test("the installed Porthold folder stays under 400 MB", () => {
  const dest = process.platform === "win32"
    ? path.join(process.env.LOCALAPPDATA || "", "Programs", "Porthold")
    : path.join(os.homedir(), "Applications", "Porthold");
  if (!fs.existsSync(dest)) return;
  const size = folderBytes(dest);
  assert.equal(size < LIMIT, true);
  assert.equal(size < 5 * 1024 * 1024, true);
});

test("the download site stays under 400 MB", () => {
  const size = folderBytes(path.join(root, "site"));
  assert.equal(size < LIMIT, true);
});
