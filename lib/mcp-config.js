import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CONNECT_AGENTS } from "./connect.js";
import { PORTHOLD_PORT } from "./constants.js";
import { customMcpFile, expandHome, insideHome } from "./custom-agents.js";

const SERVER = "porthold";

export function defaultAppFolder() {
  return path.dirname(path.dirname(fileURLToPath(import.meta.url)));
}

export function mcpRuntime(folder = defaultAppFolder()) {
  const bundled = process.platform === "win32" ? path.join(folder, "node.exe") : path.join(folder, "node");
  const command = fs.existsSync(bundled) ? bundled : process.execPath;
  return { command, args: [path.join(folder, "keepr.mjs"), "mcp"], folder };
}

function roaming(home) {
  if (path.resolve(home) === path.resolve(os.homedir()) && process.env.APPDATA) return process.env.APPDATA;
  if (process.platform === "win32") return path.join(home, "AppData", "Roaming");
  if (process.platform === "darwin") return path.join(home, "Library", "Application Support");
  return path.join(home, ".config");
}

function exists(file) {
  try {
    return fs.existsSync(file);
  } catch {
    return false;
  }
}

function readText(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

function readJson(file) {
  const text = readText(file).trim();
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function stdioEntry(runtime, extra = {}) {
  return { type: "stdio", command: runtime.command, args: runtime.args, ...extra };
}

function commandEntry(runtime, extra = {}) {
  return { command: runtime.command, args: runtime.args, ...extra };
}

function pointsAtPorthold(entry) {
  if (!entry || typeof entry !== "object") return false;
  const bits = [entry.command, ...(Array.isArray(entry.args) ? entry.args : []), ...(Array.isArray(entry.command) ? entry.command : [])]
    .filter(Boolean)
    .join(" ");
  return /keepr\.mjs/i.test(bits) && /\bmcp\b/.test(bits);
}

function mergeServers(file, key, entry) {
  const current = readJson(file);
  if (current == null) return { ok: false, file, error: "That MCP file is not valid JSON." };
  const servers = current[key] && typeof current[key] === "object" && !Array.isArray(current[key]) ? current[key] : {};
  servers[SERVER] = entry;
  current[key] = servers;
  writeJson(file, current);
  return { ok: true, file };
}

function mergeOpenCode(file, runtime) {
  const current = readJson(file);
  if (current == null) return { ok: false, file, error: "That MCP file is not valid JSON." };
  const command = [runtime.command, ...runtime.args];
  if (current.mcp && current.mcp.servers && typeof current.mcp.servers === "object") {
    current.mcp.servers[SERVER] = { type: "local", command };
  } else if (current.mcp && typeof current.mcp === "object" && !current.mcp.servers) {
    current.mcp[SERVER] = { type: "local", command, enabled: true };
  } else {
    current.mcp = { servers: { [SERVER]: { type: "local", command } } };
  }
  writeJson(file, current);
  return { ok: true, file };
}

function tomlEscape(value) {
  return String(value).replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

function mergeToml(file, runtime) {
  const block = [
    `[mcp_servers.${SERVER}]`,
    `command = "${tomlEscape(runtime.command)}"`,
    `args = ["${tomlEscape(runtime.args[0])}", "mcp"]`,
    "",
  ].join("\n");
  let current = readText(file);
  const pattern = /\[mcp_servers\.porthold\][\s\S]*?(?=\n\[|\s*$)/;
  const next = pattern.test(current) ? current.replace(pattern, block.trimEnd()) : `${current.trim() ? `${current.trimEnd()}\n\n` : ""}${block}`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, next.endsWith("\n") ? next : `${next}\n`, "utf8");
  return { ok: true, file };
}

function jsonReady(file, key) {
  const current = readJson(file);
  return Boolean(current && pointsAtPorthold(current[key]?.[SERVER]));
}

function tomlReady(file) {
  const text = readText(file);
  return text.includes("[mcp_servers.porthold]") && text.includes("keepr.mjs") && /\bmcp\b/.test(text);
}

function openCodeReady(file) {
  const current = readJson(file);
  if (!current?.mcp) return false;
  return pointsAtPorthold(current.mcp.servers?.[SERVER]) || pointsAtPorthold(current.mcp[SERVER]);
}

function continueReady(file) {
  const current = readJson(file);
  return Boolean(current && pointsAtPorthold(current));
}

export function mcpTargets(label, home = os.homedir()) {
  const root = home || os.homedir();
  const app = roaming(root);
  const vscode = path.join(app, "Code", "User", "mcp.json");
  const claudeDesktop = path.join(app, "Claude", "claude_desktop_config.json");
  const clineExt = path.join(app, "Code", "User", "globalStorage", "saoudrizwan.claude-dev", "settings", "cline_mcp_settings.json");
  const rooExt = path.join(app, "Code", "User", "globalStorage", "rooveterinaryinc.roo-cline", "settings", "mcp_settings.json");

  const table = {
    "Grok Build": [{ file: path.join(root, ".cursor", "mcp.json"), kind: "mcpServers", entry: "stdio" }],
    Cursor: [{ file: path.join(root, ".cursor", "mcp.json"), kind: "mcpServers", entry: "stdio" }],
    Claude: [
      { file: path.join(root, ".claude.json"), kind: "mcpServers", entry: "stdio" },
      { file: claudeDesktop, kind: "mcpServers", entry: "command", optional: true },
    ],
    Codex: [{ file: path.join(root, ".codex", "config.toml"), kind: "toml" }],
    ChatGPT: [{ file: path.join(root, ".codex", "config.toml"), kind: "toml" }],
    Antigravity: [{ file: path.join(root, ".gemini", "config", "mcp_config.json"), kind: "mcpServers", entry: "command" }],
    Gemini: [{ file: path.join(root, ".gemini", "settings.json"), kind: "mcpServers", entry: "command" }],
    Windsurf: [{ file: path.join(root, ".codeium", "windsurf", "mcp_config.json"), kind: "mcpServers", entry: "command" }],
    OpenCode: [{ file: path.join(root, ".config", "opencode", "opencode.json"), kind: "opencode" }],
    Cline: [
      { file: path.join(root, ".cline", "data", "settings", "cline_mcp_settings.json"), kind: "mcpServers", entry: "cline" },
      { file: clineExt, kind: "mcpServers", entry: "cline", optional: true },
    ],
    "Roo Code": [
      { file: path.join(root, ".roo", "mcp.json"), kind: "mcpServers", entry: "cline" },
      { file: rooExt, kind: "mcpServers", entry: "cline", optional: true },
    ],
    Continue: [{ file: path.join(root, ".continue", "mcpServers", "porthold.json"), kind: "continue" }],
    Manus: [
      { file: path.join(root, ".manus", "mcp_config.json"), kind: "mcpServers", entry: "command" },
      { file: path.join(root, ".config", "manus", "mcp_config.json"), kind: "mcpServers", entry: "command" },
      { file: path.join(app, "Manus", "mcp_config.json"), kind: "mcpServers", entry: "command", optional: true },
    ],
    "T3 Code": [],
    Ghostty: [],
  };
  const known = (table[label] || []).map((item) => ({ ...item, label }));
  const custom = customMcpFile(label, root);
  if (custom && insideHome(custom.file, root) && !known.some((item) => item.file.toLowerCase() === custom.file.toLowerCase())) {
    known.push({ file: custom.file, kind: custom.kind === "servers" ? "servers" : custom.kind === "toml" ? "toml" : custom.kind === "opencode" ? "opencode" : "mcpServers", entry: "command", label });
  }
  return known;
}

export function mcpSnippet(folder = defaultAppFolder()) {
  const runtime = mcpRuntime(folder);
  return {
    url: `http://127.0.0.1:${PORTHOLD_PORT}/mcp`,
    command: runtime.command,
    args: runtime.args,
    json: {
      mcpServers: {
        porthold: {
          command: runtime.command,
          args: runtime.args,
        },
      },
    },
  };
}

function entryFor(target, runtime) {
  if (target.entry === "stdio") return stdioEntry(runtime);
  if (target.entry === "cline") return commandEntry(runtime, { disabled: false, autoApprove: ["claim_port", "list_ports"] });
  return commandEntry(runtime);
}

function shouldWrite(target) {
  if (!target.optional) return true;
  return exists(path.dirname(target.file)) || exists(target.file);
}

export function writeMcp(agents, home = os.homedir(), folder = defaultAppFolder()) {
  const runtime = mcpRuntime(folder);
  const wanted = Array.isArray(agents) && agents.length ? agents : CONNECT_AGENTS;
  const seen = new Set();
  const written = [];
  for (const label of wanted) {
    for (const target of mcpTargets(label, home)) {
      const key = target.file.toLowerCase();
      if (seen.has(key) || !shouldWrite(target)) continue;
      seen.add(key);
      let result;
      if (target.kind === "toml") result = mergeToml(target.file, runtime);
      else if (target.kind === "opencode") result = mergeOpenCode(target.file, runtime);
      else if (target.kind === "continue") {
        writeJson(target.file, { name: SERVER, command: runtime.command, args: runtime.args });
        result = { ok: true, file: target.file };
      } else result = mergeServers(target.file, target.kind, entryFor(target, runtime));
      written.push({ label, file: target.file, ok: result.ok !== false, error: result.error || "" });
    }
  }
  if (exists(path.dirname(vscodePath(home))) || exists(vscodePath(home))) {
    const file = vscodePath(home);
    const result = mergeServers(file, "servers", stdioEntry(runtime));
    written.push({ label: "VS Code", file, ok: result.ok !== false, error: result.error || "" });
  }
  return written;
}

function vscodePath(home) {
  return path.join(roaming(home), "Code", "User", "mcp.json");
}

export function mcpStatus(label, home = os.homedir()) {
  const targets = mcpTargets(label, home).filter((target) => shouldWrite(target) || !target.optional);
  if (!targets.length) return { needed: false, installed: true, files: [] };
  const files = targets.map((target) => {
    let installed = false;
    if (target.kind === "toml") installed = tomlReady(target.file);
    else if (target.kind === "opencode") installed = openCodeReady(target.file);
    else if (target.kind === "continue") installed = continueReady(target.file);
    else installed = jsonReady(target.file, target.kind);
    return { file: target.file, installed };
  });
  return { needed: true, installed: files.every((item) => item.installed), files };
}

export function foundOnComputer(label, home = os.homedir()) {
  const root = home || os.homedir();
  const app = roaming(root);
  const marks = {
    "Grok Build": [path.join(root, ".cursor"), path.join(app, "Cursor")],
    Cursor: [path.join(root, ".cursor"), path.join(app, "Cursor")],
    Claude: [path.join(root, ".claude"), path.join(root, ".claude.json"), path.join(app, "Claude")],
    Codex: [path.join(root, ".codex")],
    ChatGPT: [path.join(root, ".codex"), path.join(app, "ChatGPT")],
    "T3 Code": [path.join(root, ".t3"), path.join(app, "T3 Code"), path.join(root, ".agents")],
    Ghostty: [path.join(root, ".config", "ghostty"), path.join(app, "Ghostty")],
    Antigravity: [path.join(root, ".gemini", "antigravity"), path.join(root, ".gemini", "config"), path.join(app, "Antigravity")],
    Gemini: [path.join(root, ".gemini")],
    Windsurf: [path.join(root, ".codeium", "windsurf"), path.join(app, "Windsurf")],
    OpenCode: [path.join(root, ".config", "opencode")],
    Cline: [path.join(root, ".cline"), path.join(root, "Documents", "Cline")],
    "Roo Code": [path.join(root, ".roo")],
    Continue: [path.join(root, ".continue")],
    Manus: [path.join(root, ".manus"), path.join(root, ".config", "manus"), path.join(app, "Manus")],
  };
  if ((marks[label] || []).some((item) => exists(item))) return true;
  const custom = customMcpFile(label, root);
  return Boolean(custom && exists(path.dirname(custom.file)));
}

export function safeCustomMcpFile(file, home = os.homedir()) {
  const resolved = expandHome(file, home);
  if (!resolved) return "";
  if (!insideHome(resolved, home)) throw new Error("Keep the MCP file inside this computer's home folder.");
  return resolved;
}
