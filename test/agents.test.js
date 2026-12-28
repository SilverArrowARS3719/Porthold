import assert from "node:assert/strict";
import test from "node:test";
import { normalizeAgent, parseAgents } from "../lib/agents.js";

const aliases = [
  ["grok", "Grok Build"],
  ["Grok", "Grok Build"],
  ["grok build", "Grok Build"],
  ["Grok Build", "Grok Build"],
  ["grokbuild", "Grok Build"],
  ["cursor", "Grok Build"],
  ["Cursor", "Grok Build"],
  ["claude", "Claude"],
  ["Claude", "Claude"],
  ["claude code", "Claude"],
  ["Claude Code", "Claude"],
  ["codex", "Codex"],
  ["Codex", "Codex"],
];

for (const [input, expected] of aliases) {
  test(`agent name ${input} becomes ${expected}`, () => {
    assert.equal(normalizeAgent(input), expected);
  });
}

test("an empty agent name stays empty", () => {
  assert.equal(normalizeAgent(""), "");
  assert.equal(normalizeAgent("   "), "");
});

test("an unknown agent keeps its own name", () => {
  assert.equal(normalizeAgent("Gemini"), "Gemini");
});

test("extra spaces in an agent name are collapsed", () => {
  assert.equal(normalizeAgent("  Gemini   Pro  "), "Gemini Pro");
});

test("a long agent name is cut to 40 characters", () => {
  assert.equal(normalizeAgent("A".repeat(50)).length, 40);
});

test("comma lists become unique agents", () => {
  assert.deepEqual(parseAgents("Claude, Codex, claude"), ["Claude", "Codex"]);
});

test("and lists become unique agents", () => {
  assert.deepEqual(parseAgents("claude and grok and Codex"), ["Claude", "Grok Build", "Codex"]);
});

test("ampersand lists become unique agents", () => {
  assert.deepEqual(parseAgents("Claude & Codex"), ["Claude", "Codex"]);
});

test("array lists flatten into one agent list", () => {
  assert.deepEqual(parseAgents(["Grok Build", "Claude, Codex"]), ["Grok Build", "Claude", "Codex"]);
});

test("empty agent lists stay empty", () => {
  assert.deepEqual(parseAgents(""), []);
  assert.deepEqual(parseAgents([]), []);
});
