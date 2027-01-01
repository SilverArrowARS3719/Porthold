import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { CONNECT_AGENTS } from "../lib/connect.js";
import { addCustomAgent, allConnectAgents, expandHome, insideHome, loadCustomAgents } from "../lib/custom-agents.js";
import { handleMcp } from "../lib/mcp.js";
import { foundOnComputer, mcpStatus, mcpTargets, writeMcp } from "../lib/mcp-config.js";
import { connectAll, connectBoard, connected, installRules } from "../lib/rules.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const app = "http://127.0.0.1:24767";

function tempHome() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "porthold-stress-"));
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

test("1 an empty custom agent name is refused", () => {
  withHome((home) => {
    assert.throws(() => addCustomAgent({ label: "   " }, home), /Name the coding agent/);
  });
});

test("2 a custom MCP path that walks out of the home folder is refused", () => {
  withHome((home) => {
    assert.throws(() => addCustomAgent({ label: "Escape Bot", mcpFile: "~/../../outside.json" }, home), /home folder/);
    assert.equal(insideHome(expandHome("~/../../outside.json", home), home), false);
  });
});

test("3 adding Manus by name does not create a duplicate catalog row", () => {
  withHome((home) => {
    addCustomAgent({ label: "manus studio" }, home);
    assert.equal(allConnectAgents(home).filter((name) => name === "Manus").length, 1);
    assert.equal(loadCustomAgents(home).length, 0);
  });
});

test("4 adding the same custom agent twice keeps one row", () => {
  withHome((home) => {
    addCustomAgent({ label: "Helper Bot" }, home);
    addCustomAgent({ label: "Helper Bot", mcpFile: "~/.helper/mcp.json" }, home);
    const rows = loadCustomAgents(home);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].mcpFile, "~/.helper/mcp.json");
  });
});

test("5 a custom agent can write a VS Code style servers file", () => {
  withHome((home) => {
    addCustomAgent({ label: "Code Bot", mcpFile: "~/.code-bot/mcp.json", kind: "servers" }, home);
    connectAll(home, root);
    const data = JSON.parse(read(path.join(home, ".code-bot", "mcp.json")));
    assert.equal(data.servers.porthold.args[1], "mcp");
    assert.equal(mcpStatus("Code Bot", home).installed, true);
  });
});

test("6 a custom agent can write a Codex style TOML file", () => {
  withHome((home) => {
    addCustomAgent({ label: "Toml Bot", mcpFile: "~/.toml-bot/config.toml", kind: "toml" }, home);
    connectAll(home, root);
    const text = read(path.join(home, ".toml-bot", "config.toml"));
    assert.match(text, /\[mcp_servers\.porthold\]/);
    assert.equal(mcpStatus("Toml Bot", home).installed, true);
  });
});

test("7 a custom agent can write an OpenCode style file", () => {
  withHome((home) => {
    addCustomAgent({ label: "Open Bot", mcpFile: "~/.open-bot/opencode.json", kind: "opencode" }, home);
    connectAll(home, root);
    const data = JSON.parse(read(path.join(home, ".open-bot", "opencode.json")));
    const command = data.mcp.servers?.porthold?.command || data.mcp.porthold?.command;
    assert.equal(command.at(-1), "mcp");
  });
});

test("8 an invalid custom MCP JSON file is left alone", () => {
  withHome((home) => {
    const file = path.join(home, ".broken", "mcp.json");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "{nope", "utf8");
    addCustomAgent({ label: "Broken Bot", mcpFile: "~/.broken/mcp.json" }, home);
    const written = writeMcp(["Broken Bot"], home, root);
    assert.equal(written.some((item) => item.ok === false), true);
    assert.equal(read(file), "{nope");
  });
});

test("9 connect keeps other Manus MCP servers already on disk", () => {
  withHome((home) => {
    const file = path.join(home, ".manus", "mcp_config.json");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ mcpServers: { other: { command: "echo" } }, keep: true }, null, 2));
    connectAll(home, root);
    const data = JSON.parse(read(file));
    assert.equal(data.keep, true);
    assert.equal(data.mcpServers.other.command, "echo");
    assert.equal(data.mcpServers.porthold.args[1], "mcp");
  });
});

test("10 connect keeps other Antigravity MCP servers already on disk", () => {
  withHome((home) => {
    const file = path.join(home, ".gemini", "config", "mcp_config.json");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ mcpServers: { sqlite: { command: "sqlite" } } }, null, 2));
    connectAll(home, root);
    const data = JSON.parse(read(file));
    assert.equal(data.mcpServers.sqlite.command, "sqlite");
    assert.equal(data.mcpServers.porthold.args[1], "mcp");
  });
});

test("11 Manus notes already on disk survive connect", () => {
  withHome((home) => {
    const file = path.join(home, ".manus", "AGENTS.md");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "Keep this Manus note.\n", "utf8");
    connectAll(home, root);
    const text = read(file);
    assert.match(text, /Keep this Manus note/);
    assert.equal(hasRule(file), true);
  });
});

test("12 ten connects leave one Porthold MCP entry for Manus and Antigravity", () => {
  withHome((home) => {
    for (let i = 0; i < 10; i += 1) connectAll(home, root);
    const manus = JSON.parse(read(path.join(home, ".manus", "mcp_config.json")));
    const anti = JSON.parse(read(path.join(home, ".gemini", "config", "mcp_config.json")));
    assert.deepEqual(Object.keys(manus.mcpServers), ["porthold"]);
    assert.deepEqual(Object.keys(anti.mcpServers), ["porthold"]);
    assert.equal(connected(home), true);
  });
});

test("13 Manus and Antigravity rule files do not contain the home folder path", () => {
  withHome((home) => {
    connectAll(home, root);
    for (const file of [
      path.join(home, ".manus", "AGENTS.md"),
      path.join(home, ".porthold", "agents", "manus.md"),
      path.join(home, ".gemini", "config", "rules", "porthold.md"),
    ]) {
      assert.equal(read(file).includes(home), false, file);
      assert.equal(hasRule(file), true, file);
    }
  });
});

test("14 foundOnComputer sees Manus and Antigravity folders", () => {
  withHome((home) => {
    fs.mkdirSync(path.join(home, ".manus"), { recursive: true });
    fs.mkdirSync(path.join(home, ".gemini", "antigravity"), { recursive: true });
    assert.equal(foundOnComputer("Manus", home), true);
    assert.equal(foundOnComputer("Antigravity", home), true);
    assert.equal(foundOnComputer("Ghostty", home), false);
  });
});

test("15 adding a custom agent after connect leaves Claude and Manus connected", () => {
  withHome((home) => {
    connectAll(home, root);
    addCustomAgent({ label: "Studio Check", mcpFile: "~/.studio-check/mcp.json" }, home);
    installRules(["Studio Check"], home, root, { replace: false });
    assert.equal(hasRule(path.join(home, ".claude", "CLAUDE.md")), true);
    assert.equal(hasRule(path.join(home, ".manus", "AGENTS.md")), true);
    assert.equal(mcpStatus("Claude", home).installed, true);
    assert.equal(mcpStatus("Manus", home).installed, true);
    assert.equal(mcpStatus("Studio Check", home).installed, true);
    const board = connectBoard(home, root);
    assert.equal(board.agents.find((agent) => agent.label === "Claude").connected, true);
    assert.equal(board.agents.find((agent) => agent.label === "Studio Check").connected, true);
  });
});

test("16 custom agent rule paths stay under the home folder", () => {
  withHome((home) => {
    addCustomAgent({ label: "Helper Bot" }, home);
    connectAll(home, root);
    const board = connectBoard(home, root);
    const helper = board.agents.find((agent) => agent.label === "Helper Bot");
    assert.equal(helper.files.every((file) => file.startsWith("~/")), true);
    assert.equal(helper.files.some((file) => file.includes(path.basename(home))), false);
  });
});

test("17 MCP ping answers and an unknown method is refused", async () => {
  const ping = await handleMcp({ jsonrpc: "2.0", id: 9, method: "ping" });
  assert.deepEqual(ping.result, {});
  const unknown = await handleMcp({ jsonrpc: "2.0", id: 10, method: "nope" });
  assert.equal(unknown.error.code, -32601);
});

test("18 MCP rejects a message that is not JSON-RPC", async () => {
  const reply = await handleMcp({ id: 1, method: "ping" });
  assert.equal(reply.error.code, -32600);
});

test("19 MCP initialize accepts older and newer protocol versions", async () => {
  for (const version of ["2024-11-05", "2025-03-26", "2025-11-25"]) {
    const reply = await handleMcp({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: version, capabilities: {}, clientInfo: { name: "stress", version: "1" } },
    });
    assert.equal(reply.result.protocolVersion, version);
  }
});

test("20 MCP claim_port without a project returns an error result", async () => {
  const reply = await handleMcp({
    jsonrpc: "2.0",
    id: 11,
    method: "tools/call",
    params: { name: "claim_port", arguments: { ai: "Claude" } },
  });
  assert.equal(reply.result.isError, true);
});

test("21 keepr.mjs mcp speaks Content-Length framing", async () => {
  const child = spawn(process.execPath, [path.join(root, "keepr.mjs"), "mcp"], {
    cwd: root,
    stdio: ["pipe", "pipe", "pipe"],
  });
  const chunks = [];
  child.stdout.on("data", (chunk) => chunks.push(chunk));
  const body = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "stress", version: "1" } },
  });
  child.stdin.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
  const started = Date.now();
  let text = "";
  while (!text.includes("porthold") && Date.now() - started < 4000) {
    await new Promise((resolve) => setTimeout(resolve, 40));
    text = Buffer.concat(chunks).toString("utf8");
  }
  child.kill();
  assert.match(text, /Content-Length:/);
  assert.match(text, /porthold/);
});

test("22 the live connect board lists Manus and Antigravity as connected", async () => {
  const response = await fetch(`${app}/api/connect`, { cache: "no-store" });
  const board = await response.json();
  assert.equal(response.status, 200);
  for (const label of ["Manus", "Antigravity"]) {
    const row = board.agents.find((agent) => agent.label === label);
    assert.equal(row?.connected, true, label);
  }
  assert.equal(board.snippet.url, "http://127.0.0.1:24767/mcp");
});

test("23 the live HTTP MCP endpoint initializes and lists tools", async () => {
  const init = await fetch(`${app}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "stress", version: "1" } },
    }),
  });
  const started = await init.json();
  assert.equal(started.result.serverInfo.name, "porthold");
  const list = await fetch(`${app}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
  });
  const tools = await list.json();
  assert.deepEqual(tools.result.tools.map((tool) => tool.name), ["claim_port", "list_ports"]);
});

test("24 the live HTTP MCP endpoint can list ports and refuses release_port", async () => {
  const listed = await fetch(`${app}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "list_ports", arguments: {} } }),
  });
  const payload = await listed.json();
  const data = JSON.parse(payload.result.content[0].text);
  assert.equal(data.ok, true);
  const blocked = await fetch(`${app}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "release_port", arguments: { port: 3000 } } }),
  });
  const refused = await blocked.json();
  assert.equal(refused.result.isError, true);
});

test("25 the live HTTP MCP endpoint accepts a batch and a notification", async () => {
  const batch = await fetch(`${app}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify([
      { jsonrpc: "2.0", id: 5, method: "ping" },
      { jsonrpc: "2.0", id: 6, method: "tools/list" },
    ]),
  });
  const answers = await batch.json();
  assert.equal(Array.isArray(answers), true);
  assert.equal(answers.length, 2);
  const note = await fetch(`${app}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
  });
  assert.equal(note.status, 202);
});

test("26 the live HTTP MCP endpoint rejects bad JSON", async () => {
  const response = await fetch(`${app}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{nope",
  });
  assert.equal(response.status, 400);
});

test("27 the live custom agent API refuses a path outside the home folder", async () => {
  const response = await fetch(`${app}/api/connect/custom`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ label: "Outside Bot", mcpFile: path.join(path.parse(os.homedir()).root, "porthold-outside-mcp.json") }),
  });
  const data = await response.json();
  assert.equal(response.status, 400);
  assert.equal(data.ok, false);
});

test("28 the live custom agent API refuses an empty name", async () => {
  const response = await fetch(`${app}/api/connect/custom`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ label: "  " }),
  });
  const data = await response.json();
  assert.equal(response.status, 400);
  assert.match(data.error, /Name the coding agent/);
});

test("29 this computer's Manus files contain the Porthold claim rule and MCP server", () => {
  const home = os.homedir();
  assert.equal(hasRule(path.join(home, ".manus", "AGENTS.md")), true);
  const data = JSON.parse(read(path.join(home, ".manus", "mcp_config.json")));
  assert.equal(data.mcpServers.porthold.args[1], "mcp");
});

test("30 this computer's Antigravity MCP file contains Porthold", () => {
  const data = JSON.parse(read(path.join(os.homedir(), ".gemini", "config", "mcp_config.json")));
  assert.equal(Boolean(data.mcpServers.porthold), true);
});

test("31 every catalog agent still has MCP targets or is rules-only", () => {
  withHome((home) => {
    for (const label of CONNECT_AGENTS) {
      const targets = mcpTargets(label, home);
      if (label === "T3 Code" || label === "Ghostty") assert.equal(targets.length, 0, label);
      else assert.equal(targets.length > 0, true, label);
    }
  });
});

test("32 the site server handles a locked or unreadable file without crashing", () => {
  const text = read(path.join(root, "site", "serve.mjs"));
  assert.match(text, /stream\.on\("error"/);
});

test("33 the connect dialog can scroll when the custom MCP form is open", () => {
  const css = read(path.join(root, "public", "styles.css"));
  assert.match(css, /#connect-dialog[\s\S]*overflow:\s*auto/);
});

test("34 five live connect board reads stay consistent", async () => {
  const seen = [];
  for (let i = 0; i < 5; i += 1) {
    const board = await (await fetch(`${app}/api/connect`, { cache: "no-store" })).json();
    seen.push(board.agents.map((agent) => `${agent.label}:${agent.connected}`).join("|"));
  }
  assert.equal(new Set(seen).size, 1);
  assert.equal(seen[0].includes("Manus:true"), true);
  assert.equal(seen[0].includes("Antigravity:true"), true);
});

test("35 the live rules API includes Manus", async () => {
  const data = await (await fetch(`${app}/api/rules`, { cache: "no-store" })).json();
  const row = (data.rules || []).find((item) => item.label === "Manus");
  assert.equal(row?.installed, true);
});
