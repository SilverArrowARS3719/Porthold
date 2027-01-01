import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { copyApp, nodeReady } from "../lib/install.js";
import { browserCandidates } from "../launch.mjs";
import { homePlace, ruleDocuments } from "../lib/rules.js";
import {
  AGENTS,
  downloadPrompt,
  macAppBundle,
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
  assert.equal(macAppBundle({ home }), path.join(home, "Applications", "Porthold.app"));
});

test("a PC keeps Porthold in the per-user Programs folder", () => {
  const folder = permanentFolder({ platform: "win32", home, localAppData });
  assert.equal(folder, path.join(localAppData, "Programs", "Porthold"));
  assert.equal(path.basename(path.dirname(folder)), "Programs");
});

test("Linux is not treated as a Mac", () => {
  assert.throws(
    () => permanentFolder({ platform: "linux", home: "/home/ubuntu", localAppData: "" }),
    /Mac or a Windows PC/,
  );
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
  assert.match(download, /Porthold\.app/);
  assert.match(download, /stays there/);
  assert.match(download, /Programs folder in Local AppData/);
  assert.match(download, /https:\/\/github\.com\/SilverArrowARS3719\/Porthold/);
  assert.match(download, /node keepr\.mjs setup/);
  assert.match(download, /another machine, stop/);
  assert.match(download, /write it with ~/);
  assert.equal(download.includes("Do not show the home directory"), false);
  assert.equal(readme.includes(download), true);
  assert.match(readme, /bash install\.sh/);
  assert.match(readme, /install\.ps1/);
  assert.equal(fs.existsSync(new URL("../install.sh", import.meta.url)), true);
  assert.equal(fs.existsSync(new URL("../install.ps1", import.meta.url)), true);
  assert.equal(readme.includes(usePrompt()), true);
  assert.equal(readme.includes(otherAgentPrompt()), true);
});

test("agents are asked to log projects that were already running", () => {
  assert.equal(AGENTS.includes("Grok Build"), true);
  assert.equal(AGENTS.includes("Claude"), true);
  assert.equal(AGENTS.includes("Codex"), true);
  assert.equal(AGENTS.includes("ChatGPT"), true);
  assert.match(readme, /log every project already running/i);
  assert.match(readme, /before Porthold was installed/);
  assert.match(readme, /Log a port yourself/);
  assert.match(page, /purpose/);
});

test("a Mac uses a real app bundle and Windows still opens in the browser", () => {
  const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const launch = fs.readFileSync(new URL("../launch.mjs", import.meta.url), "utf8");
  const plist = fs.readFileSync(new URL("../mac/Info.plist", import.meta.url), "utf8");
  const build = fs.readFileSync(new URL("../mac/build.sh", import.meta.url), "utf8");
  const sheet = fs.readFileSync(new URL("../mac/Sources/SheetView.swift", import.meta.url), "utf8");
  assert.equal(pkg.dependencies, undefined);
  assert.equal(JSON.stringify(pkg).toLowerCase().includes("electron"), false);
  assert.equal(launch.toLowerCase().includes("electron"), false);
  assert.match(readme, /does not use Electron/);
  assert.match(readme, /Porthold\.app/);
  assert.match(plist, /<string>APPL<\/string>/);
  assert.match(plist, /NSAllowsLocalNetworking/);
  assert.match(plist, /Porthold/);
  assert.match(build, /swiftc/);
  assert.match(build, /Porthold\.app/);
  assert.match(sheet, /Purpose/);
  assert.match(launch, /Porthold\.app/);
  assert.equal(launch.includes('spawn("open", [page]'), false);
  assert.equal(fs.existsSync(new URL("../mac/Sources/PortholdApp.swift", import.meta.url)), true);
  const edge = path.join("C:", "Program Files (x86)", "Microsoft", "Edge", "Application", "msedge.exe");
  const chrome = path.join("C:", "Program Files", "Google", "Chrome", "Application", "chrome.exe");
  const found = browserCandidates({
    localAppData: "",
    programFiles: path.join("C:", "Program Files"),
    programFilesX86: path.join("C:", "Program Files (x86)"),
    exists: (file) => file === edge || file === chrome,
  });
  assert.equal(found[0], edge);
});

test("setup refuses an old Node and copies the app files it needs", () => {
  assert.equal(nodeReady("16.20.0"), false);
  assert.equal(nodeReady("18.0.0"), true);
  const source = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-src-"));
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-dest-"));
  try {
    for (const name of ["server.js", "keepr.mjs", "launch.mjs", "open.vbs", "serve.vbs", "install.sh", "install.ps1", "package.json", "README.md"]) {
      fs.writeFileSync(path.join(source, name), name);
    }
    fs.mkdirSync(path.join(source, "lib"));
    fs.mkdirSync(path.join(source, "public"));
    fs.mkdirSync(path.join(source, "mac"));
    fs.writeFileSync(path.join(source, "lib", "setup.js"), "setup");
    fs.writeFileSync(path.join(source, "public", "index.html"), "page");
    fs.writeFileSync(path.join(source, "mac", "build.sh"), "build");
    assert.equal(copyApp(source, dest), true);
    assert.equal(fs.readFileSync(path.join(dest, "server.js"), "utf8"), "server.js");
    assert.equal(fs.readFileSync(path.join(dest, "lib", "setup.js"), "utf8"), "setup");
    assert.equal(copyApp(dest, dest), false);
  } finally {
    fs.rmSync(source, { recursive: true, force: true });
    fs.rmSync(dest, { recursive: true, force: true });
  }
});

test("installed rules tell each agent not to scan ports and to write folders with ~", () => {
  const docs = ruleDocuments();
  assert.deepEqual(docs.map((doc) => doc.label), AGENTS);
  assert.equal(homePlace(docs[0].file), "~/.cursor/rules/localhost-keepr.mdc");
  assert.equal(homePlace(docs[1].file), "~/.claude/CLAUDE.md");
  assert.equal(homePlace(docs[2].file), "~/.codex/AGENTS.md");
  assert.equal(homePlace(docs.find((doc) => doc.label === "ChatGPT").file), "~/.codex/AGENTS.md");
  for (const doc of docs) {
    assert.match(doc.content, /Do not scan localhost to pick a free port yourself/);
    assert.match(doc.content, /stays logged/);
    assert.match(doc.content, /at most 3 ports/);
    assert.match(doc.content, /whatever free port/);
    assert.match(doc.content, /Do not ask the user to clear ports/);
    assert.match(doc.content, /stays there/);
    assert.match(doc.content, /What other AIs do you use on this computer\?/);
    assert.match(doc.content, /only when you are installing/);
    assert.match(doc.content, /Do not ask this again/);
    assert.match(doc.content, /Do not guess/);
    assert.match(doc.content, /another machine, stop/);
    assert.match(doc.content, /write it with ~/);
    assert.match(doc.content, /Log every localhost port you are already using/);
    assert.match(doc.content, /before Porthold was installed/);
    assert.equal(doc.content.includes("MCP"), false);
    assert.equal(doc.content.includes("claim_port"), false);
    assert.equal(doc.content.includes("Do not show the home directory"), false);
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
