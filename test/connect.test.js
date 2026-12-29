import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CONNECT_AGENTS } from "../lib/connect.js";
import { connectAll, connected, homePlace, installRules, ruleDocuments, ruleFiles } from "../lib/rules.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function tempHome() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "porthold-connect-"));
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function hasRule(file) {
  const text = read(file);
  return text.includes("Porthold") && text.includes("keepr.mjs claim");
}

function withHome(run) {
  const home = tempHome();
  try {
    return run(home);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
}

test("download connect writes the Grok Build Cursor rule", () => {
  withHome((home) => {
    connectAll(home);
    const file = path.join(home, ".cursor", "rules", "localhost-keepr.mdc");
    assert.equal(hasRule(file), true);
    assert.match(read(file), /alwaysApply: true/);
    assert.match(read(file), /setup --ai "Grok Build"/);
  });
});

test("download connect writes the Claude instruction file", () => {
  withHome((home) => {
    connectAll(home);
    const file = path.join(home, ".claude", "CLAUDE.md");
    assert.equal(hasRule(file), true);
    assert.match(read(file), /setup --ai "Claude"/);
  });
});

test("download connect writes the Claude rules folder file", () => {
  withHome((home) => {
    connectAll(home);
    assert.equal(hasRule(path.join(home, ".claude", "rules", "porthold.md")), true);
  });
});

test("download connect writes the Codex instruction file ChatGPT reads", () => {
  withHome((home) => {
    connectAll(home);
    const file = path.join(home, ".codex", "AGENTS.md");
    assert.equal(hasRule(file), true);
    assert.match(read(file), /setup --ai "Codex"|setup --ai "ChatGPT"/);
  });
});

test("download connect fills an empty Codex instruction file", () => {
  withHome((home) => {
    const file = path.join(home, ".codex", "AGENTS.md");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "", "utf8");
    connectAll(home);
    assert.equal(hasRule(file), true);
  });
});

test("download connect writes the shared agents file T3 Code and Ghostty can use", () => {
  withHome((home) => {
    connectAll(home);
    assert.equal(hasRule(path.join(home, ".agents", "AGENTS.md")), true);
  });
});

test("download connect writes Antigravity instruction files", () => {
  withHome((home) => {
    connectAll(home);
    assert.equal(hasRule(path.join(home, ".gemini", "AGENTS.md")), true);
    assert.equal(hasRule(path.join(home, ".gemini", "GEMINI.md")), true);
    assert.equal(hasRule(path.join(home, ".gemini", "config", "AGENTS.md")), true);
    assert.equal(hasRule(path.join(home, ".gemini", "config", "GEMINI.md")), true);
    const rule = path.join(home, ".gemini", "config", "rules", "porthold.md");
    assert.equal(hasRule(rule), true);
    assert.match(read(rule), /trigger: always_on/);
  });
});

test("download connect writes Gemini CLI instructions", () => {
  withHome((home) => {
    connectAll(home);
    assert.equal(hasRule(path.join(home, ".gemini", "GEMINI.md")), true);
  });
});

test("download connect writes Windsurf global rules under the size cap", () => {
  withHome((home) => {
    connectAll(home);
    const file = path.join(home, ".codeium", "windsurf", "memories", "global_rules.md");
    assert.equal(hasRule(file), true);
    assert.equal(read(file).length < 6000, true);
  });
});

test("download connect writes OpenCode instructions", () => {
  withHome((home) => {
    connectAll(home);
    assert.equal(hasRule(path.join(home, ".config", "opencode", "AGENTS.md")), true);
  });
});

test("download connect writes Cline, Roo Code, and Continue rules", () => {
  withHome((home) => {
    connectAll(home);
    assert.equal(hasRule(path.join(home, "Documents", "Cline", "Rules", "porthold.md")), true);
    assert.equal(hasRule(path.join(home, ".cline", "rules", "porthold.md")), true);
    assert.equal(hasRule(path.join(home, ".roo", "rules", "porthold.md")), true);
    assert.equal(hasRule(path.join(home, ".continue", "rules", "porthold.md")), true);
  });
});

test("download connect keeps notes already in the Claude file", () => {
  withHome((home) => {
    const file = path.join(home, ".claude", "CLAUDE.md");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "Keep this Claude note.\n", "utf8");
    connectAll(home);
    const text = read(file);
    assert.match(text, /Keep this Claude note/);
    assert.equal(hasRule(file), true);
  });
});

test("download connect keeps notes already in the Codex file", () => {
  withHome((home) => {
    const file = path.join(home, ".codex", "AGENTS.md");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "Keep this Codex note.\n", "utf8");
    connectAll(home);
    const text = read(file);
    assert.match(text, /Keep this Codex note/);
    assert.equal(hasRule(file), true);
  });
});

test("download connect updates a Codex override file when that file already exists", () => {
  withHome((home) => {
    const file = path.join(home, ".codex", "AGENTS.override.md");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "Override stays.\n", "utf8");
    connectAll(home);
    const text = read(file);
    assert.match(text, /Override stays/);
    assert.equal(hasRule(file), true);
  });
});

test("every catalog agent is marked connected after download connect", () => {
  withHome((home) => {
    connectAll(home);
    assert.equal(connected(home), true);
    for (const label of CONNECT_AGENTS) {
      for (const file of ruleFiles([label], home)) {
        assert.equal(hasRule(file.file), true, `${label} ${homePlace(file.file, home)}`);
      }
    }
  });
});

test("Cursor uses the same always-on rule file as Grok Build", () => {
  withHome((home) => {
    const grok = ruleDocuments(["Grok Build"], home)[0];
    const cursor = ruleDocuments(["Cursor"], home)[0];
    assert.equal(grok.file, cursor.file);
    assert.match(homePlace(cursor.file, home), /~\/.cursor\/rules\/localhost-keepr\.mdc/);
  });
});

test("ChatGPT primary rule is the Codex instruction file", () => {
  withHome((home) => {
    const docs = ruleDocuments(["ChatGPT"], home);
    assert.equal(homePlace(docs[0].file, home), "~/.codex/AGENTS.md");
  });
});

test("T3 Code writes the shared agents file and the provider files", () => {
  withHome((home) => {
    installRules(["T3 Code"], home);
    assert.equal(hasRule(path.join(home, ".agents", "AGENTS.md")), true);
    assert.equal(hasRule(path.join(home, ".claude", "CLAUDE.md")), true);
    assert.equal(hasRule(path.join(home, ".codex", "AGENTS.md")), true);
    assert.equal(hasRule(path.join(home, ".cursor", "rules", "localhost-keepr.mdc")), true);
    assert.equal(hasRule(path.join(home, ".gemini", "AGENTS.md")), true);
  });
});

test("Ghostty connect writes the shared agents file", () => {
  withHome((home) => {
    installRules(["Ghostty"], home);
    assert.equal(hasRule(path.join(home, ".agents", "AGENTS.md")), true);
  });
});

test("named Claude setup does not leave ChatGPT without a file when connect already ran", () => {
  withHome((home) => {
    connectAll(home);
    assert.equal(hasRule(path.join(home, ".codex", "AGENTS.md")), true);
    assert.equal(hasRule(path.join(home, ".claude", "CLAUDE.md")), true);
  });
});

test("rule text still tells agents to claim a free port and stay on this computer", () => {
  withHome((home) => {
    connectAll(home);
    const text = read(path.join(home, ".claude", "CLAUDE.md"));
    assert.match(text, /whatever free port/);
    assert.match(text, /at most 3 ports/);
    assert.match(text, /Do not ask the user to clear ports/);
    assert.match(text, /another machine, stop/);
    assert.match(text, /write it with ~/);
    assert.equal(text.includes(home), false);
  });
});

test("website setup connects AIs when no agent name is passed", () => {
  const text = fs.readFileSync(path.join(root, "lib", "install.js"), "utf8");
  assert.match(text, /connectAll\(\)/);
  assert.match(text, /if \(ai && agents.length\) installRules\(agents\)/);
});

test("opening Porthold connects the AIs on this computer", () => {
  const text = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(text, /connectAll\(\)/);
  assert.match(text, /saveAgents\(CONNECT_AGENTS\)/);
});

test("the Windows installer still runs setup on this PC", () => {
  const text = fs.readFileSync(path.join(root, "install.ps1"), "utf8");
  assert.match(text, /node keepr\.mjs setup/);
  assert.match(text, /Windows PC itself/);
});

test("the Mac installer still runs setup on this Mac", () => {
  const text = fs.readFileSync(path.join(root, "install.sh"), "utf8");
  assert.match(text, /node keepr\.mjs setup/);
  assert.match(text, /Mac itself/);
});

test("the Windows zip installer runs setup with no agent name so connect can run", () => {
  const pack = fs.readFileSync(path.join(root, "scripts", "pack.mjs"), "utf8");
  assert.match(pack, /Install Porthold\.cmd/);
  assert.match(pack, /install\.ps1/);
});

test("connected rule paths stay under the home folder with a tilde", () => {
  withHome((home) => {
    for (const doc of ruleDocuments(CONNECT_AGENTS, home)) {
      assert.equal(homePlace(doc.file, home).startsWith("~/"), true);
      assert.equal(homePlace(doc.file, home).includes(path.basename(home)), false);
    }
  });
});

test("a Windows download from the site connects Claude, Grok Build, and ChatGPT", async () => {
  const response = await fetch("http://127.0.0.1:3002/downloads/Porthold-Windows.zip", { cache: "no-store" });
  assert.equal(response.status, 200);
  const zip = Buffer.from(await response.arrayBuffer());
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-win-dl-"));
  const home = tempHome();
  try {
    const zipPath = path.join(work, "Porthold-Windows.zip");
    fs.writeFileSync(zipPath, zip);
    execFileSync("powershell", ["-NoProfile", "-Command", `Expand-Archive -LiteralPath ${JSON.stringify(zipPath)} -DestinationPath ${JSON.stringify(work)} -Force`]);
    const unpacked = path.join(work, "Porthold");
    assert.equal(fs.existsSync(path.join(unpacked, "lib", "connect.js")), true);
    assert.equal(fs.existsSync(path.join(unpacked, "Install Porthold.cmd")), true);
    const script = `
      import { connectAll, connected } from ${JSON.stringify(pathToFileURL(path.join(unpacked, "lib", "rules.js")).href)};
      import fs from "node:fs";
      import path from "node:path";
      const home = ${JSON.stringify(home)};
      connectAll(home);
      const files = [
        [".cursor", "rules", "localhost-keepr.mdc"],
        [".claude", "CLAUDE.md"],
        [".codex", "AGENTS.md"],
        [".agents", "AGENTS.md"],
        [".gemini", "AGENTS.md"],
      ];
      for (const parts of files) {
        const text = fs.readFileSync(path.join(home, ...parts), "utf8");
        if (!text.includes("Porthold") || !text.includes("keepr.mjs")) process.exit(2);
      }
      if (!connected(home)) process.exit(3);
    `;
    const runner = path.join(work, "check-connect.mjs");
    fs.writeFileSync(runner, script);
    execFileSync(process.execPath, [runner], { cwd: unpacked });
    assert.equal(hasRule(path.join(home, ".cursor", "rules", "localhost-keepr.mdc")), true);
    assert.equal(hasRule(path.join(home, ".claude", "CLAUDE.md")), true);
    assert.equal(hasRule(path.join(home, ".codex", "AGENTS.md")), true);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("the downloaded Windows zip tells Grok Build, Claude, and ChatGPT to claim ports", async () => {
  const response = await fetch("http://127.0.0.1:3002/downloads/Porthold-Windows.zip", { cache: "no-store" });
  const zip = Buffer.from(await response.arrayBuffer());
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-win-rules-"));
  const home = tempHome();
  try {
    const zipPath = path.join(work, "Porthold-Windows.zip");
    fs.writeFileSync(zipPath, zip);
    execFileSync("powershell", ["-NoProfile", "-Command", `Expand-Archive -LiteralPath ${JSON.stringify(zipPath)} -DestinationPath ${JSON.stringify(work)} -Force`]);
    const unpacked = path.join(work, "Porthold");
    const runner = path.join(work, "write-rules.mjs");
    fs.writeFileSync(
      runner,
      `import { connectAll } from ${JSON.stringify(pathToFileURL(path.join(unpacked, "lib", "rules.js")).href)};\nconnectAll(${JSON.stringify(home)});\n`,
    );
    execFileSync(process.execPath, [runner], { cwd: unpacked });
    assert.match(read(path.join(home, ".cursor", "rules", "localhost-keepr.mdc")), /setup --ai "Grok Build"/);
    assert.match(read(path.join(home, ".claude", "CLAUDE.md")), /setup --ai "Claude"/);
    assert.match(read(path.join(home, ".codex", "AGENTS.md")), /keepr\.mjs claim/);
    assert.match(read(path.join(home, ".agents", "AGENTS.md")), /T3 Code|Ghostty|ChatGPT|claim/);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});
