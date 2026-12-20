import os from "node:os";
import path from "node:path";
import { loadAgents } from "./agents.js";
import { readOwners } from "./owners.js";
import { createRegistry } from "./registry.js";

export function registryFile() {
  return path.join(os.homedir(), ".local-host-keepr", "registry.json");
}

export function entriesFromOwners(owners) {
  return (owners || [])
    .filter((row) => row.ai && row.project)
    .map((row) => ({
      port: row.port,
      ai: row.ai,
      project: row.project,
    }));
}

export async function logOpenPorts(agents = loadAgents()) {
  const owners = await readOwners(agents);
  const registry = createRegistry(registryFile());
  const result = await registry.adopt(entriesFromOwners(owners));
  return { owners, logged: result.body.logged || [] };
}
