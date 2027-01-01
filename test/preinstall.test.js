import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { claimsFromOwners, identify } from "../lib/owners.js";
import { createRegistry } from "../lib/registry.js";
import { existingPortsPrompt, downloadPrompt, usePrompt } from "../lib/setup.js";
import { ruleDocuments } from "../lib/rules.js";

function tempRegistry() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-pre-"));
  return { dir, registry: createRegistry(path.join(dir, "registry.json")) };
}

test("setup tells the installing AI to log servers started before Porthold", () => {
  assert.match(downloadPrompt(), /before Porthold was installed/);
  assert.match(usePrompt(), /before Porthold was installed/);
});

test("each catalog rule tells that AI to log ports it already uses", () => {
  for (const doc of ruleDocuments()) {
    assert.match(doc.content, /Log every localhost port you are already using/);
    assert.match(existingPortsPrompt(doc.label), /already been working on/);
  }
});

test("an unnamed listening process still becomes a claim", () => {
  const [row] = claimsFromOwners([{ port: 5173, ai: "", project: "Local Host Keepr", purpose: "node" }]);
  assert.equal(row.ai, "This computer");
  assert.equal(row.project, "Local Host Keepr");
});

test("identify can name a project from the working folder", () => {
  const found = identify([], [], null, 0, path.join(os.homedir(), "Projects", "bakery"));
  assert.equal(found.project, "bakery");
});

test("adopt writes a server that was already listening", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const before = await registry.snapshot();
    const live = (before.state.listening || []).find((port) => !before.state.claims[String(port)]);
    if (!live) return;
    const adopted = await registry.adopt([
      { port: live, ai: "This computer", project: "Preinstall App", purpose: "Vite" },
    ]);
    assert.equal(adopted.body.logged[0].project, "Preinstall App");
    const snap = await registry.snapshot();
    assert.equal(snap.state.claims[String(live)].purpose, "Vite");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("adopt does not invent a claim for a port that is not listening", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const adopted = await registry.adopt([
      { port: 3999, ai: "Claude", project: "Ghost", purpose: "Vite" },
    ]);
    const snap = await registry.snapshot();
    if (!(snap.state.listening || []).includes(3999)) {
      assert.equal(adopted.body.logged.length, 0);
      assert.equal(snap.state.claims["3999"], undefined);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("the server adopts owners as soon as it starts", () => {
  const text = fs.readFileSync(new URL("../server.js", import.meta.url), "utf8");
  assert.match(text, /adoptNow/);
  assert.match(text, /claimsFromOwners/);
});
