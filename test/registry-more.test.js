import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createRegistry } from "../lib/registry.js";

function tempRegistry() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-"));
  const file = path.join(dir, "registry.json");
  return { dir, registry: createRegistry(file) };
}

test("a claim without an AI is refused", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const result = await registry.claim({ project: "Site" });
    assert.equal(result.status, 400);
    assert.match(result.body.error, /which AI/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a claim without a project is refused", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const result = await registry.claim({ ai: "Claude" });
    assert.equal(result.status, 400);
    assert.match(result.body.error, /project name/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a claim outside 3000 to 9999 is refused", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const low = await registry.claim({ ai: "Claude", project: "Low", port: 80 });
    const high = await registry.claim({ ai: "Claude", project: "High", port: 24767 });
    assert.equal(low.status, 400);
    assert.equal(high.status, 400);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("the same project reuses its port", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const first = await registry.claim({ ai: "Grok Build", project: "Porthold site", path: "site" });
    const again = await registry.claim({ ai: "Grok Build", project: "Porthold site" });
    assert.equal(first.status, 200);
    assert.equal(again.status, 200);
    assert.equal(again.body.reused, true);
    assert.equal(again.body.port, first.body.port);
    assert.match(again.body.url, /^http:\/\/localhost:\d+$/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("cursor is treated as Grok Build", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const result = await registry.claim({ ai: "cursor", project: "Alias app", port: 4401 });
    assert.equal(result.status, 200);
    assert.equal(result.body.ai, "Grok Build");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("an agent cannot clear a logged port", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const claimed = await registry.claim({ ai: "Claude", project: "Keep", port: 4402 });
    const blocked = await registry.release({ port: claimed.body.port, ai: "Claude" });
    assert.equal(blocked.status, 409);
    assert.match(blocked.body.error, /stays logged/);
    const snap = await registry.snapshot();
    assert.equal(snap.state.claims[String(claimed.body.port)].project, "Keep");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("clearing in Porthold frees the log", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const claimed = await registry.claim({ ai: "Claude", project: "Clear me", port: 4403 });
    const cleared = await registry.release({ port: claimed.body.port, force: true });
    assert.equal(cleared.status, 200);
    assert.equal(cleared.body.released, true);
    const snap = await registry.snapshot();
    assert.equal(snap.state.claims[String(claimed.body.port)], undefined);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("clearing a port that was never logged is fine", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const result = await registry.release({ port: 4404, force: true });
    assert.equal(result.status, 200);
    assert.equal(result.body.released, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a snapshot names the next free port", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const snap = await registry.snapshot();
    assert.equal(snap.status, 200);
    assert.equal(Number.isInteger(snap.state.nextFree), true);
    assert.equal(snap.state.nextFree >= 3000 && snap.state.nextFree <= 9999, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("purpose is kept on the claim", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const result = await registry.claim({
      ai: "Claude",
      project: "Notes",
      purpose: "Download website preview",
      port: 4405,
    });
    assert.equal(result.status, 200);
    const snap = await registry.snapshot();
    assert.equal(snap.state.claims["4405"].purpose, "Download website preview");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("two AIs can hold different ports", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const a = await registry.claim({ ai: "Claude", project: "A", port: 4406 });
    const b = await registry.claim({ ai: "Codex", project: "B", port: 4407 });
    assert.equal(a.status, 200);
    assert.equal(b.status, 200);
    const snap = await registry.snapshot();
    assert.equal(snap.state.claims["4406"].ai, "Claude");
    assert.equal(snap.state.claims["4407"].ai, "Codex");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a logged port stays logged after the snapshot", async () => {
  const { dir, registry } = tempRegistry();
  try {
    await registry.claim({ ai: "Claude", project: "Stay", port: 4408 });
    const snap = await registry.snapshot();
    assert.equal(snap.state.claims["4408"].project, "Stay");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
