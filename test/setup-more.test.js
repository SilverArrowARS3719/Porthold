import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { APP_ENTRIES, copyApp } from "../lib/install.js";
import { homePlace, ruleDocuments } from "../lib/rules.js";
import { askAgentsPrompt, downloadPrompt, otherAgentPrompt, usePrompt } from "../lib/setup.js";
import { REPO_URL, REPO_ZIP, UPDATE_FEED, WEBSITE_REPO } from "../lib/constants.js";

test("the app repo URL is the Porthold GitHub repo", () => {
  assert.equal(REPO_URL, "https://github.com/SilverArrowARS3719/Porthold");
});

test("the update zip is the GitHub main archive", () => {
  assert.equal(REPO_ZIP, "https://github.com/SilverArrowARS3719/Porthold/archive/refs/heads/main.zip");
});

test("the website repo URL is the Porthold website GitHub repo", () => {
  assert.equal(WEBSITE_REPO, "https://github.com/SilverArrowARS3719/Porthold-Website");
});

test("the update feed reads version.json from the website repo", () => {
  assert.equal(UPDATE_FEED, "https://raw.githubusercontent.com/SilverArrowARS3719/Porthold-Website/main/version.json");
});

test("setup asks which other AIs are used", () => {
  assert.match(askAgentsPrompt("Grok Build"), /What other AIs do you use on this computer\?/);
  assert.match(askAgentsPrompt("Grok Build"), /Do not guess/);
});

test("the use prompt tells agents to take the free port Porthold returns", () => {
  assert.match(usePrompt(), /whatever free port/);
  assert.match(usePrompt(), /at most 3 ports/);
  assert.match(usePrompt(), /Do not ask the user to clear ports/);
});

test("the other-agent prompt keeps Porthold on this computer", () => {
  assert.match(otherAgentPrompt(), /this computer/);
  assert.match(otherAgentPrompt(), /another machine, stop/);
});

test("the download prompt points at the GitHub repo", () => {
  assert.match(downloadPrompt(), /https:\/\/github.com\/SilverArrowARS3719\/Porthold/);
});

test("every copied app entry exists in this repo", () => {
  const root = new URL("..", import.meta.url);
  for (const name of APP_ENTRIES) {
    assert.equal(fs.existsSync(new URL(name, root)), true, name);
  }
});

test("copyApp refuses a missing file", () => {
  assert.throws(() => copyApp(path.join("missing-porthold-source"), path.join("missing-porthold-dest")), /missing/);
});

test("homePlace writes folders with a tilde", () => {
  const docs = ruleDocuments(["Grok Build"]);
  assert.equal(homePlace(docs[0].file).startsWith("~/"), true);
});

test("a Gemini rule is written to the Gemini instruction file", () => {
  const docs = ruleDocuments(["Gemini"]);
  assert.equal(docs.length, 1);
  assert.match(homePlace(docs[0].file), /~\/.gemini\/GEMINI\.md/);
});

test("the Windows installer stays on this PC", () => {
  const text = fs.readFileSync(new URL("../install.ps1", import.meta.url), "utf8");
  assert.match(text, /Windows PC itself/);
  assert.match(text, /Node 18/);
});

test("the Mac installer stays on this Mac", () => {
  const text = fs.readFileSync(new URL("../install.sh", import.meta.url), "utf8");
  assert.match(text, /Mac itself/);
  assert.match(text, /Node 18/);
});

test("the pack script offers the Windows installer and the Mac disk image", () => {
  const text = fs.readFileSync(new URL("../scripts/pack.mjs", import.meta.url), "utf8");
  assert.match(text, /file: "Porthold-Setup\.exe"/);
  assert.match(text, /file: "Porthold\.dmg"/);
});

test("the Mac disk image script refuses to run off a Mac", () => {
  const text = fs.readFileSync(new URL("../mac/make-dmg.sh", import.meta.url), "utf8");
  assert.match(text, /Build Porthold.dmg on a Mac/);
});

test("the Mac workflow builds and tests the disk image on a Mac", () => {
  const text = fs.readFileSync(new URL("../.github/workflows/pages.yml", import.meta.url), "utf8");
  assert.match(text, /make-dmg\.sh/);
  assert.match(text, /test-dmg\.sh/);
  assert.match(text, /macos-latest/);
});
