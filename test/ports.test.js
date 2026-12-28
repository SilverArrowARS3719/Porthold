import assert from "node:assert/strict";
import test from "node:test";
import { HINTS, MAX_PORTS_PER_AI, PORTHOLD_PORT, PORT_MAX, PORT_MIN, inRange } from "../lib/constants.js";

test("the sheet starts at 3000", () => {
  assert.equal(PORT_MIN, 3000);
});

test("the sheet ends at 9999", () => {
  assert.equal(PORT_MAX, 9999);
});

test("Porthold itself stays outside the sheet", () => {
  assert.equal(PORTHOLD_PORT, 24767);
  assert.equal(inRange(PORTHOLD_PORT), false);
});

test("each AI may hold at most 3 ports", () => {
  assert.equal(MAX_PORTS_PER_AI, 3);
});

for (const port of [3000, 3001, 3002, 3003, 4173, 4200, 4321, 5000, 5173, 5174, 5500, 8000, 8080, 8888, 9000, 9998, 9999]) {
  test(`port ${port} is on the sheet`, () => {
    assert.equal(inRange(port), true);
  });
}

for (const port of [0, 1, 80, 443, 2999, 10000, 24767, -1, 3000.5, NaN, Infinity]) {
  test(`port ${String(port)} is not on the sheet`, () => {
    assert.equal(inRange(port), false);
  });
}

test("a string port is not treated as a sheet port", () => {
  assert.equal(inRange("3000"), false);
});

test("common project ports have a hint", () => {
  for (const port of [3000, 3001, 4173, 4200, 4321, 5000, 5173, 5174, 5500, 8000, 8080, 8888, 9000]) {
    assert.equal(typeof HINTS[port], "string");
    assert.equal(HINTS[port].length > 0, true);
  }
});
