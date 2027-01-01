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

test("one AI can hold at most 3 ports", async () => {
  const { dir, registry } = tempRegistry();
  try {
    for (const port of [4101, 4102, 4103]) {
      const result = await registry.claim({ ai: "Claude", project: `App ${port}`, port });
      assert.equal(result.status, 200);
    }
    const blocked = await registry.claim({ ai: "Claude", project: "Fourth app", port: 4104 });
    assert.equal(blocked.status, 409);
    assert.match(blocked.body.error, /already holds too many ports/);
    assert.match(blocked.body.error, /at most 3/);
    const reused = await registry.claim({ ai: "Claude", project: "App 4101" });
    assert.equal(reused.status, 200);
    assert.equal(reused.body.port, 4101);
    const other = await registry.claim({ ai: "Grok Build", project: "Other app", port: 4104 });
    assert.equal(other.status, 200);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a taken port claim gets the next free port instead", async () => {
  const { dir, registry } = tempRegistry();
  try {
    const first = await registry.claim({ ai: "Claude", project: "First", port: 4301 });
    assert.equal(first.status, 200);
    const next = await registry.claim({ ai: "Grok Build", project: "Second", port: 4301 });
    assert.equal(next.status, 200);
    assert.notEqual(next.body.port, 4301);
    assert.equal(next.body.ok, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("adopting a listening port still logs a server that was already running", async () => {
  const { dir, registry } = tempRegistry();
  try {
    for (const port of [4201, 4202, 4203]) {
      const result = await registry.claim({ ai: "Claude", project: `Held ${port}`, port });
      assert.equal(result.status, 200);
    }
    const before = await registry.snapshot();
    const live = (before.state.listening || []).find((port) => !before.state.claims[String(port)]);
    if (live) {
      const adopted = await registry.adopt([
        { port: live, ai: "Claude", project: "Extra", purpose: "Vite" },
      ]);
      assert.equal(adopted.body.logged.length, 1);
      const snap = await registry.snapshot();
      assert.equal(snap.state.claims[String(live)].project, "Extra");
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
