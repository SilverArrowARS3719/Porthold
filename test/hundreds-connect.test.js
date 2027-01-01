import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { CONNECT_AGENTS, allTargets, primaryTarget, targetsFor } from "../lib/connect.js";
import { addCustomAgent, allConnectAgents, loadCustomAgents } from "../lib/custom-agents.js";
import { foundOnComputer } from "../lib/found.js";
import { claimsFromOwners } from "../lib/owners.js";
import { createRegistry } from "../lib/registry.js";
import { connectAll, connectBoard, connected, homePlace, installRules, ruleDocuments, ruleFiles, rulesStatus } from "../lib/rules.js";
import { downloadPrompt, existingPortsPrompt } from "../lib/setup.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function tempHome() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "porthold-hundreds-"));
}

const freshHome = tempHome();
const connectedHome = tempHome();
connectAll(connectedHome);

test.after(() => {
  fs.rmSync(freshHome, { recursive: true, force: true });
  fs.rmSync(connectedHome, { recursive: true, force: true });
});

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function hasRule(file) {
  try {
    const text = read(file);
    return text.includes("Porthold") && text.includes("keepr.mjs");
  } catch {
    return false;
  }
}

for (const label of CONNECT_AGENTS) {
  test(`${label} is connected after connectAll`, () => {
    const files = ruleFiles([label], connectedHome);
    assert.equal(files.length > 0, true);
    for (const file of files) assert.equal(hasRule(file.file), true, `${label} ${homePlace(file.file, connectedHome)}`);
  });

  test(`${label} starts disconnected in a fresh home`, () => {
    const files = ruleFiles([label], freshHome);
    assert.equal(files.every((file) => hasRule(file.file)), false);
  });

  test(`${label} rule asks which other AIs are used`, () => {
    const doc = ruleDocuments([label], connectedHome)[0];
    assert.match(doc.content, /What other AIs do you use on this computer\?/);
    assert.match(doc.content, /Do not guess/);
  });

  test(`${label} rule logs projects that were already running`, () => {
    const doc = ruleDocuments([label], connectedHome)[0];
    assert.match(doc.content, /Log every localhost port you are already using/);
    assert.match(doc.content, /before Porthold was installed/);
    assert.match(doc.content, new RegExp(`claim --ai "${label}"`));
  });

  test(`${label} rule has no MCP instructions`, () => {
    const doc = ruleDocuments([label], connectedHome)[0];
    assert.equal(/\bMCP\b/.test(doc.content), false);
    assert.equal(doc.content.includes("claim_port"), false);
    assert.equal(doc.content.includes("/mcp"), false);
  });

  test(`${label} rule path stays under the home folder`, () => {
    const doc = ruleDocuments([label], connectedHome)[0];
    assert.equal(homePlace(doc.file, connectedHome).startsWith("~/"), true);
    assert.equal(doc.content.includes(connectedHome), false);
  });

  test(`${label} primary target exists`, () => {
    const target = primaryTarget(label, connectedHome);
    assert.equal(Boolean(target.file), true);
    assert.equal(targetsFor(label, connectedHome).length > 0, true);
  });

  test(`${label} foundOnComputer returns a boolean`, () => {
    assert.equal(typeof foundOnComputer(label, freshHome), "boolean");
  });

  test(`${label} existing ports prompt names that AI`, () => {
    const text = existingPortsPrompt(label);
    assert.match(text, new RegExp(`You are ${label}`));
    assert.match(text, /before Porthold was installed/);
    assert.match(text, /keepr\.mjs claim/);
  });

  for (const file of ruleFiles([label], connectedHome)) {
    test(`${label} wrote ${path.basename(file.file)} with a claim command`, () => {
      assert.equal(hasRule(file.file), true);
      assert.match(read(file.file), /keepr\.mjs claim/);
    });
  }
}

test("connectAll marks the whole catalog connected", () => {
  assert.equal(connected(connectedHome), true);
  assert.equal(allTargets(CONNECT_AGENTS, connectedHome).length > CONNECT_AGENTS.length, true);
});

test("a second connectAll keeps every catalog agent connected", () => {
  connectAll(connectedHome);
  assert.equal(connected(connectedHome), true);
});

test("a third connectAll still keeps one Claude block", () => {
  connectAll(connectedHome);
  const text = read(path.join(connectedHome, ".claude", "CLAUDE.md"));
  assert.equal((text.match(/<!-- keepr:start -->/g) || []).length, 1);
});

test("rulesStatus reports every catalog agent installed after connect", () => {
  const rows = rulesStatus(CONNECT_AGENTS, connectedHome);
  assert.equal(rows.length, CONNECT_AGENTS.length);
  for (const row of rows) assert.equal(row.installed, true, row.label);
});

test("connectBoard reports rules only", () => {
  const board = connectBoard(connectedHome);
  assert.equal(board.ok, true);
  assert.equal(board.snippet, undefined);
  for (const agent of board.agents) {
    assert.equal(agent.how, "Rules");
    assert.equal(agent.connected, true, agent.label);
  }
});

const customNames = ["Helper Bot", "Studio Check", "Local Pilot", "Desk Agent", "Port Friend"];
for (const name of customNames) {
  test(`custom agent ${name} gets a rule and no MCP file`, () => {
    const home = tempHome();
    try {
      addCustomAgent({ label: name }, home);
      installRules([name], home, { replace: false });
      assert.equal(allConnectAgents(home).includes(name), true);
      assert.equal(loadCustomAgents(home).some((row) => row.label === name), true);
      const file = ruleFiles([name], home)[0].file;
      assert.equal(hasRule(file), true);
      assert.equal(/\bMCP\b/.test(read(file)), false);
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });
}

test("adding a custom agent twice keeps one entry", () => {
  const home = tempHome();
  try {
    addCustomAgent({ label: "Twin Bot" }, home);
    addCustomAgent({ label: "Twin Bot" }, home);
    assert.equal(loadCustomAgents(home).filter((row) => row.label === "Twin Bot").length, 1);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("a blank custom agent name is refused", () => {
  assert.throws(() => addCustomAgent({ label: "   " }, freshHome), /Name the coding agent/);
});

test("the download prompt still points at GitHub and asks which AIs are used", () => {
  const text = downloadPrompt();
  assert.match(text, /https:\/\/github.com\/SilverArrowARS3719\/Porthold/);
  assert.match(text, /What other AIs do you use on this computer\?/);
  assert.match(text, /Applications\/Porthold/);
  assert.match(text, /before Porthold was installed/);
});

test("claimsFromOwners logs a listening port even when the AI is unknown", () => {
  const rows = claimsFromOwners([{ port: 5173, ai: "", project: "bakery", purpose: "Vite" }]);
  assert.deepEqual(rows, [{ port: 5173, ai: "This computer", project: "bakery", purpose: "Vite" }]);
});

test("claimsFromOwners fills a project name from the purpose", () => {
  const rows = claimsFromOwners([{ port: 3000, ai: "Claude", project: "", purpose: "Next.js" }]);
  assert.equal(rows[0].project, "Next.js");
});

test("claimsFromOwners fills a project name from the port", () => {
  const rows = claimsFromOwners([{ port: 8080, ai: "", project: "", purpose: "" }]);
  assert.equal(rows[0].project, "Port 8080");
  assert.equal(rows[0].ai, "This computer");
});

for (let i = 0; i < 40; i += 1) {
  test(`claimsFromOwners keeps owner ${i + 1} on this computer when unnamed`, () => {
    const port = 4000 + i;
    const rows = claimsFromOwners([{ port, ai: "", project: `App ${i}`, purpose: "Vite" }]);
    assert.equal(rows[0].port, port);
    assert.equal(rows[0].ai, "This computer");
    assert.equal(rows[0].project, `App ${i}`);
  });
}

test("adopting an already listening unknown server writes it into the sheet", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-adopt-"));
  const registry = createRegistry(path.join(dir, "registry.json"));
  try {
    const before = await registry.snapshot();
    const live = (before.state.listening || [])[0];
    if (!live) return;
    const adopted = await registry.adopt(claimsFromOwners([{ port: live, ai: "", project: "Already Running", purpose: "Vite" }]));
    assert.equal(adopted.body.logged.length, 1);
    const snap = await registry.snapshot();
    assert.equal(snap.state.claims[String(live)].project, "Already Running");
    assert.equal(snap.state.claims[String(live)].ai, "This computer");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("the repo no longer ships MCP modules", () => {
  assert.equal(fs.existsSync(path.join(root, "lib", "mcp.js")), false);
  assert.equal(fs.existsSync(path.join(root, "lib", "mcp-config.js")), false);
  assert.equal(fs.readFileSync(path.join(root, "keepr.mjs"), "utf8").includes("mcp"), false);
  assert.equal(fs.readFileSync(path.join(root, "server.js"), "utf8").includes("/mcp"), false);
});

test("the Mac sheet no longer asks for an MCP file", () => {
  const sheet = fs.readFileSync(path.join(root, "mac", "Sources", "SheetView.swift"), "utf8");
  const store = fs.readFileSync(path.join(root, "mac", "Sources", "Store.swift"), "utf8");
  assert.equal(sheet.includes("MCP"), false);
  assert.equal(store.includes("mcpFile"), false);
  assert.equal(store.includes("customMcpFile"), false);
});

test("Windsurf rules stay under 6000 characters", () => {
  const file = path.join(connectedHome, ".codeium", "windsurf", "memories", "global_rules.md");
  assert.equal(read(file).length < 6000, true);
});

for (let i = 0; i < 20; i += 1) {
  test(`connect repeat ${i + 1} keeps Claude connected`, () => {
    const home = tempHome();
    try {
      connectAll(home);
      connectAll(home);
      assert.equal(hasRule(path.join(home, ".claude", "CLAUDE.md")), true);
      assert.equal(connected(home), true);
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });
}
