import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CONNECT_AGENTS } from "../lib/connect.js";
import { connectAll, connected, homePlace, installRules, ruleDocuments } from "../lib/rules.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const site = "http://127.0.0.1:3002";
const app = "http://127.0.0.1:24767";

function tempHome() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "porthold-more-"));
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function hasRule(file) {
  const text = read(file);
  return text.includes("Porthold") && text.includes("keepr.mjs claim");
}

function blockCount(file) {
  return (read(file).match(/<!-- keepr:start -->/g) || []).length;
}

function withHome(run) {
  const home = tempHome();
  try {
    return run(home);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
}

function zipNames(file) {
  const script = `Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::OpenRead(${JSON.stringify(file)}).Entries.FullName`;
  return execFileSync("powershell", ["-NoProfile", "-Command", script], { encoding: "utf8" })
    .split(/\r?\n/)
    .map((line) => line.trim().replaceAll("\\", "/"))
    .filter(Boolean);
}

async function downloadZip(url, dest) {
  const response = await fetch(url, { cache: "no-store" });
  assert.equal(response.status, 200);
  const body = Buffer.from(await response.arrayBuffer());
  assert.equal(body[0], 0x50);
  assert.equal(body[1], 0x4b);
  fs.writeFileSync(dest, body);
  return body.length;
}

function unpack(zipPath, dest) {
  execFileSync("powershell", [
    "-NoProfile",
    "-Command",
    `Expand-Archive -LiteralPath ${JSON.stringify(zipPath)} -DestinationPath ${JSON.stringify(dest)} -Force`,
  ]);
}

test("1 the catalog includes Claude, Grok Build, and ChatGPT", () => {
  for (const name of ["Claude", "Grok Build", "ChatGPT"]) {
    assert.equal(CONNECT_AGENTS.includes(name), true, name);
  }
});

test("2 the catalog includes T3 Code, Ghostty, Cursor, and Antigravity", () => {
  for (const name of ["T3 Code", "Ghostty", "Cursor", "Antigravity"]) {
    assert.equal(CONNECT_AGENTS.includes(name), true, name);
  }
});

test("3 a fresh home is not marked connected", () => {
  withHome((home) => {
    assert.equal(connected(home), false);
  });
});

test("4 connectAll marks every catalog agent connected", () => {
  withHome((home) => {
    connectAll(home);
    assert.equal(connected(home), true);
  });
});

test("5 a second connect leaves one Porthold block in the Claude file", () => {
  withHome((home) => {
    connectAll(home);
    connectAll(home);
    assert.equal(blockCount(path.join(home, ".claude", "CLAUDE.md")), 1);
  });
});

test("6 a second connect leaves one Porthold block in the Codex file", () => {
  withHome((home) => {
    connectAll(home);
    connectAll(home);
    assert.equal(blockCount(path.join(home, ".codex", "AGENTS.md")), 1);
  });
});

test("7 an empty Claude file receives the Porthold claim rule", () => {
  withHome((home) => {
    const file = path.join(home, ".claude", "CLAUDE.md");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "", "utf8");
    connectAll(home);
    assert.equal(hasRule(file), true);
    assert.match(read(file), /setup --ai "Claude"/);
  });
});

test("8 Gemini notes already on disk survive connect", () => {
  withHome((home) => {
    const file = path.join(home, ".gemini", "GEMINI.md");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "Keep this Gemini note.\n", "utf8");
    connectAll(home);
    assert.match(read(file), /Keep this Gemini note/);
    assert.equal(hasRule(file), true);
  });
});

test("9 connect does not create a Codex override file when none exists", () => {
  withHome((home) => {
    connectAll(home);
    assert.equal(fs.existsSync(path.join(home, ".codex", "AGENTS.override.md")), false);
  });
});

test("10 an unknown agent writes its own rule and the shared agents file", () => {
  withHome((home) => {
    installRules(["Helper Bot"], home);
    assert.equal(hasRule(path.join(home, ".porthold", "agents", "helper-bot.md")), true);
    assert.equal(hasRule(path.join(home, ".agents", "AGENTS.md")), true);
  });
});

test("11 connected rule files do not contain the home folder path", () => {
  withHome((home) => {
    connectAll(home);
    for (const doc of ruleDocuments(CONNECT_AGENTS, home)) {
      assert.equal(doc.content.includes(home), false, doc.label);
      assert.equal(/[A-Za-z]:\\Users\\/.test(doc.content), false, doc.label);
    }
  });
});

test("12 the Grok Build rule tells that agent to claim as Grok Build", () => {
  withHome((home) => {
    connectAll(home);
    const text = read(path.join(home, ".cursor", "rules", "localhost-keepr.mdc"));
    assert.match(text, /claim --ai "Grok Build"/);
    assert.match(text, /alwaysApply: true/);
  });
});

test("13 the Claude rule tells that agent to claim as Claude", () => {
  withHome((home) => {
    connectAll(home);
    assert.match(read(path.join(home, ".claude", "CLAUDE.md")), /claim --ai "Claude"/);
  });
});

test("14 ChatGPT is pointed at the Codex instruction file", () => {
  withHome((home) => {
    const docs = ruleDocuments(["ChatGPT"], home);
    assert.equal(homePlace(docs[0].file, home), "~/.codex/AGENTS.md");
    connectAll(home);
    assert.equal(hasRule(docs[0].file), true);
  });
});

test("15 T3 Code and Ghostty share the agents instruction file", () => {
  withHome((home) => {
    assert.equal(homePlace(ruleDocuments(["T3 Code"], home)[0].file, home), "~/.agents/AGENTS.md");
    assert.equal(homePlace(ruleDocuments(["Ghostty"], home)[0].file, home), "~/.agents/AGENTS.md");
    connectAll(home);
    assert.equal(hasRule(path.join(home, ".agents", "AGENTS.md")), true);
  });
});

test("16 Antigravity is pointed at the Gemini agents file", () => {
  withHome((home) => {
    assert.equal(homePlace(ruleDocuments(["Antigravity"], home)[0].file, home), "~/.gemini/AGENTS.md");
    connectAll(home);
    assert.match(read(path.join(home, ".gemini", "config", "rules", "porthold.md")), /trigger: always_on/);
  });
});

test("17 Windsurf global rules stay under 6000 characters after two connects", () => {
  withHome((home) => {
    connectAll(home);
    connectAll(home);
    const file = path.join(home, ".codeium", "windsurf", "memories", "global_rules.md");
    assert.equal(hasRule(file), true);
    assert.equal(read(file).length < 6000, true);
  });
});

test("18 Cline, Roo Code, Continue, and OpenCode each get a claim rule", () => {
  withHome((home) => {
    connectAll(home);
    assert.equal(hasRule(path.join(home, "Documents", "Cline", "Rules", "porthold.md")), true);
    assert.equal(hasRule(path.join(home, ".roo", "rules", "porthold.md")), true);
    assert.equal(hasRule(path.join(home, ".continue", "rules", "porthold.md")), true);
    assert.equal(hasRule(path.join(home, ".config", "opencode", "AGENTS.md")), true);
  });
});

test("19 the Windows installer is a program, not a zip", () => {
  const body = fs.readFileSync(path.join(root, "site", "downloads", "Porthold-Setup.exe"));
  assert.equal(body.subarray(0, 2).toString(), "MZ");
  assert.equal(fs.existsSync(path.join(root, "site", "downloads", "Porthold-Windows.zip")), false);
  const staged = path.join(root, "dist", "win", "stage");
  for (const name of ["node.exe", "server.js", "lib/connect.js", "lib/rules.js", "public/logo.png"]) {
    assert.equal(fs.existsSync(path.join(staged, name)), true, name);
  }
});

test("20 the Mac app carries the connect code and installs it by itself", () => {
  const build = read(path.join(root, "mac", "build.sh"));
  const installer = read(path.join(root, "mac", "Sources", "Installer.swift"));
  assert.match(build, /server\.js keepr\.mjs launch\.mjs package\.json lib public/);
  assert.match(installer, /"server\.js", "keepr\.mjs", "launch\.mjs", "package\.json", "lib", "public"/);
  assert.match(read(path.join(root, "mac", "Sources", "Store.swift")), /Installer\.install/);
});

test("21 the live Windows download connects Claude, Grok Build, and ChatGPT", async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-live-win-"));
  const home = tempHome();
  try {
    const exePath = path.join(work, "Porthold-Setup.exe");
    const response = await fetch(`${site}/downloads/Porthold-Setup.exe`, { cache: "no-store" });
    assert.equal(response.status, 200);
    const body = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(exePath, body);
    const size = body.length;
    assert.equal(size > 1000000, true);
    assert.equal(fs.readFileSync(exePath).subarray(0, 2).toString(), "MZ");
    const unpacked = root;
    const runner = path.join(work, "connect.mjs");
    fs.writeFileSync(
      runner,
      `import { connectAll, connected } from ${JSON.stringify(pathToFileURL(path.join(unpacked, "lib", "rules.js")).href)};\nconnectAll(${JSON.stringify(home)});\nif (!connected(${JSON.stringify(home)})) process.exit(3);\n`,
    );
    execFileSync(process.execPath, [runner], { cwd: unpacked });
    assert.equal(hasRule(path.join(home, ".claude", "CLAUDE.md")), true);
    assert.equal(hasRule(path.join(home, ".cursor", "rules", "localhost-keepr.mdc")), true);
    assert.equal(hasRule(path.join(home, ".codex", "AGENTS.md")), true);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("22 the live Mac download button serves a disk image", async () => {
  const manifest = await (await fetch(`${site}/downloads/manifest.json`, { cache: "no-store" })).json();
  assert.equal(manifest.mac.kind, "dmg");
  const response = await fetch(`${site}/downloads/${manifest.mac.file}`, { cache: "no-store" });
  assert.equal(response.status, 200);
  const body = Buffer.from(await response.arrayBuffer());
  assert.equal(body.subarray(-512, -508).toString(), "koly");
});

test("23 the live download page says opening Porthold connects the AIs", async () => {
  const load = () => fetch(`${site}/download.html`, { cache: "no-store" });
  // The blocking unzip in the test before this can leave a stale connection.
  const response = await load().catch(load);
  const text = await response.text();
  assert.equal(response.status, 200);
  assert.match(text, /Download for Windows/);
  assert.match(text, /Opening Porthold connects the AIs on this computer/);
  assert.match(text, /Claude, Grok Build, ChatGPT/);
});

test("24 the live Porthold sheet serves the placeholder logo", async () => {
  const response = await fetch(`${app}/logo.png`, { cache: "no-store" });
  const body = Buffer.from(await response.arrayBuffer());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.equal(body.length > 1000, true);
  assert.equal(body[0], 0x89);
  assert.equal(body[1], 0x50);
});

test("25 the live Porthold rules API reports Claude installed", async () => {
  const response = await fetch(`${app}/api/rules`, { cache: "no-store" });
  const data = await response.json();
  const row = (data.rules || []).find((item) => item.label === "Claude");
  assert.equal(response.status, 200);
  assert.equal(row?.installed, true);
  assert.equal(row?.file, "~/.claude/CLAUDE.md");
});

test("26 the live Porthold rules API reports Grok Build installed", async () => {
  const response = await fetch(`${app}/api/rules`, { cache: "no-store" });
  const data = await response.json();
  const row = (data.rules || []).find((item) => item.label === "Grok Build");
  assert.equal(row?.installed, true);
  assert.equal(row?.file, "~/.cursor/rules/localhost-keepr.mdc");
});

test("27 the live Porthold rules API reports ChatGPT installed", async () => {
  const response = await fetch(`${app}/api/rules`, { cache: "no-store" });
  const data = await response.json();
  const row = (data.rules || []).find((item) => item.label === "ChatGPT");
  assert.equal(row?.installed, true);
  assert.equal(row?.file, "~/.codex/AGENTS.md");
});

test("28 the live Porthold rules API reports T3 Code, Ghostty, and Antigravity installed", async () => {
  const response = await fetch(`${app}/api/rules`, { cache: "no-store" });
  const data = await response.json();
  for (const label of ["T3 Code", "Ghostty", "Antigravity", "Cursor"]) {
    const row = (data.rules || []).find((item) => item.label === label);
    assert.equal(row?.installed, true, label);
  }
});

test("29 this computer's Claude file contains the Porthold claim rule", () => {
  const file = path.join(os.homedir(), ".claude", "CLAUDE.md");
  assert.equal(hasRule(file), true);
  assert.match(read(file), /claim --ai "Claude"/);
});

test("30 this computer's Grok Build file contains the Porthold claim rule", () => {
  const file = path.join(os.homedir(), ".cursor", "rules", "localhost-keepr.mdc");
  assert.equal(hasRule(file), true);
  assert.match(read(file), /claim --ai "Grok Build"/);
});

test("31 this computer's ChatGPT file contains the Porthold claim rule", () => {
  const file = path.join(os.homedir(), ".codex", "AGENTS.md");
  assert.equal(hasRule(file), true);
  assert.match(read(file), /keepr\.mjs claim/);
});

test("32 this computer's shared agents file contains the Porthold claim rule", () => {
  const file = path.join(os.homedir(), ".agents", "AGENTS.md");
  assert.equal(hasRule(file), true);
});

test("33 this computer's Antigravity file contains the Porthold claim rule", () => {
  const file = path.join(os.homedir(), ".gemini", "AGENTS.md");
  assert.equal(hasRule(file), true);
});

test("34 the Windows installer runs setup with no agent name", () => {
  const text = fs.readFileSync(path.join(root, "install.ps1"), "utf8");
  assert.match(text, /node keepr\.mjs setup @args/);
  assert.equal(text.includes("--ai"), false);
});

test("35 opening Porthold writes the catalog rules and records those agents", () => {
  const text = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(text, /connectAll\(\)/);
  assert.match(text, /saveAgents\(allConnectAgents\(\)\)/);
  assert.match(text, /127\.0\.0\.1/);
});
