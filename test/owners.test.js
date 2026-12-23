import assert from "node:assert/strict";
import test from "node:test";
import { parseAgents } from "../lib/agents.js";
import { chainFor, identify, portsFromNetstat } from "../lib/owners.js";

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
  assert.deepEqual(identify(chainFor(40, table)), { ai: "Claude", project: "Projects Keeper", purpose: "Next.js" });
  assert.deepEqual(identify(chainFor(60, table)), { ai: "Grok Build", project: "harbor", purpose: "Vite" });
  assert.deepEqual(identify(chainFor(70, table)), { ai: "Codex", project: "notes", purpose: "node" });
  assert.equal(identify(chainFor(50, table)).ai, "");
  assert.equal(identify(chainFor(50, table)).purpose, "Spotify");
});

test("a relative Vite command uses the process folder as the project", () => {
  const table = new Map([
    [80, { pid: 80, parent: 70, name: "node.exe", command: '"C:\\Program Files\\nodejs\\node.exe" node_modules/vite/bin/vite.js --port 3000 --strictPort' }],
    [70, { pid: 70, parent: 1, name: "claude.exe", command: "claude" }],
  ]);
  assert.equal(identify(chainFor(80, table)).project, "");
  assert.deepEqual(
    identify(chainFor(80, table), [], table, 80, "C:\\work\\Intense Football"),
    { ai: "Claude", project: "Intense Football", purpose: "Vite" },
  );
  const withExe = new Map([
    [80, { pid: 80, parent: 70, name: "node.exe", command: '"C:\\Program Files\\nodejs\\node.exe" node_modules/vite/bin/vite.js --port 3000 --strictPort' }],
    [70, { pid: 70, parent: 1, name: "claude.exe", command: '"C:\\Program Files\\WindowsApps\\Claude\\app\\claude.exe"' }],
  ]);
  assert.equal(identify(chainFor(80, withExe)).project, "");
});

test("an IPv6-only listener is still seen as in use", () => {
  const found = portsFromNetstat(`
  TCP    0.0.0.0:3001           0.0.0.0:0              LISTENING       23304
  TCP    [::1]:3000             [::]:0                 LISTENING       21388
`);
  assert.equal(found.get(3000), 21388);
  assert.equal(found.get(3001), 23304);
});
