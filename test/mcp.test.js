import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { CONNECT_AGENTS } from "../lib/connect.js";
import { handleMcp } from "../lib/mcp.js";
import { foundOnComputer, mcpRuntime, mcpStatus, mcpTargets, writeMcp } from "../lib/mcp-config.js";
import { connectAll, connectBoard, connectSeen, connected, markConnectSeen } from "../lib/rules.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function tempHome() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "porthold-mcp-"));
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

test("MCP initialize answers with the Porthold server name", async () => {
  const reply = await handleMcp({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } },
  });
  assert.equal(reply.result.serverInfo.name, "porthold");
  assert.equal(reply.result.protocolVersion, "2025-06-18");
  assert.equal(Boolean(reply.result.capabilities.tools), true);
});

test("MCP tools/list offers claim_port and list_ports", async () => {
  const reply = await handleMcp({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const names = reply.result.tools.map((tool) => tool.name);
  assert.deepEqual(names, ["claim_port", "list_ports"]);
  assert.equal(names.includes("release_port"), false);
});

test("MCP does not offer a tool that clears a logged port", async () => {
  const reply = await handleMcp({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: { name: "release_port", arguments: { port: 3000 } },
  });
  assert.equal(reply.result.isError, true);
});

test("MCP claim_port asks for an AI and a project", async () => {
  const reply = await handleMcp({ jsonrpc: "2.0", id: 4, method: "tools/list" });
  const claim = reply.result.tools.find((tool) => tool.name === "claim_port");
  assert.deepEqual(claim.inputSchema.required, ["ai", "project"]);
});

test("the MCP runtime points at keepr.mjs mcp", () => {
  const runtime = mcpRuntime(root);
  assert.equal(runtime.args[0], path.join(root, "keepr.mjs"));
  assert.equal(runtime.args[1], "mcp");
  assert.equal(fs.existsSync(runtime.command) || runtime.command === process.execPath, true);
});

test("connect writes Cursor MCP for Grok Build", () => {
  withHome((home) => {
    connectAll(home, root);
    const file = path.join(home, ".cursor", "mcp.json");
    const data = JSON.parse(read(file));
    assert.equal(data.mcpServers.porthold.args[1], "mcp");
    assert.match(data.mcpServers.porthold.args[0], /keepr\.mjs$/);
    assert.equal(mcpStatus("Grok Build", home).installed, true);
  });
});

test("connect writes Claude MCP into the user config", () => {
  withHome((home) => {
    connectAll(home, root);
    const data = JSON.parse(read(path.join(home, ".claude.json")));
    assert.equal(data.mcpServers.porthold.type, "stdio");
    assert.equal(mcpStatus("Claude", home).installed, true);
  });
});

test("connect keeps other Claude MCP servers already on disk", () => {
  withHome((home) => {
    fs.writeFileSync(path.join(home, ".claude.json"), JSON.stringify({ mcpServers: { other: { command: "echo" } }, keep: true }, null, 2));
    connectAll(home, root);
    const data = JSON.parse(read(path.join(home, ".claude.json")));
    assert.equal(data.keep, true);
    assert.equal(data.mcpServers.other.command, "echo");
    assert.equal(data.mcpServers.porthold.type, "stdio");
  });
});

test("connect writes Codex MCP as a TOML table", () => {
  withHome((home) => {
    connectAll(home, root);
    const text = read(path.join(home, ".codex", "config.toml"));
    assert.match(text, /\[mcp_servers\.porthold\]/);
    assert.match(text, /keepr\.mjs/);
    assert.equal(mcpStatus("Codex", home).installed, true);
    assert.equal(mcpStatus("ChatGPT", home).installed, true);
  });
});

test("connect keeps other Codex settings already in the TOML file", () => {
  withHome((home) => {
    const file = path.join(home, ".codex", "config.toml");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "model = \"gpt-5\"\n\n[mcp_servers.other]\ncommand = \"echo\"\n", "utf8");
    connectAll(home, root);
    const text = read(file);
    assert.match(text, /model = "gpt-5"/);
    assert.match(text, /\[mcp_servers\.other\]/);
    assert.match(text, /\[mcp_servers\.porthold\]/);
  });
});

test("connect writes Gemini, Antigravity, Windsurf, and OpenCode MCP", () => {
  withHome((home) => {
    connectAll(home, root);
    assert.equal(JSON.parse(read(path.join(home, ".gemini", "settings.json"))).mcpServers.porthold.command.length > 0, true);
    assert.equal(JSON.parse(read(path.join(home, ".gemini", "config", "mcp_config.json"))).mcpServers.porthold.args[1], "mcp");
    assert.equal(JSON.parse(read(path.join(home, ".codeium", "windsurf", "mcp_config.json"))).mcpServers.porthold.args[1], "mcp");
    const open = JSON.parse(read(path.join(home, ".config", "opencode", "opencode.json")));
    const command = open.mcp.servers?.porthold?.command || open.mcp.porthold?.command;
    assert.equal(command.at(-1), "mcp");
  });
});

test("connect writes Cline, Roo Code, and Continue MCP", () => {
  withHome((home) => {
    connectAll(home, root);
    assert.equal(JSON.parse(read(path.join(home, ".cline", "data", "settings", "cline_mcp_settings.json"))).mcpServers.porthold.args[1], "mcp");
    assert.equal(JSON.parse(read(path.join(home, ".roo", "mcp.json"))).mcpServers.porthold.args[1], "mcp");
    assert.equal(JSON.parse(read(path.join(home, ".continue", "mcpServers", "porthold.json"))).args[1], "mcp");
  });
});

test("a second MCP connect leaves one Porthold server in the Cursor file", () => {
  withHome((home) => {
    connectAll(home, root);
    connectAll(home, root);
    const data = JSON.parse(read(path.join(home, ".cursor", "mcp.json")));
    assert.deepEqual(Object.keys(data.mcpServers), ["porthold"]);
  });
});

test("Ghostty and T3 Code connect with rules and do not need their own MCP file", () => {
  withHome((home) => {
    connectAll(home, root);
    assert.equal(mcpStatus("Ghostty", home).needed, false);
    assert.equal(mcpStatus("T3 Code", home).needed, false);
    assert.equal(mcpTargets("Ghostty", home).length, 0);
  });
});

test("every catalog agent is marked connected after rules and MCP are written", () => {
  withHome((home) => {
    connectAll(home, root);
    assert.equal(connected(home), true);
    const board = connectBoard(home);
    assert.equal(board.agents.length, CONNECT_AGENTS.length);
    for (const agent of board.agents) {
      assert.equal(agent.connected, true, agent.label);
      assert.equal(agent.rules, true, agent.label);
    }
  });
});

test("a fresh home is not marked connected", () => {
  withHome((home) => {
    assert.equal(connected(home), false);
    assert.equal(connectBoard(home).seen, false);
    assert.equal(connectBoard(home).agents.every((agent) => agent.connected), false);
  });
});

test("the connect sheet can remember that the popup was finished", () => {
  withHome((home) => {
    assert.equal(connectSeen(home), false);
    markConnectSeen(home);
    assert.equal(connectSeen(home), true);
    assert.equal(connectBoard(home).seen, true);
  });
});

test("foundOnComputer sees a Cursor folder in that home", () => {
  withHome((home) => {
    fs.mkdirSync(path.join(home, ".cursor"), { recursive: true });
    assert.equal(foundOnComputer("Grok Build", home), true);
    assert.equal(foundOnComputer("Cursor", home), true);
    assert.equal(foundOnComputer("Claude", home), false);
  });
});

test("an invalid MCP JSON file is left alone", () => {
  withHome((home) => {
    const file = path.join(home, ".cursor", "mcp.json");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "{not json", "utf8");
    const written = writeMcp(["Cursor"], home, root);
    assert.equal(written.some((item) => item.ok === false), true);
    assert.equal(read(file), "{not json");
  });
});

test("the app page asks to connect the AIs", () => {
  const page = read(path.join(root, "public", "index.html"));
  const script = read(path.join(root, "public", "app.js"));
  assert.match(page, /Connect your AIs/);
  assert.match(page, /Connect AIs/);
  assert.match(script, /\/api\/connect/);
  assert.match(script, /showModal/);
});

test("the Mac sheet asks to connect the AIs", () => {
  const view = read(path.join(root, "mac", "Sources", "SheetView.swift"));
  const store = read(path.join(root, "mac", "Sources", "Store.swift"));
  assert.match(view, /Connect your AIs/);
  assert.match(view, /Connect AIs/);
  assert.match(store, /api\/connect/);
});

test("opening Porthold still connects the AIs, and the server can report that board", () => {
  const text = read(path.join(root, "server.js"));
  assert.match(text, /connectAll\(\)/);
  assert.match(text, /\/api\/connect/);
  assert.match(text, /connectBoard\(\)/);
});

test("keepr.mjs mcp speaks newline JSON-RPC", async () => {
  const child = spawn(process.execPath, [path.join(root, "keepr.mjs"), "mcp"], {
    cwd: root,
    stdio: ["pipe", "pipe", "pipe"],
  });
  const lines = [];
  let buffer = "";
  child.stdout.on("data", (chunk) => {
    buffer += chunk.toString("utf8");
    const parts = buffer.split("\n");
    buffer = parts.pop() || "";
    for (const part of parts) if (part.trim()) lines.push(JSON.parse(part));
  });
  const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
  send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1" } } });
  send({ jsonrpc: "2.0", method: "notifications/initialized" });
  send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const started = Date.now();
  while (lines.length < 2 && Date.now() - started < 4000) {
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  child.kill();
  assert.equal(lines[0].result.serverInfo.name, "porthold");
  assert.equal(lines[1].result.tools[0].name, "claim_port");
});

test("MCP rules still tell agents to claim a free port", () => {
  withHome((home) => {
    connectAll(home, root);
    const text = read(path.join(home, ".claude", "CLAUDE.md"));
    assert.match(text, /claim_port/);
    assert.match(text, /whatever free port/);
    assert.equal(read(path.join(home, ".codeium", "windsurf", "memories", "global_rules.md")).length < 6000, true);
  });
});
