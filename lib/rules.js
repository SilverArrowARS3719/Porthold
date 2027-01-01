import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { CONNECT_AGENTS, allTargets, extraCodexOverride, primaryTarget, targetsFor } from "./connect.js";
import { PORTHOLD_PORT } from "./constants.js";
import { allConnectAgents } from "./custom-agents.js";
import { defaultAppFolder, foundOnComputer, mcpSnippet, mcpStatus, writeMcp } from "./mcp-config.js";
import { ASK_AIS, FOLDER_WORDS, INSTALL_HERE } from "./setup.js";

const START = "<!-- keepr:start -->";
const END = "<!-- keepr:end -->";

export function homePlace(file, home = os.homedir()) {
  const root = String(home).replaceAll("\\", "/").replace(/\/$/, "");
  const norm = String(file).replaceAll("\\", "/");
  if (norm.toLowerCase().startsWith(root.toLowerCase())) return `~${norm.slice(root.length)}`;
  return "~";
}

function body(ai) {
  return `# Porthold

Porthold is installed once on this computer. Each computer keeps its own port list. A claim here does not exist on any other machine.

The app folder is named Porthold. On a Mac it lives in the Applications folder inside the home directory, and it stays there. Open Porthold.app from Applications or the Dock to see the port sheet. On Windows it lives in the Programs folder inside Local AppData, and it stays there. Run the commands below with the folder for this computer as the working directory. ${FOLDER_WORDS}

${INSTALL_HERE}

Ask the user this question only when you are installing Porthold on this computer: ${ASK_AIS}
Wait for the answer. Do not guess. Do not ask this again after Porthold is already installed. Then run setup with your own name and the names they give you. Do this even if you are Claude, Codex, Grok Build, or another agent. Install rules only for the agents they named, plus yourself.

\`\`\`
node keepr.mjs setup --ai "${ai}" --also "OTHER AGENT, OTHER AGENT"
\`\`\`

If they use no other agent, run \`node keepr.mjs setup --ai "${ai}"\`.

Porthold itself watches which ports are in use and which AI and project hold them. Do not scan localhost yourself. Claim a port only when you are about to start a local website or dev server.

Before starting a local website or dev server, claim a port from Porthold on this computer. Ports run from 3000 through 9999. Each AI may hold at most 3 ports on this computer. Do not ask for a particular port. Use whatever free port Porthold returns. If a port is taken or held, use the free port from the claim. Do not ask the user to clear ports. If this project already has a port, use that port. If this AI already holds 3 ports and this project does not already have one, stop. Do not start another local server. Do not ask the user to clear ports. If a port was logged once, it stays logged even after the server stops. Start the server only on the port this command returns. Pass that port explicitly (\`--port\`, \`-p\`, and \`--strictPort\` when the tool supports it).

Porthold itself is exempt. On this computer it uses http://127.0.0.1:${PORTHOLD_PORT}. Start it with \`node server.js\` in the Porthold folder. On a Mac, opening Porthold.app also starts it.

Claim, and use the \`port\` and \`url\` from the JSON:

\`\`\`
node keepr.mjs claim --ai "${ai}" --project "PROJECT NAME" --path "PROJECT FOLDER"
\`\`\`

On a Mac, if the node command is missing, use the copy inside that same folder: \`./node keepr.mjs claim ...\`.

If this computer offers Porthold MCP tools, claim_port and list_ports do the same job as that command. Still use the port they return.

Tell the user the url, the project name, and what the project is for.

When the server stops, leave the port logged. Only the person using this computer can clear it in Porthold.

If the claim command fails, stop. Do not pick a port yourself. Do not ask the user to clear ports. If the error says this AI already holds too many ports, stop. Otherwise tell the user that Porthold is not running on this computer.`;
}

function grokFront() {
  return `---
description: Claim a localhost port from Porthold before starting a dev server. Each computer keeps its own list.
alwaysApply: true
---

`;
}

function alwaysFront() {
  return `---
trigger: always_on
description: Claim a localhost port from Porthold before starting a dev server.
---

`;
}

function contentFor(target) {
  const text = body(target.label);
  if (target.grok) return `${grokFront()}${text}`;
  if (target.frontmatter) return `${alwaysFront()}${text}`;
  return text;
}

function decorate(target) {
  return { ...target, content: contentFor(target) };
}

export function ruleFiles(agents, home = os.homedir()) {
  const files = allTargets(agents, home).map(decorate);
  const override = extraCodexOverride(home);
  const wantsCodex = files.some((file) => file.file === path.join(home, ".codex", "AGENTS.md"));
  if (wantsCodex && fs.existsSync(override)) {
    files.push({
      id: "codex-override",
      label: files.find((file) => file.label === "Codex" || file.label === "ChatGPT")?.label || "Codex",
      file: override,
      mode: "block",
      content: body("Codex"),
    });
  }
  return files;
}

export function ruleDocuments(agents, home = os.homedir()) {
  const wanted = Array.isArray(agents) && agents.length ? agents : CONNECT_AGENTS;
  return wanted.map((label) => decorate({ ...primaryTarget(label, home), label }));
}

function containsRule(file) {
  try {
    const text = fs.readFileSync(file, "utf8");
    return text.includes("Porthold") && text.includes("keepr.mjs");
  } catch {
    return false;
  }
}

export function rulesStatus(agents, home = os.homedir()) {
  return ruleDocuments(agents, home).map((doc) => {
    const files = ruleFiles([doc.label], home);
    return {
      id: doc.id,
      label: doc.label,
      file: homePlace(doc.file, home),
      installed: files.every((file) => containsRule(file.file)),
      content: doc.content.replace(/^---[\s\S]*?---\n+/, ""),
    };
  });
}

function writeBlock(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let current = "";
  try {
    current = fs.readFileSync(file, "utf8");
  } catch {
    current = "";
  }
  const wrapped = `${START}\n${content.trim()}\n${END}\n`;
  const pattern = /<!-- keepr:start -->[\s\S]*?<!-- keepr:end -->\n?/;
  const next = pattern.test(current)
    ? current.replace(pattern, wrapped)
    : `${current.trim() ? `${current.trimEnd()}\n\n` : ""}${wrapped}`;
  fs.writeFileSync(file, next, "utf8");
}

function removeBlock(file) {
  let current = "";
  try {
    current = fs.readFileSync(file, "utf8");
  } catch {
    return;
  }
  const pattern = /<!-- keepr:start -->[\s\S]*?<!-- keepr:end -->\n?/;
  if (!pattern.test(current)) return;
  const next = current.replace(pattern, "").trim();
  fs.writeFileSync(file, next ? `${next}\n` : "", "utf8");
}

function writeDoc(doc) {
  if (doc.mode === "overwrite") {
    fs.mkdirSync(path.dirname(doc.file), { recursive: true });
    fs.writeFileSync(doc.file, `${doc.content.trim()}\n`, "utf8");
  } else {
    writeBlock(doc.file, doc.content);
  }
}

export function installRules(agents, home = os.homedir(), folder = defaultAppFolder(), options = {}) {
  const written = [];
  const wanted = Array.isArray(agents) && agents.length ? agents : null;
  for (const doc of ruleFiles(wanted, home)) {
    writeDoc(doc);
    written.push({ id: doc.id, label: doc.label, file: doc.file });
  }
  if (wanted && options.replace !== false) {
    const keep = new Set(ruleFiles(wanted, home).map((doc) => doc.file.toLowerCase()));
    for (const doc of ruleFiles(CONNECT_AGENTS, home)) {
      if (keep.has(doc.file.toLowerCase())) continue;
      if (doc.mode === "block") removeBlock(doc.file);
      else if (containsRule(doc.file)) fs.rmSync(doc.file, { force: true });
    }
  }
  writeMcp(wanted || CONNECT_AGENTS, home, folder);
  return written;
}

export function connectAll(home = os.homedir(), folder = defaultAppFolder()) {
  return installRules(allConnectAgents(home), home, folder);
}

export function connected(home = os.homedir()) {
  return allConnectAgents(home).every((label) => {
    const rules = ruleFiles([label], home).every((file) => containsRule(file.file));
    return rules && mcpStatus(label, home).installed;
  });
}

function seenFile(home) {
  return path.join(home, ".local-host-keepr", "connect.json");
}

export function connectSeen(home = os.homedir()) {
  try {
    return JSON.parse(fs.readFileSync(seenFile(home), "utf8")).seen === true;
  } catch {
    return false;
  }
}

export function markConnectSeen(home = os.homedir()) {
  fs.mkdirSync(path.dirname(seenFile(home)), { recursive: true });
  fs.writeFileSync(seenFile(home), `${JSON.stringify({ seen: true }, null, 2)}\n`, "utf8");
  return true;
}

export function connectBoard(home = os.homedir(), folder = defaultAppFolder()) {
  return {
    ok: true,
    seen: connectSeen(home),
    snippet: mcpSnippet(folder),
    agents: allConnectAgents(home).map((label) => {
      const rules = ruleFiles([label], home).every((file) => containsRule(file.file));
      const mcp = mcpStatus(label, home);
      const found = foundOnComputer(label, home);
      const connectedNow = rules && mcp.installed;
      return {
        label,
        found,
        rules,
        mcp: mcp.needed ? mcp.installed : null,
        connected: connectedNow,
        custom: !CONNECT_AGENTS.includes(label),
        how: mcp.needed ? "Rules and MCP" : "Rules",
        files: [
          ...ruleFiles([label], home).map((file) => homePlace(file.file, home)),
          ...mcp.files.map((item) => homePlace(item.file, home)),
        ],
      };
    }),
  };
}
