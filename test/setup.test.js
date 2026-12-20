import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { copyApp, nodeReady } from "../lib/install.js";
import { homePlace, ruleDocuments } from "../lib/rules.js";
import {
  AGENTS,
  downloadPrompt,
  existingPortsPrompt,
  otherAgentPrompt,
  permanentFolder,
  resolveAppFolder,
  usePrompt,
} from "../lib/setup.js";

const readme = fs.readFileSync(new URL("../README.md", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const page = fs.readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const home = path.join("/Users", "someone");
const localAppData = path.join("C:", "Users", "someone", "AppData", "Local");

test("a Mac keeps Porthold in the home Applications folder", () => {
  const folder = permanentFolder({ platform: "darwin", home, localAppData });
  assert.equal(folder, path.join(home, "Applications", "Porthold"));
  assert.equal(path.basename(path.dirname(folder)), "Applications");
});

test("a PC keeps Porthold in the per-user Programs folder", () => {
  const folder = permanentFolder({ platform: "win32", home, localAppData });
  assert.equal(folder, path.join(localAppData, "Programs", "Porthold"));
  assert.equal(path.basename(path.dirname(folder)), "Programs");
});

test("the permanent folder is the same every time and is not a download or temp folder", () => {
  const mac = permanentFolder({ platform: "darwin", home, localAppData });
  const pc = permanentFolder({ platform: "win32", home, localAppData });
  assert.equal(permanentFolder({ platform: "darwin", home, localAppData }), mac);
  assert.equal(permanentFolder({ platform: "win32", home, localAppData }), pc);
  for (const folder of [mac, pc]) {
    const parts = folder.split(path.sep).map((part) => part.toLowerCase());
    assert.equal(parts.includes("downloads"), false);
    assert.equal(parts.includes("tmp"), false);
    assert.equal(parts.includes("temp"), false);
    assert.equal(folder.startsWith(os.tmpdir()), false);
  }
});

test("once the permanent folder exists, a copy left in Downloads is not the app", () => {
  const mac = resolveAppFolder({
    platform: "darwin",
    home,
    localAppData,
    here: path.join(home, "Downloads", "Porthold"),
    exists: (file) => file === path.join(home, "Applications", "Porthold", "server.js"),
  });
  const pc = resolveAppFolder({
    platform: "win32",
    home,
    localAppData,
    here: path.join(home, "Downloads", "Porthold"),
    exists: (file) => file === path.join(localAppData, "Programs", "Porthold", "server.js"),
  });
  assert.equal(mac, path.join(home, "Applications", "Porthold"));
  assert.equal(pc, path.join(localAppData, "Programs", "Porthold"));
});

test("the download instructions name both permanent folders", () => {
  const download = downloadPrompt();
  assert.match(download, /leave it there/);
  assert.match(download, /Applications\/Porthold/);
  assert.match(download, /stays there/);
  assert.match(download, /Programs folder in Local AppData/);
  assert.match(download, /https:\/\/github\.com\/SilverArrowARS3719\/Porthold/);
  assert.match(download, /node keepr\.mjs setup/);
  assert.equal(readme.includes(download), true);
  assert.equal(readme.includes(usePrompt()), true);
  assert.equal(readme.includes(otherAgentPrompt()), true);
});

test("a new computer asks every current agent to log ports it already has", () => {
  assert.deepEqual(AGENTS, ["Grok Build", "Claude", "Codex"]);
  for (const ai of AGENTS) {
    const prompt = existingPortsPrompt(ai);
    assert.match(prompt, new RegExp(`You are ${ai}`));
    assert.match(prompt, /already using/);
    assert.match(prompt, /3000 through 9999/);
    assert.match(prompt, new RegExp(`node keepr\\.mjs claim --ai "${ai}" --project "PROJECT NAME" --port PORT`));
    assert.match(prompt, /stays there/);
    assert.equal(readme.includes(prompt), true);
    assert.equal(prompt.includes(home), false);
    assert.equal(prompt.includes(localAppData), false);
  }
  assert.match(page, /setup\.existing/);
});

test("setup refuses an old Node and copies the app files it needs", () => {
  assert.equal(nodeReady("16.20.0"), false);
  assert.equal(nodeReady("18.0.0"), true);
  const source = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-src-"));
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-dest-"));
  try {
    for (const name of ["server.js", "keepr.mjs", "launch.mjs", "open.vbs", "serve.vbs", "package.json", "README.md"]) {
      fs.writeFileSync(path.join(source, name), name);
    }
    fs.mkdirSync(path.join(source, "lib"));
    fs.mkdirSync(path.join(source, "public"));
    fs.writeFileSync(path.join(source, "lib", "setup.js"), "setup");
    fs.writeFileSync(path.join(source, "public", "index.html"), "page");
    assert.equal(copyApp(source, dest), true);
    assert.equal(fs.readFileSync(path.join(dest, "server.js"), "utf8"), "server.js");
    assert.equal(fs.readFileSync(path.join(dest, "lib", "setup.js"), "utf8"), "setup");
    assert.equal(copyApp(dest, dest), false);
  } finally {
    fs.rmSync(source, { recursive: true, force: true });
    fs.rmSync(dest, { recursive: true, force: true });
  }
});

test("installed rules tell each agent to log existing ports and hide personal paths", () => {
  const docs = ruleDocuments();
  assert.deepEqual(docs.map((doc) => doc.label), AGENTS);
  for (const doc of docs) {
    assert.match(doc.content, /already using/);
    assert.match(doc.content, /stays there/);
    assert.match(doc.content, /which other coding agents/);
    assert.equal(doc.content.includes(existingPortsPrompt(doc.label)), true);
    assert.equal(doc.content.includes(os.homedir()), false);
    assert.equal(/[A-Za-z]:\\Users\\/.test(doc.content), false);
    assert.equal(/\/Users\/[^/\s]+/.test(doc.content), false);
    assert.equal(homePlace(doc.file).startsWith("~/"), true);
    assert.equal(homePlace(doc.file).includes(path.basename(os.homedir())), false);
  }
});

test("setup installs a rule only for the agents that were named", () => {
  const docs = ruleDocuments(["Claude", "Gemini"]);
  assert.deepEqual(docs.map((doc) => doc.label), ["Claude", "Gemini"]);
  assert.match(docs[0].content, /setup --ai "Claude"/);
  assert.match(docs[1].content, /setup --ai "Gemini"/);
  assert.equal(homePlace(docs[1].file).startsWith("~/"), true);
  assert.equal(docs[1].content.includes(os.homedir()), false);
});
