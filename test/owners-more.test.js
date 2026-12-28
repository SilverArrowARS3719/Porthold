import assert from "node:assert/strict";
import test from "node:test";
import { chainFor, identify } from "../lib/owners.js";

test("a process chain stops at a missing parent", () => {
  const table = new Map([
    [2, { pid: 2, parent: 1, name: "node", command: "node server.js" }],
  ]);
  assert.equal(chainFor(2, table).length, 1);
});

test("a process chain does not loop forever", () => {
  const table = new Map([
    [1, { pid: 1, parent: 2, name: "a", command: "a" }],
    [2, { pid: 2, parent: 1, name: "b", command: "b" }],
  ]);
  assert.equal(chainFor(1, table).length <= 16, true);
});

test("Claude is found from claude.exe", () => {
  const table = new Map([
    [10, { pid: 10, parent: 9, name: "node.exe", command: "node C:\\work\\alpha\\server.js" }],
    [9, { pid: 9, parent: 1, name: "claude.exe", command: "claude" }],
  ]);
  assert.equal(identify(chainFor(10, table)).ai, "Claude");
});

test("Codex is found from the parent command", () => {
  const table = new Map([
    [10, { pid: 10, parent: 9, name: "node", command: "node /tmp/beta/index.js" }],
    [9, { pid: 9, parent: 1, name: "codex", command: "codex" }],
  ]);
  assert.equal(identify(chainFor(10, table)).ai, "Codex");
});

test("Grok Build is found from Cursor", () => {
  const table = new Map([
    [10, { pid: 10, parent: 9, name: "node", command: "node /tmp/gamma/index.js" }],
    [9, { pid: 9, parent: 1, name: "Cursor Helper", command: "Cursor Helper" }],
  ]);
  assert.equal(identify(chainFor(10, table)).ai, "Grok Build");
});

test("a named extra agent can be found from the command", () => {
  const table = new Map([
    [10, { pid: 10, parent: 1, name: "node", command: "gemini C:\\work\\delta\\server.js" }],
  ]);
  assert.equal(identify(chainFor(10, table), ["Gemini"]).ai, "Gemini");
});

test("Vite is named as the purpose", () => {
  const table = new Map([
    [10, { pid: 10, parent: 1, name: "node.exe", command: "node node_modules/vite/bin/vite.js" }],
  ]);
  assert.equal(identify(chainFor(10, table), [], table, 10, "C:\\work\\Harbor").purpose, "Vite");
});

test("Next.js is named as the purpose", () => {
  const table = new Map([
    [10, { pid: 10, parent: 1, name: "node.exe", command: "node node_modules/next/dist/server/lib/start-server.js" }],
  ]);
  assert.equal(identify(chainFor(10, table)).purpose, "Next.js");
});

test("Astro is named as the purpose", () => {
  const table = new Map([
    [10, { pid: 10, parent: 1, name: "node", command: "node node_modules/astro/astro.js" }],
  ]);
  assert.equal(identify(chainFor(10, table)).purpose, "Astro");
});

test("a generic folder name is not used as the project", () => {
  const table = new Map([
    [10, { pid: 10, parent: 1, name: "node", command: "node C:\\work\\src\\index.js" }],
  ]);
  assert.notEqual(identify(chainFor(10, table)).project.toLowerCase(), "src");
});

test("the working folder can name the project", () => {
  const table = new Map([
    [10, { pid: 10, parent: 1, name: "node.exe", command: "node node_modules/vite/bin/vite.js" }],
  ]);
  assert.equal(identify(chainFor(10, table), [], table, 10, "C:\\work\\Local Host Keepr").project, "Local Host Keepr");
});

test("an unknown process has no AI", () => {
  const table = new Map([
    [10, { pid: 10, parent: 1, name: "Spotify.exe", command: "Spotify.exe" }],
  ]);
  assert.equal(identify(chainFor(10, table)).ai, "");
});
