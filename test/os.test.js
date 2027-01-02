import assert from "node:assert/strict";
import test from "node:test";
import { detectOS, downloadLabel, requestedOS } from "../site/os.js";

const macAgents = [
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
  "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)",
];

const windowsAgents = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0",
  "Mozilla/5.0 (Windows NT 6.1; WOW64)",
];

for (const userAgent of macAgents) {
  test(`Mac user agent is detected: ${userAgent.slice(0, 42)}`, () => {
    assert.equal(detectOS({ userAgent }), "mac");
  });
}

for (const userAgent of windowsAgents) {
  test(`Windows user agent is detected: ${userAgent.slice(0, 42)}`, () => {
    assert.equal(detectOS({ userAgent }), "windows");
  });
}

test("MacIntel platform is a Mac", () => {
  assert.equal(detectOS({ platform: "MacIntel" }), "mac");
});

test("Win32 platform is Windows", () => {
  assert.equal(detectOS({ platform: "Win32" }), "windows");
});

test("Win64 platform is Windows", () => {
  assert.equal(detectOS({ platform: "Win64" }), "windows");
});

test("macOS client hint is a Mac", () => {
  assert.equal(detectOS({ uaPlatform: "macOS" }), "mac");
});

test("Windows client hint is Windows", () => {
  assert.equal(detectOS({ uaPlatform: "Windows" }), "windows");
});

test("Linux stays other", () => {
  assert.equal(detectOS({ userAgent: "Mozilla/5.0 (X11; Linux x86_64)", platform: "Linux x86_64" }), "other");
});

test("an empty browser stays other", () => {
  assert.equal(detectOS({}), "other");
});

test("the Mac install label is exact", () => {
  assert.equal(downloadLabel("mac"), "Get Mac install steps");
});

test("the Windows install label is exact", () => {
  assert.equal(downloadLabel("windows"), "Get Windows install steps");
});

test("an unknown computer still gets an install label", () => {
  assert.equal(downloadLabel("other"), "Get install steps");
});

test("os=mac overrides a Windows browser", () => {
  assert.equal(requestedOS("?os=mac", "windows"), "mac");
});

test("os=windows overrides a Mac browser", () => {
  assert.equal(requestedOS("?os=windows", "mac"), "windows");
});

test("os=other overrides a detected computer", () => {
  assert.equal(requestedOS("?os=other", "windows"), "other");
});

test("a missing os query keeps the detected computer", () => {
  assert.equal(requestedOS("", "mac"), "mac");
  assert.equal(requestedOS("?foo=1", "windows"), "windows");
});

test("a bad os query keeps the detected computer", () => {
  assert.equal(requestedOS("?os=linux", "mac"), "mac");
});
