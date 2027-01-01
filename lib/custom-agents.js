import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { CONNECT_AGENTS } from "./connect.js";
import { normalizeAgent } from "./agents.js";

function storeFile(home) {
  return path.join(home || os.homedir(), ".local-host-keepr", "custom-agents.json");
}

function slug(label) {
  return String(label || "agent")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "agent";
}

export function expandHome(file, home = os.homedir()) {
  const raw = String(file || "").trim();
  if (!raw) return "";
  if (raw === "~") return home;
  if (raw.startsWith("~/") || raw.startsWith("~\\")) return path.join(home, raw.slice(2));
  return path.resolve(raw);
}

export function insideHome(file, home = os.homedir()) {
  const root = path.resolve(home);
  const next = path.resolve(file);
  return next === root || next.toLowerCase().startsWith(root.toLowerCase() + path.sep);
}

export function loadCustomAgents(home = os.homedir()) {
  try {
    const parsed = JSON.parse(fs.readFileSync(storeFile(home), "utf8"));
    const rows = Array.isArray(parsed.agents) ? parsed.agents : [];
    return rows
      .map((row) => ({
        label: normalizeAgent(row.label),
        mcpFile: String(row.mcpFile || "").trim(),
        kind: String(row.kind || "mcpServers").trim() || "mcpServers",
      }))
      .filter((row) => row.label);
  } catch {
    return [];
  }
}

export function saveCustomAgents(agents, home = os.homedir()) {
  const next = [];
  for (const row of agents || []) {
    const label = normalizeAgent(row.label);
    if (!label || next.some((item) => item.label === label)) continue;
    next.push({
      label,
      mcpFile: String(row.mcpFile || "").trim(),
      kind: String(row.kind || "mcpServers").trim() || "mcpServers",
    });
  }
  fs.mkdirSync(path.dirname(storeFile(home)), { recursive: true });
  fs.writeFileSync(storeFile(home), `${JSON.stringify({ agents: next }, null, 2)}\n`, "utf8");
  return next;
}

export function addCustomAgent(input, home = os.homedir()) {
  const label = normalizeAgent(input.label);
  if (!label) throw new Error("Name the coding agent.");
  const mcpFile = String(input.mcpFile || "").trim();
  if (mcpFile) {
    const resolved = expandHome(mcpFile, home);
    if (!insideHome(resolved, home)) throw new Error("Keep the MCP file inside this computer's home folder.");
  }
  const current = loadCustomAgents(home).filter((row) => row.label !== label);
  if (!CONNECT_AGENTS.includes(label) || mcpFile) {
    current.push({
      label,
      mcpFile,
      kind: String(input.kind || "mcpServers").trim() || "mcpServers",
    });
  }
  return saveCustomAgents(current, home);
}

export function customMcpFile(label, home = os.homedir()) {
  const row = loadCustomAgents(home).find((item) => item.label === label);
  if (row?.mcpFile) return { file: expandHome(row.mcpFile, home), kind: row.kind || "mcpServers" };
  if (CONNECT_AGENTS.includes(label)) return null;
  return {
    file: path.join(home, ".porthold", "mcp", `${slug(label)}.json`),
    kind: "mcpServers",
  };
}

export function allConnectAgents(home = os.homedir()) {
  const names = [...CONNECT_AGENTS];
  for (const row of loadCustomAgents(home)) {
    if (!names.includes(row.label)) names.push(row.label);
  }
  return names;
}
