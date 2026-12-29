import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { detectOS, downloadLabel, requestedOS } from "../site/os.js";

test("a Mac browser gets the Mac download and a Windows browser gets the Windows download", () => {
  assert.equal(detectOS({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)", platform: "MacIntel" }), "mac");
  assert.equal(detectOS({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", platform: "Win32" }), "windows");
  assert.equal(detectOS({ uaPlatform: "macOS" }), "mac");
  assert.equal(detectOS({ uaPlatform: "Windows" }), "windows");
  assert.equal(detectOS({ userAgent: "Mozilla/5.0 (X11; Linux x86_64)", platform: "Linux x86_64" }), "other");
  assert.equal(downloadLabel("mac"), "Download for Mac");
  assert.equal(downloadLabel("windows"), "Download for Windows");
  assert.equal(requestedOS("?os=mac", "windows"), "mac");
  assert.equal(requestedOS("", "windows"), "windows");
});

test("the download site stays local and names both computers", () => {
  const page = fs.readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
  const download = fs.readFileSync(new URL("../site/download.html", import.meta.url), "utf8");
  const css = fs.readFileSync(new URL("../site/styles.css", import.meta.url), "utf8");
  assert.match(page, /Download for Mac|data-download/);
  assert.match(page, /Download Porthold for desktop/);
  assert.match(page, /stays on this Mac or Windows PC/i);
  assert.match(page, /no database/i);
  assert.match(page, /How to use Porthold on this computer/);
  assert.match(page, /How to update/);
  assert.match(page, /Open Porthold/);
  assert.match(page, /Update available/);
  assert.equal(/password/i.test(page), false);
  assert.match(page, /Porthold™ 2027/);
  assert.match(page, /Done by RAM/);
  assert.match(page, /assets\/logo\.png/);
  assert.equal(page.includes("github.com"), false);
  assert.equal(page.includes("GitHub"), false);
  assert.equal(download.includes("github.com"), false);
  assert.equal(download.includes("GitHub"), false);
  assert.match(css, /#d7ebcf/);
  assert.equal(css.includes("--bg: #ffffff"), false);
  assert.match(download, /Porthold.dmg|data-mac-file/);
  assert.match(download, /Windows/);
  assert.match(download, /assets\/logo\.png/);
  assert.equal(page.includes("C:\\Users\\"), false);
  assert.equal(page.includes(">P</text>"), false);
  assert.equal(fs.existsSync(new URL("../site/assets/logo.png", import.meta.url)), true);
});
