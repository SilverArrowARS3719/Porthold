import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const files = {
  index: fs.readFileSync(new URL("../site/index.html", import.meta.url), "utf8"),
  download: fs.readFileSync(new URL("../site/download.html", import.meta.url), "utf8"),
  css: fs.readFileSync(new URL("../site/styles.css", import.meta.url), "utf8"),
  app: fs.readFileSync(new URL("../site/app.js", import.meta.url), "utf8"),
  boot: fs.readFileSync(new URL("../site/boot.js", import.meta.url), "utf8"),
  readme: fs.readFileSync(new URL("../README.md", import.meta.url), "utf8"),
  siteReadme: fs.readFileSync(new URL("../site/README.md", import.meta.url), "utf8"),
  publicPage: fs.readFileSync(new URL("../public/index.html", import.meta.url), "utf8"),
  publicCss: fs.readFileSync(new URL("../public/styles.css", import.meta.url), "utf8"),
  version: fs.readFileSync(new URL("../site/version.json", import.meta.url), "utf8"),
  favicon: fs.readFileSync(new URL("../site/favicon.svg", import.meta.url), "utf8"),
};

const phrases = [
  ["index", "How to use Porthold on this computer"],
  ["index", "Download the file for this computer"],
  ["index", "Install it once"],
  ["index", "Open Porthold"],
  ["index", "Let each AI claim a port"],
  ["index", "How to update"],
  ["index", "Look for Update available"],
  ["index", "Type your password"],
  ["index", "Please type in your password to update the app"],
  ["index", "Done by RAM"],
  ["index", "no database"],
  ["index", "assets/logo.png"],
  ["index", "Porthold-Website"],
  ["download", "Download for Mac"],
  ["download", "Download for Windows"],
  ["download", "assets/logo.png"],
  ["download", "Done by RAM"],
  ["css", "#d7ebcf"],
  ["css", "repeating-radial-gradient"],
  ["css", "sway"],
  ["app", "downloadLabel"],
  ["boot", "Download for Windows"],
  ["readme", "How to use Porthold on this computer"],
  ["readme", "How to update"],
  ["readme", "Please type in your password to update the app"],
  ["siteReadme", "Done by RAM"],
  ["publicPage", "/logo.png"],
  ["publicPage", "Update available"],
  ["publicCss", "sway"],
  ["version", "1.0.0"],
  ["favicon", "#1f4d32"],
];

for (const [file, phrase] of phrases) {
  test(`${file} includes ${phrase}`, () => {
    assert.equal(files[file].includes(phrase), true);
  });
}

test("the site background is not white", () => {
  assert.equal(files.css.includes("--bg: #ffffff"), false);
  assert.equal(files.css.includes("--bg: #fff"), false);
  assert.match(files.css, /--bg: #d7ebcf/);
});

test("the site does not show a personal path", () => {
  for (const text of [files.index, files.download, files.readme, files.siteReadme]) {
    assert.equal(text.includes("C:\\Users\\"), false);
    assert.equal(/\/Users\/[^/\s]+/.test(text), false);
  }
});

test("download files for both computers are present", () => {
  assert.equal(fs.existsSync(new URL("../site/downloads/Porthold-Windows.zip", import.meta.url)), true);
  assert.equal(fs.existsSync(new URL("../site/downloads/Porthold-Mac.zip", import.meta.url)), true);
  assert.equal(fs.existsSync(new URL("../site/assets/sheet.png", import.meta.url)), true);
  assert.equal(fs.existsSync(new URL("../site/assets/held.png", import.meta.url)), true);
  assert.equal(fs.existsSync(new URL("../site/assets/log.png", import.meta.url)), true);
  assert.equal(fs.existsSync(new URL("../site/assets/logo.png", import.meta.url)), true);
  assert.equal(fs.existsSync(new URL("../public/logo.png", import.meta.url)), true);
});
