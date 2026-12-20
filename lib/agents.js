import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ALIASES = new Map([
  ["grok", "Grok Build"],
  ["grok build", "Grok Build"],
  ["grokbuild", "Grok Build"],
  ["cursor", "Grok Build"],
  ["claude", "Claude"],
  ["claude code", "Claude"],
  ["codex", "Codex"],
]);

export function agentsPath() {
  return path.join(os.homedir(), ".local-host-keepr", "agents.json");
}

export function normalizeAgent(value) {
  const raw = String(value || "").trim().replace(/\s+/g, " ");
  if (!raw) return "";
  return ALIASES.get(raw.toLowerCase()) || raw.slice(0, 40);
}

export function parseAgents(value) {
  const raw = Array.isArray(value) ? value : [value];
  const parts = raw.flatMap((item) => String(item || "").split(/,| and |&/i));
  const out = [];
  for (const part of parts) {
    const name = normalizeAgent(part);
    if (name && !out.includes(name)) out.push(name);
  }
  return out;
}

export function loadAgents() {
  try {
    const parsed = JSON.parse(fs.readFileSync(agentsPath(), "utf8"));
    return parseAgents(parsed.agents || []);
  } catch {
    return [];
  }
}

export function saveAgents(agents) {
  const next = parseAgents(agents);
  fs.mkdirSync(path.dirname(agentsPath()), { recursive: true });
  fs.writeFileSync(agentsPath(), JSON.stringify({ agents: next }, null, 2));
  return next;
}

export function chosenAgents({ ai, also } = {}) {
  const named = parseAgents([ai, ...(Array.isArray(also) ? also : [also])].filter(Boolean));
  if (named.length) return saveAgents([...loadAgents(), ...named]);
  return loadAgents();
}
