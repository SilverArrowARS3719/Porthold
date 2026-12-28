import assert from "node:assert/strict";
import test from "node:test";
import { portsFromNetstat } from "../lib/owners.js";

test("IPv4 listeners in range are found", () => {
  const found = portsFromNetstat("  TCP    127.0.0.1:3000         0.0.0.0:0              LISTENING       1111");
  assert.equal(found.get(3000), 1111);
});

test("IPv6 listeners in range are found", () => {
  const found = portsFromNetstat("  TCP    [::1]:3001             [::]:0                 LISTENING       2222");
  assert.equal(found.get(3001), 2222);
});

test("wildcard listeners in range are found", () => {
  const found = portsFromNetstat("  TCP    0.0.0.0:5173           0.0.0.0:0              LISTENING       3333");
  assert.equal(found.get(5173), 3333);
});

test("ports below 3000 are ignored", () => {
  const found = portsFromNetstat("  TCP    127.0.0.1:80           0.0.0.0:0              LISTENING       4444");
  assert.equal(found.has(80), false);
});

test("ports above 9999 are ignored", () => {
  const found = portsFromNetstat("  TCP    127.0.0.1:24767        0.0.0.0:0              LISTENING       5555");
  assert.equal(found.has(24767), false);
});

test("established connections are ignored", () => {
  const found = portsFromNetstat("  TCP    127.0.0.1:3000         127.0.0.1:51234        ESTABLISHED     6666");
  assert.equal(found.has(3000), false);
});

test("several listening ports can be read at once", () => {
  const found = portsFromNetstat(`
  TCP    0.0.0.0:3000           0.0.0.0:0              LISTENING       100
  TCP    [::]:3002              [::]:0                 LISTENING       200
  TCP    127.0.0.1:8080         0.0.0.0:0              LISTENING       300
`);
  assert.equal(found.get(3000), 100);
  assert.equal(found.get(3002), 200);
  assert.equal(found.get(8080), 300);
});

test("empty netstat output finds nothing", () => {
  assert.equal(portsFromNetstat("").size, 0);
  assert.equal(portsFromNetstat(null).size, 0);
});

test("the last listening pid wins for the same port", () => {
  const found = portsFromNetstat(`
  TCP    127.0.0.1:3000         0.0.0.0:0              LISTENING       1
  TCP    [::1]:3000             [::]:0                 LISTENING       2
`);
  assert.equal(found.get(3000), 2);
});

for (const port of [3000, 4173, 5173, 8000, 9999]) {
  test(`netstat can see port ${port}`, () => {
    const found = portsFromNetstat(`  TCP    127.0.0.1:${port}         0.0.0.0:0              LISTENING       9`);
    assert.equal(found.get(port), 9);
  });
}
