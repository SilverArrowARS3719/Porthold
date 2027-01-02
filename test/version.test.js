import assert from "node:assert/strict";
import test from "node:test";
import { currentVersion, newerThan, passwordRequired } from "../lib/update.js";
import { nodeReady } from "../lib/install.js";

const newer = [
  ["1.0.1", "1.0.0"],
  ["1.1.0", "1.0.9"],
  ["2.0.0", "1.9.9"],
  ["1.0.0", "0.9.9"],
  ["1.10.0", "1.9.0"],
  ["1.0.10", "1.0.9"],
  ["10.0.0", "9.9.9"],
  ["1.0.1", "1.0"],
  ["1.2", "1.1.9"],
];

const notNewer = [
  ["1.0.0", "1.0.0"],
  ["1.0.0", "1.0.1"],
  ["1.0.9", "1.1.0"],
  ["0.9.9", "1.0.0"],
  ["1.9.0", "1.10.0"],
  ["1.0.9", "1.0.10"],
  ["9.9.9", "10.0.0"],
  ["1.0", "1.0.0"],
];

for (const [latest, current] of newer) {
  test(`${latest} is newer than ${current}`, () => {
    assert.equal(newerThan(latest, current), true);
  });
}

for (const [latest, current] of notNewer) {
  test(`${latest} is not newer than ${current}`, () => {
    assert.equal(newerThan(latest, current), false);
  });
}

test("the current package version is 1.0.3", () => {
  assert.equal(currentVersion(), "1.0.3");
});

test("an empty password is not enough to update", () => {
  assert.equal(passwordRequired(""), false);
  assert.equal(passwordRequired("   ".slice(0, 0)), false);
  assert.equal(passwordRequired(null), false);
  assert.equal(passwordRequired(undefined), false);
});

test("a typed password is required before an update can run", () => {
  assert.equal(passwordRequired("secret"), true);
  assert.equal(passwordRequired("a"), true);
});

for (const version of ["18.0.0", "18.20.4", "20.11.0", "22.0.0", "24.1.0"]) {
  test(`Node ${version} is new enough`, () => {
    assert.equal(nodeReady(version), true);
  });
}

for (const version of ["16.20.0", "17.9.1", "0.12.0", "not-a-version", ""]) {
  test(`Node ${version || "blank"} is too old`, () => {
    assert.equal(nodeReady(version), false);
  });
}
