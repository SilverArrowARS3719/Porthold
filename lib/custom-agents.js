import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { CONNECT_AGENTS } from "./connect.js";
import { normalizeAgent } from "./agents.js";

function storeFile(home) {
  return path.join(home || os.homedir(), ".local-host-keepr", "custom-agents.json");
}

export function loadCustomAgents(home = os.homedir()) {
  try {
    const parsed = JSON.parse(fs.readFileSync(storeFile(home), "utf8"));
    const rows = Array.isArray(parsed.agents) ? parsed.agents : [];
    return rows
      .map((row) => ({ label: normalizeAgent(row.label || row) }))
      .filter((row) => row.label);
  } catch {
    return [];
  }
}

export function saveCustomAgents(agents, home = os.homedir()) {
  const next = [];
  for (const row of agents) {
    const label = normalizeAgent(row.label || row);
    if (label && !next.some((item) => item.label === label)) next.push({ label });
  }
  fs.mkdirSync(path.dirname(storeFile(home)), { recursive: true });
  fs.writeFileSync(storeFile(home), `${JSON.stringify({ agents: next }, null, 2)}\n`, "utf8");
  return next;
}

export function addCustomAgent(input, home = os.homedir()) {
  const label = normalizeAgent(input.label);
  if (!label) throw new Error("Name the coding agent.");
  if (CONNECT_AGENTS.includes(label)) return loadCustomAgents(home);
  const current = loadCustomAgents(home);
  if (!current.some((row) => row.label === label)) current.push({ label });
  return saveCustomAgents(current, home);
}

export function allConnectAgents(home = os.homedir()) {
  const extra = loadCustomAgents(home).map((row) => row.label);
  return [...CONNECT_AGENTS, ...extra.filter((label) => !CONNECT_AGENTS.includes(label))];
}
