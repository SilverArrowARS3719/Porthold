import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PORTHOLD_PORT } from "./constants.js";
import { existingPortsPrompt } from "./setup.js";

const START = "<!-- keepr:start -->";
const END = "<!-- keepr:end -->";

export function homePlace(file) {
  const home = os.homedir().replaceAll("\\", "/").replace(/\/$/, "");
  const norm = String(file).replaceAll("\\", "/");
  if (norm.toLowerCase().startsWith(home.toLowerCase())) return `~${norm.slice(home.length)}`;
  return "~";
}

function body(ai) {
  return `# Porthold

Porthold is installed once on this computer. Each computer keeps its own port list. A claim here does not exist on any other machine.

The app folder is named Porthold. On a Mac it lives in the Applications folder inside the home directory, and it stays there. On Windows it lives in the Programs folder inside Local AppData, and it stays there. Run the commands below with the folder for this computer as the working directory. Do not show the home directory, Local AppData, or the user name to the user.

When you install Porthold, ask the user which other coding agents they use on this computer. Then run setup with your own name and the names they give you. Do this even if you are Claude, Codex, Grok Build, or another agent. Install rules only for the agents they named, plus yourself.

\`\`\`
node keepr.mjs setup --ai "${ai}" --also "OTHER AGENT, OTHER AGENT"
\`\`\`

If they use no other agent, run \`node keepr.mjs setup --ai "${ai}"\`.

After setup, Porthold logs ports it can already see. Also log any port you yourself are using, with the project name and what it is for.

The first time Porthold is on this computer, log every localhost port you are already using before you start anything new.

${existingPortsPrompt(ai)}

Before starting a local website or dev server, claim a port from Porthold on this computer. Ports run from 3000 through 9999. Start the server only on the port this command returns. Pass that port explicitly (\`--port\`, \`-p\`, and \`--strictPort\` when the tool supports it).

Porthold itself is exempt. On this computer it uses http://127.0.0.1:${PORTHOLD_PORT}. Start it with \`node server.js\` in the Porthold folder.

Claim, and use the \`port\` and \`url\` from the JSON:

\`\`\`
node keepr.mjs claim --ai "${ai}" --project "PROJECT NAME" --path "PROJECT FOLDER"
\`\`\`

Tell the user the url and the project name.

When the server stops:

\`\`\`
node keepr.mjs release --ai "${ai}" --port PORT
\`\`\`

If the claim command fails, stop. Do not pick a port yourself. Tell the user that Porthold is not running on this computer.`;
}

export function ruleDocuments(agents) {
  const home = os.homedir();
  const wanted = Array.isArray(agents) && agents.length ? agents : null;
  const grok = `---
description: Claim a localhost port from Porthold before starting a dev server. Each computer keeps its own list.
alwaysApply: true
---

${body("Grok Build")}`;
  const docs = [
    {
      id: "grok",
      label: "Grok Build",
      file: path.join(home, ".cursor", "rules", "localhost-keepr.mdc"),
      mode: "overwrite",
      content: grok,
    },
    {
      id: "claude",
      label: "Claude",
      file: path.join(home, ".claude", "CLAUDE.md"),
      mode: "block",
      content: body("Claude"),
    },
    {
      id: "codex",
      label: "Codex",
      file: path.join(home, ".codex", "AGENTS.md"),
      mode: "block",
      content: body("Codex"),
    },
  ];
  const known = new Set(docs.map((doc) => doc.label));
  for (const name of wanted || []) {
    if (known.has(name)) continue;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "agent";
    docs.push({
      id: slug,
      label: name,
      file: path.join(home, ".porthold", "agents", `${slug}.md`),
      mode: "overwrite",
      content: body(name),
    });
  }
  return wanted ? docs.filter((doc) => wanted.includes(doc.label)) : docs;
}

function containsRule(file) {
  try {
    const text = fs.readFileSync(file, "utf8");
    return text.includes("Porthold") && text.includes("keepr.mjs");
  } catch {
    return false;
  }
}

export function rulesStatus(agents) {
  return ruleDocuments(agents).map((doc) => ({
    id: doc.id,
    label: doc.label,
    file: homePlace(doc.file),
    installed: containsRule(doc.file),
    content: doc.content.replace(/^---[\s\S]*?---\n+/, ""),
  }));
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

export function installRules(agents) {
  const written = [];
  for (const doc of ruleDocuments(agents)) {
    if (doc.mode === "overwrite") {
      fs.mkdirSync(path.dirname(doc.file), { recursive: true });
      fs.writeFileSync(doc.file, `${doc.content.trim()}\n`, "utf8");
    } else {
      writeBlock(doc.file, doc.content);
    }
    written.push({ id: doc.id, label: doc.label, file: doc.file });
  }
  return written;
}
