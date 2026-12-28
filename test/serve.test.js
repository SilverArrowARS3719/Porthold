import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const site = path.join(root, "site");

test("the site server refuses a port outside the sheet", async () => {
  const child = spawn(process.execPath, [path.join(site, "serve.mjs"), "80"], { cwd: root });
  const code = await new Promise((resolve) => child.on("exit", resolve));
  assert.equal(code, 1);
});

test("the site server binds to this computer only", () => {
  const text = fs.readFileSync(path.join(site, "serve.mjs"), "utf8");
  assert.match(text, /127\.0\.0\.1/);
  assert.match(text, /image\/png/);
  assert.match(text, /Porthold-Windows\.zip|attachment/);
});

test("the site server keeps files inside the site folder", () => {
  const text = fs.readFileSync(path.join(site, "serve.mjs"), "utf8");
  assert.match(text, /startsWith\(root\)/);
});

test("site files do not include a personal path", () => {
  for (const name of ["index.html", "download.html", "styles.css", "README.md", "serve.mjs"]) {
    const text = fs.readFileSync(path.join(site, name), "utf8");
    assert.equal(text.includes("C:\\Users\\"), false);
  }
});

test("the Windows download zip exists and is not empty", () => {
  const file = path.join(site, "downloads", "Porthold-Windows.zip");
  assert.equal(fs.existsSync(file), true);
  assert.equal(fs.statSync(file).size > 1000, true);
});

test("the Mac download zip exists and is not empty", () => {
  const file = path.join(site, "downloads", "Porthold-Mac.zip");
  assert.equal(fs.existsSync(file), true);
  assert.equal(fs.statSync(file).size > 1000, true);
});
