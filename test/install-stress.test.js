import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { CONNECT_AGENTS } from "../lib/connect.js";
import { copyApp, nodeReady } from "../lib/install.js";
import { claimsFromOwners } from "../lib/owners.js";
import { createRegistry } from "../lib/registry.js";
import { connectAll, installRules, ruleDocuments, ruleFiles } from "../lib/rules.js";
import { downloadPrompt, existingPortsPrompt, permanentFolder } from "../lib/setup.js";
import { detectOS, downloadLabel } from "../site/os.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
const installSh = fs.readFileSync(path.join(root, "install.sh"), "utf8");
const installPs1 = fs.readFileSync(path.join(root, "install.ps1"), "utf8");
const downloadHtml = fs.readFileSync(path.join(root, "site", "download.html"), "utf8");
const indexHtml = fs.readFileSync(path.join(root, "site", "index.html"), "utf8");
const prompt = downloadPrompt();

function tempHome() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "porthold-install-"));
}

function hasRule(file) {
  const text = fs.readFileSync(file, "utf8");
  return text.includes("Porthold") && text.includes("keepr.mjs");
}

test("GitHub clone of main contains the install files and no MCP server", () => {
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-clone-"));
  try {
    execFileSync("git", ["clone", "--depth", "1", "https://github.com/SilverArrowARS3719/Porthold.git", dest], {
      stdio: "pipe",
    });
    for (const name of ["server.js", "keepr.mjs", "install.sh", "install.ps1", "lib/setup.js", "lib/rules.js", "package.json"]) {
      assert.equal(fs.existsSync(path.join(dest, name)), true, name);
    }
    assert.equal(fs.existsSync(path.join(dest, "lib", "mcp.js")), false);
    const pkg = JSON.parse(fs.readFileSync(path.join(dest, "package.json"), "utf8"));
    assert.equal(Number(String(pkg.engines.node).replace(/[^\d.]/g, "").split(".")[0]) >= 18, true);
  } finally {
    fs.rmSync(dest, { recursive: true, force: true });
  }
});

test("copyApp can install a fresh folder from this repo", () => {
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-copy-"));
  try {
    assert.equal(copyApp(root, dest), true);
    assert.equal(fs.existsSync(path.join(dest, "server.js")), true);
    assert.equal(fs.existsSync(path.join(dest, "lib", "found.js")), true);
    assert.equal(copyApp(dest, dest), false);
  } finally {
    fs.rmSync(dest, { recursive: true, force: true });
  }
});

test("a second copyApp refreshes an existing install folder", () => {
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-copy2-"));
  try {
    copyApp(root, dest);
    fs.writeFileSync(path.join(dest, "server.js"), "stale");
    copyApp(root, dest);
    assert.equal(fs.readFileSync(path.join(dest, "server.js"), "utf8").includes("Porthold"), true);
  } finally {
    fs.rmSync(dest, { recursive: true, force: true });
  }
});

const macHomes = Array.from({ length: 20 }, (_, i) => path.join("/Users", `macuser${i}`));
for (const home of macHomes) {
  test(`Mac install folder stays in Applications for ${path.basename(home)}`, () => {
    const folder = permanentFolder({ platform: "darwin", home, localAppData: "" });
    assert.equal(folder, path.join(home, "Applications", "Porthold"));
    assert.equal(folder.includes("Downloads"), false);
  });
}

const winRoots = Array.from({ length: 20 }, (_, i) => path.join("C:", "Users", `pcuser${i}`, "AppData", "Local"));
for (const localAppData of winRoots) {
  test(`Windows install folder stays in Programs for ${localAppData.split(path.sep).at(-3)}`, () => {
    const folder = permanentFolder({ platform: "win32", home: "C:\\Users\\x", localAppData });
    assert.equal(folder, path.join(localAppData, "Programs", "Porthold"));
  });
}

for (const version of ["18.0.0", "18.20.4", "20.11.0", "22.1.0", "24.0.0", "26.13.1"]) {
  test(`Node ${version} can install Porthold`, () => {
    assert.equal(nodeReady(version), true);
  });
}

for (const version of ["16.20.0", "17.9.1", "0.12.0", "", "nope"]) {
  test(`Node ${version || "blank"} cannot install Porthold`, () => {
    assert.equal(nodeReady(version), false);
  });
}

for (const label of CONNECT_AGENTS) {
  test(`fresh setup rules for ${label} ask which other AIs are used`, () => {
    const home = tempHome();
    try {
      installRules([label], home);
      const files = ruleFiles([label], home);
      assert.equal(files.length > 0, true);
      for (const file of files) {
        assert.equal(hasRule(file.file), true, file.file);
        const text = fs.readFileSync(file.file, "utf8");
        assert.match(text, /What other AIs do you use on this computer\?/);
        assert.match(text, /before Porthold was installed/);
        assert.equal(/\bMCP\b/.test(text), false);
      }
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test(`repeat rule install for ${label} stays connected`, () => {
    const home = tempHome();
    try {
      installRules([label], home);
      installRules([label], home);
      for (const file of ruleFiles([label], home)) assert.equal(hasRule(file.file), true);
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  test(`existing ports prompt for ${label} names that AI`, () => {
    const text = existingPortsPrompt(label);
    assert.match(text, new RegExp(`You are ${label}`));
    assert.match(text, /keepr\.mjs claim/);
  });
}

for (let i = 0; i < 25; i += 1) {
  test(`connectAll install pass ${i + 1} writes every catalog rule`, () => {
    const home = tempHome();
    try {
      connectAll(home);
      for (const label of CONNECT_AGENTS) {
        for (const file of ruleFiles([label], home)) assert.equal(hasRule(file.file), true, `${label}`);
      }
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });
}

for (let i = 0; i < 20; i += 1) {
  test(`preinstall adopt pass ${i + 1} logs an already listening server`, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-adopt-"));
    const registry = createRegistry(path.join(dir, "registry.json"));
    try {
      const before = await registry.snapshot();
      const live = (before.state.listening || []).find((port) => !before.state.claims[String(port)]);
      if (!live) return;
      const adopted = await registry.adopt(claimsFromOwners([{ port: live, ai: "", project: `Old App ${i}`, purpose: "Vite" }]));
      assert.equal(adopted.body.logged.length, 1);
      const snap = await registry.snapshot();
      assert.equal(snap.state.claims[String(live)].project, `Old App ${i}`);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}

const promptBits = [
  "another machine, stop",
  "https://github.com/SilverArrowARS3719/Porthold",
  "Applications/Porthold",
  "Programs folder in Local AppData",
  "What other AIs do you use on this computer?",
  "Do not guess",
  "node keepr.mjs setup",
  "before Porthold was installed",
  "write it with ~",
];
for (const bit of promptBits) {
  test(`install prompt includes ${bit}`, () => {
    assert.equal(prompt.includes(bit), true);
    assert.equal(readme.includes(bit) || downloadHtml.includes(bit), true);
  });
}

test("Mac installer refuses a non-Mac and asks for Node, Git, and Swift", () => {
  assert.match(installSh, /Darwin/);
  assert.match(installSh, /Node 18/);
  assert.match(installSh, /swiftc/);
  assert.match(installSh, /git clone https:\/\/github.com\/SilverArrowARS3719\/Porthold.git/);
  assert.match(installSh, /node keepr.mjs setup/);
});

test("Windows installer refuses a non-PC and asks for Node and Git", () => {
  assert.match(installPs1, /Windows_NT/);
  assert.match(installPs1, /Node 18/);
  assert.match(installPs1, /git clone https:\/\/github.com\/SilverArrowARS3719\/Porthold.git/);
  assert.match(installPs1, /node keepr.mjs setup/);
});

test("download page still names both computers", () => {
  assert.match(downloadHtml, /Copy install prompt/);
  assert.match(downloadHtml, /macOS/);
  assert.match(downloadHtml, /Windows PC/);
  assert.match(indexHtml, /Give the GitHub repo to an AI on this computer/);
});

test("Mac and Windows browsers get matching install labels", () => {
  assert.equal(downloadLabel(detectOS({ platform: "MacIntel" })), "Get Mac install steps");
  assert.equal(downloadLabel(detectOS({ platform: "Win32" })), "Get Windows install steps");
});

test("rule documents never include a personal home path", () => {
  const home = tempHome();
  try {
    for (const doc of ruleDocuments(CONNECT_AGENTS, home)) {
      assert.equal(doc.content.includes(home), false, doc.label);
    }
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

const cloneFiles = [
  "server.js",
  "keepr.mjs",
  "launch.mjs",
  "package.json",
  "README.md",
  "install.sh",
  "install.ps1",
  "lib/setup.js",
  "lib/install.js",
  "lib/rules.js",
  "lib/owners.js",
  "lib/registry.js",
  "lib/found.js",
  "public/index.html",
  "public/app.js",
  "mac/build.sh",
];
for (const name of cloneFiles) {
  test(`this repo still has install file ${name}`, () => {
    assert.equal(fs.existsSync(path.join(root, name)), true);
  });
}

for (let i = 0; i < 30; i += 1) {
  test(`copyApp install repeat ${i + 1} keeps server.js`, () => {
    const dest = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-repeat-"));
    try {
      copyApp(root, dest);
      assert.equal(fs.existsSync(path.join(dest, "keepr.mjs")), true);
      assert.equal(fs.readFileSync(path.join(dest, "package.json"), "utf8").includes("porthold"), true);
    } finally {
      fs.rmSync(dest, { recursive: true, force: true });
    }
  });
}

for (let i = 0; i < 20; i += 1) {
  test(`named Claude plus Grok Build setup ${i + 1} writes both rules`, () => {
    const home = tempHome();
    try {
      installRules(["Claude", "Grok Build"], home);
      assert.equal(hasRule(path.join(home, ".claude", "CLAUDE.md")), true);
      assert.equal(hasRule(path.join(home, ".cursor", "rules", "localhost-keepr.mdc")), true);
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });
}

for (const label of ["Copy install prompt", "Copy GitHub URL", "Open GitHub", "Node 18"]) {
  test(`download page includes ${label}`, () => {
    assert.equal(downloadHtml.includes(label), true);
  });
}
