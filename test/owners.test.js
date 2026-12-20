import assert from "node:assert/strict";
import test from "node:test";
import { parseAgents } from "../lib/agents.js";
import { entriesFromOwners } from "../lib/log.js";
import { chainFor, identify } from "../lib/owners.js";

test("agent names from either direction become the same list", () => {
  assert.deepEqual(parseAgents("claude and grokbuild"), ["Claude", "Grok Build"]);
  assert.deepEqual(parseAgents(["Grok Build", "Claude, Codex"]), ["Grok Build", "Claude", "Codex"]);
  assert.deepEqual(parseAgents(["Codex", "Claude", "codex"]), ["Codex", "Claude"]);
  assert.deepEqual(parseAgents("Gemini"), ["Gemini"]);
});

test("a listening port is matched to the agent that started it", () => {
  const table = new Map([
    [40, { pid: 40, parent: 30, name: "node.exe", command: '"C:\\Program Files\\nodejs\\node.exe" "C:\\work\\Projects Keeper\\node_modules\\next\\dist\\server\\lib\\start-server.js"' }],
    [30, { pid: 30, parent: 20, name: "claude.exe", command: "claude" }],
    [20, { pid: 20, parent: 1, name: "powershell.exe", command: "powershell" }],
    [50, { pid: 50, parent: 1, name: "Spotify.exe", command: "Spotify.exe" }],
    [60, { pid: 60, parent: 55, name: "node", command: "node /Users/dev/harbor/vite.js" }],
    [55, { pid: 55, parent: 1, name: "Cursor Helper", command: "Cursor Helper" }],
    [70, { pid: 70, parent: 65, name: "node", command: "node /opt/notes/server.js" }],
    [65, { pid: 65, parent: 1, name: "codex", command: "codex" }],
  ]);
  assert.deepEqual(identify(chainFor(40, table)), { ai: "Claude", project: "Projects Keeper", purpose: "node" });
  assert.deepEqual(identify(chainFor(60, table)), { ai: "Grok Build", project: "harbor", purpose: "node" });
  assert.deepEqual(identify(chainFor(70, table)), { ai: "Codex", project: "notes", purpose: "node" });
  assert.equal(identify(chainFor(50, table)).ai, "");
  assert.equal(identify(chainFor(50, table)).purpose, "Spotify");
});

test("only ports with an agent and a use are logged", () => {
  assert.deepEqual(
    entriesFromOwners([
      { port: 5173, ai: "Claude", project: "atelier", purpose: "node" },
      { port: 7768, ai: "", project: "", purpose: "Spotify" },
      { port: 3000, ai: "Grok Build", project: "", purpose: "node" },
    ]),
    [{ port: 5173, ai: "Claude", project: "atelier" }],
  );
});
