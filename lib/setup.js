import path from "node:path";
import { CONNECT_AGENTS } from "./connect.js";
import { PORTHOLD_PORT, REPO_URL } from "./constants.js";

export const AGENTS = CONNECT_AGENTS;

export const INSTALL_HERE =
  "Install Porthold on the Mac or Windows PC the user is using. If this chat is running on another machine, stop. Do not clone or start Porthold on a remote or cloud computer.";

export const FOLDER_WORDS =
  "When you mention a folder, write it with ~. Leave out the account name and any full personal path.";

export const ASK_AIS = "What other AIs do you use on this computer?";

// The folder is chosen once per computer and is not a download or temp directory.
export function permanentFolder({ platform, home, localAppData }) {
  if (platform === "win32") return path.join(localAppData, "Programs", "Porthold");
  if (platform === "darwin") return path.join(home, "Applications", "Porthold");
  throw new Error("Porthold installs on a Mac or a Windows PC. Run this on that computer.");
}

export function macAppBundle({ home }) {
  return path.join(home, "Applications", "Porthold.app");
}

export function resolveAppFolder({ platform, home, localAppData, here, exists }) {
  const folder = permanentFolder({ platform, home, localAppData });
  if (exists(path.join(folder, "server.js"))) return folder;
  return here;
}

export function askAgentsPrompt(ai = "YOUR NAME") {
  return [
    ASK_AIS,
    "Wait for the answer. Do not guess.",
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
    "On a Mac, the folder is Applications/Porthold inside the home directory. It stays there. Setup also puts Porthold.app in that Applications folder.",
    "On Windows, the folder is Porthold inside the Programs folder in Local AppData. It stays there.",
    ASK_AIS,
    "Wait for the answer. Do not guess.",
    "Then run this in that folder:",
    'node keepr.mjs setup --ai "YOUR NAME" --also "OTHER AGENT, OTHER AGENT"',
    FOLDER_WORDS,
  );
  return lines.join("\n");
}

export function usePrompt() {
  return `${ASK_AIS} Ask this only while installing. Wait for the answer. Do not guess. Then run node keepr.mjs setup --ai "YOUR NAME" --also "OTHER AGENT" in the Porthold folder. That installs the app, writes rules for those agents, and keeps Porthold on this computer. Claim a port before you start any local website. Use whatever free port Porthold returns. Do not ask the user to clear ports. Each AI may hold at most 3 ports. A logged port stays logged until it is cleared in Porthold. On a Mac, open Porthold from Applications or the Dock. On Windows, the sheet is http://127.0.0.1:${PORTHOLD_PORT}. ${INSTALL_HERE}`;
}

export function otherAgentPrompt() {
  return `Use Porthold for localhost on this computer. Claim a port before you start a dev server. Use whatever free port Porthold returns. Do not ask the user to clear ports. Each AI may hold at most 3 ports. On a Mac, open Porthold from Applications or the Dock. The folder is Applications/Porthold in the home directory. On Windows, open http://127.0.0.1:${PORTHOLD_PORT}. The folder is Porthold in the Programs folder inside Local AppData. ${INSTALL_HERE}`;
}

export function setupPayload() {
  return {
    download: downloadPrompt(),
    use: usePrompt(),
    other: otherAgentPrompt(),
    ask: askAgentsPrompt(),
    question: ASK_AIS,
  };
}
