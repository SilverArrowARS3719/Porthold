import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { CONNECT_AGENTS } from "../lib/connect.js";
import { addCustomAgent, allConnectAgents, loadCustomAgents } from "../lib/custom-agents.js";
import { mcpSnippet, mcpStatus } from "../lib/mcp-config.js";
import { connectAll, connectBoard, connected, installRules } from "../lib/rules.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function tempHome() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "porthold-custom-"));
}

function withHome(run) {
  const home = tempHome();
  try {
    return run(home);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function hasRule(file) {
  const text = read(file);
  return text.includes("Porthold") && text.includes("keepr.mjs");
}

test("the catalog includes Manus and Antigravity", () => {
  assert.equal(CONNECT_AGENTS.includes("Manus"), true);
  assert.equal(CONNECT_AGENTS.includes("Antigravity"), true);
});

test("connect writes Manus rules and MCP files", () => {
  withHome((home) => {
    connectAll(home, root);
    assert.equal(hasRule(path.join(home, ".manus", "AGENTS.md")), true);
    assert.equal(hasRule(path.join(home, ".porthold", "agents", "manus.md")), true);
    const manus = JSON.parse(read(path.join(home, ".manus", "mcp_config.json")));
    const config = JSON.parse(read(path.join(home, ".config", "manus", "mcp_config.json")));
    assert.equal(manus.mcpServers.porthold.args[1], "mcp");
    assert.equal(config.mcpServers.porthold.args[1], "mcp");
    assert.equal(mcpStatus("Manus", home).installed, true);
  });
});

test("connect still writes the Antigravity MCP file", () => {
  withHome((home) => {
    connectAll(home, root);
    const data = JSON.parse(read(path.join(home, ".gemini", "config", "mcp_config.json")));
    assert.equal(data.mcpServers.porthold.args[1], "mcp");
    assert.equal(mcpStatus("Antigravity", home).installed, true);
  });
});

test("a custom coding agent gets a rule and an MCP file", () => {
  withHome((home) => {
    addCustomAgent({ label: "Helper Bot" }, home);
    connectAll(home, root);
    assert.equal(allConnectAgents(home).includes("Helper Bot"), true);
    assert.equal(hasRule(path.join(home, ".porthold", "agents", "helper-bot.md")), true);
    const data = JSON.parse(read(path.join(home, ".porthold", "mcp", "helper-bot.json")));
    assert.equal(data.mcpServers.porthold.args[1], "mcp");
    assert.equal(mcpStatus("Helper Bot", home).installed, true);
    assert.equal(connected(home), true);
  });
});

test("a custom MCP file path is written for that agent", () => {
  withHome((home) => {
    addCustomAgent({ label: "Studio Bot", mcpFile: "~/.studio/mcp.json" }, home);
    connectAll(home, root);
    const data = JSON.parse(read(path.join(home, ".studio", "mcp.json")));
    assert.equal(data.mcpServers.porthold.args[1], "mcp");
    assert.equal(loadCustomAgents(home)[0].mcpFile, "~/.studio/mcp.json");
  });
});

test("a custom MCP file outside the home folder is refused", () => {
  withHome((home) => {
    assert.throws(() => addCustomAgent({ label: "Outside Bot", mcpFile: path.join(os.tmpdir(), "outside-mcp.json") }, home), /home folder/);
  });
});

test("the connect board includes Manus and a custom agent", () => {
  withHome((home) => {
    addCustomAgent({ label: "Helper Bot" }, home);
    connectAll(home, root);
    const board = connectBoard(home, root);
    const labels = board.agents.map((agent) => agent.label);
    assert.equal(labels.includes("Manus"), true);
    assert.equal(labels.includes("Antigravity"), true);
    assert.equal(labels.includes("Helper Bot"), true);
    assert.equal(board.agents.find((agent) => agent.label === "Helper Bot").custom, true);
    assert.equal(board.snippet.url, "http://127.0.0.1:24767/mcp");
    assert.equal(board.snippet.json.mcpServers.porthold.args[1], "mcp");
  });
});

test("the MCP snippet stays on this computer", () => {
  const snippet = mcpSnippet(root);
  assert.equal(snippet.url.startsWith("http://127.0.0.1:"), true);
  assert.equal(snippet.args[1], "mcp");
});

test("the connect sheet can add a custom agent and copy MCP JSON", () => {
  const page = read(path.join(root, "public", "index.html"));
  const script = read(path.join(root, "public", "app.js"));
  assert.match(page, /Add agent/);
  assert.match(page, /Manus/);
  assert.match(page, /Copy JSON/);
  assert.match(script, /\/api\/connect\/custom/);
});

test("the server accepts custom agents and a local MCP address", () => {
  const text = read(path.join(root, "server.js"));
  assert.match(text, /\/api\/connect\/custom/);
  assert.match(text, /replace: false/);
  assert.match(text, /\/mcp/);
  assert.match(text, /handleMcp/);
});

test("adding one custom agent does not remove the other AI rules", () => {
  withHome((home) => {
    connectAll(home, root);
    addCustomAgent({ label: "Studio Check", mcpFile: "~/.studio-check/mcp.json" }, home);
    installRules(["Studio Check"], home, root, { replace: false });
    assert.equal(hasRule(path.join(home, ".claude", "CLAUDE.md")), true);
    assert.equal(hasRule(path.join(home, ".cursor", "rules", "localhost-keepr.mdc")), true);
    assert.equal(hasRule(path.join(home, ".gemini", "config", "rules", "porthold.md")), true);
    assert.equal(hasRule(path.join(home, ".manus", "AGENTS.md")), true);
  });
});
