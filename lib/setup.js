import path from "node:path";
import { PORTHOLD_PORT, REPO_URL } from "./constants.js";

export const AGENTS = ["Grok Build", "Claude", "Codex"];

export const INSTALL_HERE =
  "Install Porthold on the Mac or Windows PC the user is using. If this chat is running on another machine, stop. Do not clone or start Porthold on a remote or cloud computer.";

export const FOLDER_WORDS =
  "When you mention a folder, write it with ~. Leave out the account name and any full personal path.";

// The folder is chosen once per computer and is not a download or temp directory.
export function permanentFolder({ platform, home, localAppData }) {
  if (platform === "win32") return path.join(localAppData, "Programs", "Porthold");
  if (platform === "darwin") return path.join(home, "Applications", "Porthold");
  throw new Error("Porthold installs on a Mac or a Windows PC. Run this on that computer.");
}

export function resolveAppFolder({ platform, home, localAppData, here, exists }) {
  const folder = permanentFolder({ platform, home, localAppData });
  if (exists(path.join(folder, "server.js"))) return folder;
  return here;
}

export function askAgentsPrompt(ai = "YOUR NAME") {
  return [
    "Ask the user which other coding agents they use on this computer.",
    "Then, in the Porthold folder, run:",
    `node keepr.mjs setup --ai "${ai}" --also "OTHER AGENT, OTHER AGENT"`,
    "If they use no other agent, run:",
    `node keepr.mjs setup --ai "${ai}"`,
  ].join("\n");
}

export function downloadPrompt(url = REPO_URL) {
  const lines = [
    INSTALL_HERE,
    "Download this GitHub repo into the Porthold folder and leave it there.",
  ];
  if (url) lines.push(url);
  lines.push(
    "On a Mac, the folder is Applications/Porthold inside the home directory. It stays there.",
    "On Windows, the folder is Porthold inside the Programs folder in Local AppData. It stays there.",
    "Ask the user which other coding agents they use on this computer.",
    "Then run this in that folder:",
    'node keepr.mjs setup --ai "YOUR NAME" --also "OTHER AGENT, OTHER AGENT"',
    FOLDER_WORDS,
  );
  return lines.join("\n");
}

export function usePrompt() {
  return `Ask which other coding agents are used on this computer. Then run node keepr.mjs setup --ai "YOUR NAME" --also "OTHER AGENT" in the Porthold folder. That installs the app, writes rules for those agents, logs ports already in use, and keeps Porthold on this computer. Claim a port before you start any local website. The sheet is http://127.0.0.1:${PORTHOLD_PORT}. ${INSTALL_HERE}`;
}

export function otherAgentPrompt() {
  return `Use Porthold for localhost on this computer. Open http://127.0.0.1:${PORTHOLD_PORT}. Claim a port before you start a dev server. On a Mac the folder is Applications/Porthold in the home directory. On Windows the folder is Porthold in the Programs folder inside Local AppData. ${INSTALL_HERE}`;
}

export function existingPortsPrompt(ai) {
  return [
    `Porthold is now on this computer. You are ${ai}.`,
    "Log every localhost port you are already using, from 3000 through 9999.",
    "For each port, claim it with your name, the project name, and the port number.",
    "From the Porthold folder, run:",
    `node keepr.mjs claim --ai "${ai}" --project "PROJECT NAME" --port PORT`,
    "On a Mac, the Porthold folder is Applications/Porthold in the home directory, and it stays there.",
    "On Windows, the Porthold folder is Porthold in the Programs folder inside Local AppData, and it stays there.",
    FOLDER_WORDS,
  ].join("\n");
}

export function setupPayload() {
  return {
    download: downloadPrompt(),
    use: usePrompt(),
    other: otherAgentPrompt(),
    existing: AGENTS.map((ai) => ({ ai, text: existingPortsPrompt(ai) })),
    ask: askAgentsPrompt(),
  };
}
