import assert from "node:assert/strict";
import test from "node:test";
import { newerThan, passwordRequired } from "../lib/update.js";

test("a higher version number is treated as an update", () => {
  assert.equal(newerThan("1.0.1", "1.0.0"), true);
  assert.equal(newerThan("1.1.0", "1.0.9"), true);
  assert.equal(newerThan("1.0.0", "1.0.0"), false);
  assert.equal(newerThan("1.0.0", "1.0.1"), false);
});

test("an update asks for the password", () => {
  assert.equal(passwordRequired(""), false);
  assert.equal(passwordRequired("secret"), true);
});
