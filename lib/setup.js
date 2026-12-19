import path from "node:path";
import { PORTHOLD_PORT, REPO_URL } from "./constants.js";

export const AGENTS = ["Grok Build", "Claude", "Codex"];

// The folder is chosen once per computer and is not a download or temp directory.
export function permanentFolder({ platform, home, localAppData }) {
  if (platform === "win32") return path.join(localAppData, "Programs", "Porthold");
  return path.join(home, "Applications", "Porthold");
}

export function resolveAppFolder({ platform, home, localAppData, here, exists }) {
  const folder = permanentFolder({ platform, home, localAppData });
  if (exists(path.join(folder, "server.js"))) return folder;
  return here;
}

export function downloadPrompt(url = REPO_URL) {
  const lines = ["Download this GitHub repo into the Porthold folder and leave it there."];
  if (url) lines.push(url);
  lines.push(
    "On a Mac, the folder is Applications/Porthold inside the home directory. It stays there.",
    "On Windows, the folder is Porthold inside the Programs folder in Local AppData. It stays there.",
    "Then run this in that folder:",
    "node keepr.mjs setup",
  );
  return lines.join("\n");
}

export function usePrompt() {
  return `Run node keepr.mjs setup in the Porthold folder. That installs the app, starts it, and keeps it on this computer. Use Porthold before you start any local website. Claim a port, then start the server on that port. The sheet is http://127.0.0.1:${PORTHOLD_PORT}.`;
}

export function otherAgentPrompt() {
  return `Use Porthold for localhost on this computer. Open http://127.0.0.1:${PORTHOLD_PORT}. Claim a port before you start a dev server. On a Mac the folder is Applications/Porthold in the home directory. On Windows the folder is Porthold in the Programs folder inside Local AppData.`;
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
    "Do not show the home directory, Local AppData, or the user name.",
  ].join("\n");
}

export function setupPayload() {
  return {
    download: downloadPrompt(),
    use: usePrompt(),
    other: otherAgentPrompt(),
    existing: AGENTS.map((ai) => ({ ai, text: existingPortsPrompt(ai) })),
  };
}
