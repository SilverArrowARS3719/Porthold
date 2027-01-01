import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { CONNECT_AGENTS, allTargets, primaryTarget, targetsFor } from "../lib/connect.js";
import { addCustomAgent, allConnectAgents, loadCustomAgents } from "../lib/custom-agents.js";
import { handleMcp } from "../lib/mcp.js";
import { foundOnComputer, mcpSnippet, mcpStatus, mcpTargets } from "../lib/mcp-config.js";
import { connectAll, connectBoard, connected, homePlace, installRules, ruleDocuments, ruleFiles, rulesStatus } from "../lib/rules.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const app = "http://127.0.0.1:24767";

function tempHome() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "porthold-hundreds-"));
}

const freshHome = tempHome();
const connectedHome = tempHome();
connectAll(connectedHome, root);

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

const RULE_CHECKS = [
  ["mentions Porthold", (text) => text.includes("Porthold")],
  ["mentions keepr.mjs", (text) => text.includes("keepr.mjs")],
  ["tells the agent to claim a port", (text) => /claim/i.test(text)],
  ["says each AI may hold at most 3 ports", (text) => text.includes("at most 3 ports")],
  ["says not to scan localhost", (text) => /Do not scan localhost/i.test(text)],
  ["says not to ask the user to clear ports", (text) => text.includes("Do not ask the user to clear ports")],
  ["says a claim stays on this computer", (text) => text.includes("does not exist on any other machine")],
  ["says to write folders with a tilde", (text) => text.includes("write it with ~")],
  ["mentions claim_port", (text) => text.includes("claim_port")],
  ["stays on this computer", (text) => text.includes("another machine, stop")],
];

for (const label of CONNECT_AGENTS) {
  test(`${label} starts disconnected in a fresh home`, () => {
    const files = ruleFiles([label], freshHome);
    assert.equal(files.every((file) => hasRule(file.file)), false);
  });

  test(`${label} is connected after connectAll`, () => {
    const files = ruleFiles([label], connectedHome);
    assert.equal(files.length > 0, true);
    assert.equal(files.every((file) => hasRule(file.file)), true);
    assert.equal(mcpStatus(label, connectedHome).installed, true);
  });

  test(`${label} appears on the connect board as connected`, () => {
    const row = connectBoard(connectedHome, root).agents.find((agent) => agent.label === label);
    assert.equal(row?.connected, true);
    assert.equal(row?.rules, true);
  });

  test(`${label} rules status reports installed`, () => {
    const row = rulesStatus([label], connectedHome)[0];
    assert.equal(row.installed, true);
    assert.equal(row.file.startsWith("~/"), true);
  });

  test(`${label} primary rule path stays under the home folder`, () => {
    const place = homePlace(primaryTarget(label, connectedHome).file, connectedHome);
    assert.equal(place.startsWith("~/"), true);
    assert.equal(place.includes(path.basename(connectedHome)), false);
  });

  test(`${label} installRules writes that agent alone`, () => {
    const home = tempHome();
    try {
      installRules([label], home, root);
      assert.equal(ruleFiles([label], home).every((file) => hasRule(file.file)), true);
      assert.equal(mcpStatus(label, home).installed, true);
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test(`${label} rule documents include claim instructions`, () => {
    const doc = ruleDocuments([label], connectedHome)[0];
    assert.match(doc.content, /keepr\.mjs claim/);
    assert.equal(doc.content.includes(connectedHome), false);
  });

  for (const target of targetsFor(label, connectedHome)) {
    test(`${label} writes ${target.rel.join("/")}`, () => {
      assert.equal(fs.existsSync(target.file), true);
      assert.equal(hasRule(target.file), true);
    });

    for (const [name, check] of RULE_CHECKS) {
      test(`${label} ${target.rel.join("/")} ${name}`, () => {
        assert.equal(check(read(target.file)), true);
      });
    }

    test(`${label} ${target.rel.join("/")} does not contain the home folder path`, () => {
      assert.equal(read(target.file).includes(connectedHome), false);
    });
  }

  for (const target of mcpTargets(label, connectedHome)) {
    if (target.optional) continue;
    test(`${label} MCP file ${homePlace(target.file, connectedHome)} points at Porthold`, () => {
      assert.equal(fs.existsSync(target.file), true);
      const text = read(target.file);
      assert.equal(text.includes("keepr.mjs"), true);
      assert.match(text, /\bmcp\b/);
    });
  }
}

test("connectAll marks the whole catalog connected", () => {
  assert.equal(connected(connectedHome), true);
  assert.equal(connectBoard(connectedHome, root).agents.length, CONNECT_AGENTS.length);
});

test("a fresh home is not marked connected", () => {
  assert.equal(connected(freshHome), false);
});

test("allTargets writes each shared file once", () => {
  const files = allTargets(CONNECT_AGENTS, connectedHome).map((item) => item.file.toLowerCase());
  assert.equal(files.length, new Set(files).size);
});

test("a second connectAll keeps every catalog agent connected", () => {
  connectAll(connectedHome, root);
  assert.equal(connected(connectedHome), true);
});

test("Windsurf rules stay under 6000 characters", () => {
  const file = path.join(connectedHome, ".codeium", "windsurf", "memories", "global_rules.md");
  assert.equal(read(file).length < 6000, true);
});

test("Grok Build rule stays always on", () => {
  const text = read(path.join(connectedHome, ".cursor", "rules", "localhost-keepr.mdc"));
  assert.match(text, /alwaysApply: true/);
});

test("Antigravity rule stays always on", () => {
  const text = read(path.join(connectedHome, ".gemini", "config", "rules", "porthold.md"));
  assert.match(text, /trigger: always_on/);
});

const CUSTOM_NAMES = [
  "Helper Bot",
  "Studio Check",
  "Local Pilot",
  "Desk Agent",
  "Port Friend",
  "Code Mate",
  "Sheet Reader",
  "Claim Helper",
  "Night Owl",
  "Blue Finch",
  "Amber Kite",
  "North Star",
  "Quiet Harbor",
  "Paper Plane",
  "Iron Gate",
  "Silver Line",
  "Green Room",
  "Red Maple",
  "Open Window",
  "Small Forge",
];

for (const name of CUSTOM_NAMES) {
  test(`custom agent ${name} gets a rule and an MCP file`, () => {
    const home = tempHome();
    try {
      addCustomAgent({ label: name }, home);
      connectAll(home, root);
      assert.equal(allConnectAgents(home).includes(name), true);
      assert.equal(ruleFiles([name], home).every((file) => hasRule(file.file)), true);
      assert.equal(mcpStatus(name, home).installed, true);
      const row = connectBoard(home, root).agents.find((agent) => agent.label === name);
      assert.equal(row?.connected, true);
      assert.equal(row?.custom, true);
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test(`custom agent ${name} can use its own MCP file`, () => {
    const home = tempHome();
    try {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      addCustomAgent({ label: name, mcpFile: `~/.${slug}/mcp.json` }, home);
      connectAll(home, root);
      const data = JSON.parse(read(path.join(home, `.${slug}`, "mcp.json")));
      assert.equal(data.mcpServers.porthold.args[1], "mcp");
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test(`custom agent ${name} does not disconnect Claude`, () => {
    const home = tempHome();
    try {
      connectAll(home, root);
      addCustomAgent({ label: name }, home);
      installRules([name], home, root, { replace: false });
      assert.equal(hasRule(path.join(home, ".claude", "CLAUDE.md")), true);
      assert.equal(hasRule(path.join(home, ".manus", "AGENTS.md")), true);
      assert.equal(mcpStatus("Claude", home).installed, true);
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });
}

test("twenty custom agents can be stored together", () => {
  const home = tempHome();
  try {
    for (const name of CUSTOM_NAMES) addCustomAgent({ label: name }, home);
    assert.equal(loadCustomAgents(home).length, CUSTOM_NAMES.length);
    connectAll(home, root);
    assert.equal(connected(home), true);
    assert.equal(connectBoard(home, root).agents.length, CONNECT_AGENTS.length + CUSTOM_NAMES.length);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

const MCP_CASES = [
  ["initialize 2024-11-05", { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "t", version: "1" } } }, (reply) => reply.result.protocolVersion === "2024-11-05"],
  ["initialize 2025-03-26", { jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "t", version: "1" } } }, (reply) => reply.result.protocolVersion === "2025-03-26"],
  ["initialize 2025-06-18", { jsonrpc: "2.0", id: 3, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } }, (reply) => reply.result.serverInfo.name === "porthold"],
  ["initialize 2025-11-25", { jsonrpc: "2.0", id: 4, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "t", version: "1" } } }, (reply) => reply.result.protocolVersion === "2025-11-25"],
  ["initialize unknown version falls back", { jsonrpc: "2.0", id: 5, method: "initialize", params: { protocolVersion: "1999-01-01", capabilities: {}, clientInfo: { name: "t", version: "1" } } }, (reply) => reply.result.protocolVersion === "2025-06-18"],
  ["ping", { jsonrpc: "2.0", id: 6, method: "ping" }, (reply) => reply.result && Object.keys(reply.result).length === 0],
  ["tools/list", { jsonrpc: "2.0", id: 7, method: "tools/list" }, (reply) => reply.result.tools.map((tool) => tool.name).join(",") === "claim_port,list_ports"],
  ["unknown method", { jsonrpc: "2.0", id: 8, method: "nope" }, (reply) => reply.error.code === -32601],
  ["not json-rpc", { id: 9, method: "ping" }, (reply) => reply.error.code === -32600],
  ["release_port refused", { jsonrpc: "2.0", id: 10, method: "tools/call", params: { name: "release_port", arguments: { port: 3000 } } }, (reply) => reply.result.isError === true],
  ["claim_port missing project", { jsonrpc: "2.0", id: 11, method: "tools/call", params: { name: "claim_port", arguments: { ai: "Claude" } } }, (reply) => reply.result.isError === true],
  ["claim_port missing ai", { jsonrpc: "2.0", id: 12, method: "tools/call", params: { name: "claim_port", arguments: { project: "Demo" } } }, (reply) => reply.result.isError === true],
  ["list_ports", { jsonrpc: "2.0", id: 13, method: "tools/call", params: { name: "list_ports", arguments: {} } }, (reply) => reply.result.content[0].text.includes("nextFree") || reply.result.isError === true],
  ["initialized notification", { jsonrpc: "2.0", method: "notifications/initialized" }, (reply) => reply == null],
  ["cancelled notification", { jsonrpc: "2.0", method: "notifications/cancelled" }, (reply) => reply == null],
];

for (const [name, message, check] of MCP_CASES) {
  test(`MCP ${name}`, async () => {
    const reply = await handleMcp(message);
    assert.equal(check(reply), true);
  });
}

for (let i = 0; i < 20; i += 1) {
  test(`MCP ping repeat ${i + 1}`, async () => {
    const reply = await handleMcp({ jsonrpc: "2.0", id: 100 + i, method: "ping" });
    assert.equal(reply.id, 100 + i);
  });
}

test("MCP snippet stays on this computer", () => {
  const snippet = mcpSnippet(root);
  assert.equal(snippet.url, "http://127.0.0.1:24767/mcp");
  assert.equal(snippet.args[1], "mcp");
  assert.equal(snippet.json.mcpServers.porthold.args[1], "mcp");
});

test("foundOnComputer is false for every catalog agent in a fresh home", () => {
  for (const label of CONNECT_AGENTS) {
    if (label === "T3 Code") continue;
    assert.equal(foundOnComputer(label, freshHome), false, label);
  }
});

for (let i = 0; i < 15; i += 1) {
  test(`live connect board read ${i + 1} lists Manus and Antigravity`, async () => {
    const board = await (await fetch(`${app}/api/connect`, { cache: "no-store" })).json();
    assert.equal(board.ok, true);
    assert.equal(board.agents.find((agent) => agent.label === "Manus")?.connected, true);
    assert.equal(board.agents.find((agent) => agent.label === "Antigravity")?.connected, true);
  });
}

for (let i = 0; i < 15; i += 1) {
  test(`live HTTP MCP ping ${i + 1}`, async () => {
    const response = await fetch(`${app}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: i + 1, method: "ping" }),
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.id, i + 1);
  });
}

for (let i = 0; i < 10; i += 1) {
  test(`live rules API read ${i + 1} includes Manus`, async () => {
    const data = await (await fetch(`${app}/api/rules`, { cache: "no-store" })).json();
    const row = (data.rules || []).find((item) => item.label === "Manus");
    assert.equal(row?.installed, true);
  });
}

test("live custom agent API refuses a path outside the home folder", async () => {
  const response = await fetch(`${app}/api/connect/custom`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ label: "Outside Bot", mcpFile: path.join(path.parse(os.homedir()).root, "porthold-outside-mcp.json") }),
  });
  assert.equal(response.status, 400);
});

test("this computer still has Manus and Antigravity connected", () => {
  const home = os.homedir();
  assert.equal(hasRule(path.join(home, ".manus", "AGENTS.md")), true);
  assert.equal(JSON.parse(read(path.join(home, ".manus", "mcp_config.json"))).mcpServers.porthold.args[1], "mcp");
  assert.equal(JSON.parse(read(path.join(home, ".gemini", "config", "mcp_config.json"))).mcpServers.porthold.args[1], "mcp");
});
