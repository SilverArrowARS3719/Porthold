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
  ["index", "Give the GitHub repo to an AI on this computer"],
  ["index", "Let that AI install it once"],
  ["index", "Open Porthold"],
  ["index", "Let each AI log current projects and claim a port"],
  ["index", "How to update"],
  ["index", "Look for Update available"],
  ["index", "Porthold™ 2027"],
  ["index", "Done by RAM"],
  ["index", "no database"],
  ["index", "assets/logo.png"],
  ["index", "https://github.com/SilverArrowARS3719/Porthold"],
  ["download", "Copy install prompt"],
  ["download", "Copy GitHub URL"],
  ["download", "What other AIs do you use on this computer?"],
  ["index", "Copy install prompt"],
  ["download", "assets/logo.png"],
  ["download", "Porthold™ 2027"],
  ["download", "Done by RAM"],
  ["css", "#d7ebcf"],
  ["css", "repeating-radial-gradient"],
  ["css", "a.download:hover"],
  ["app", "downloadLabel"],
  ["boot", "Get Windows install steps"],
  ["readme", "How to use Porthold on this computer"],
  ["readme", "How to update"],
  ["readme", "https://github.com/SilverArrowARS3719/Porthold"],
  ["siteReadme", "How to update"],
  ["siteReadme", "Done by RAM"],
  ["publicPage", "Porthold™ 2027"],
  ["publicPage", "Connect your AIs"],
  ["publicPage", "Connect AIs"],
  ["publicPage", "Manus"],
  ["publicPage", "/logo.png"],
  ["publicPage", "Update available"],
  ["publicCss", ".trademark"],
  ["version", "1.0.3"],
  ["favicon", "#0a0a0c"],
  ["favicon", "#f5f2ec"],
];

test("the logo stays still in the app and on the website", () => {
  for (const css of [files.css, files.publicCss]) {
    assert.equal(/animation|@keyframes|sway/.test(css), false);
  }
});

test("the trademark sits at the bottom, below the header", () => {
  for (const page of [files.index, files.download, files.publicPage]) {
    const header = page.slice(page.indexOf("<header"), page.indexOf("</header>"));
    assert.equal(header.includes("2027"), false);
    assert.equal(page.indexOf("Porthold™ 2027") > page.indexOf("</header>"), true);
  }
});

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

test("the download site update copy does not ask for a password", () => {
  for (const text of [files.index, files.siteReadme]) {
    assert.equal(/password/i.test(text), false);
  }
});

test("the download site points at the Porthold GitHub repo", () => {
  for (const text of [files.index, files.download, files.siteReadme, files.readme]) {
    assert.equal(text.includes("https://github.com/SilverArrowARS3719/Porthold"), true);
  }
});

test("the app and site no longer mention MCP", () => {
  for (const text of [files.index, files.download, files.readme, files.publicPage, files.publicCss]) {
    assert.equal(/\bMCP\b/.test(text), false);
    assert.equal(text.includes("claim_port"), false);
    assert.equal(text.includes("Copy JSON"), false);
  }
});

test("screenshots and logos are present", () => {
  assert.equal(fs.existsSync(new URL("../site/assets/sheet.png", import.meta.url)), true);
  assert.equal(fs.existsSync(new URL("../site/assets/held.png", import.meta.url)), true);
  assert.equal(fs.existsSync(new URL("../site/assets/log.png", import.meta.url)), true);
  assert.equal(fs.existsSync(new URL("../site/assets/logo.png", import.meta.url)), true);
  assert.equal(fs.existsSync(new URL("../public/logo.png", import.meta.url)), true);
  assert.equal(fs.existsSync(new URL("../site/favicon.ico", import.meta.url)), true);
  assert.equal(fs.existsSync(new URL("../public/favicon.ico", import.meta.url)), true);
});
