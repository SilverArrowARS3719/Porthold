import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ensureServer, installWindowsApp, openWindow } from "../launch.mjs";
import { installRules } from "./rules.js";
import { AGENTS, existingPortsPrompt, permanentFolder } from "./setup.js";

export const APP_ENTRIES = ["server.js", "keepr.mjs", "launch.mjs", "open.vbs", "serve.vbs", "package.json", "README.md", "lib", "public"];

export function nodeReady(version = process.versions.node) {
  const major = Number(String(version).split(".")[0]);
  return Number.isInteger(major) && major >= 18;
}

export function copyApp(source, dest) {
  if (path.resolve(source) === path.resolve(dest)) return false;
  fs.mkdirSync(dest, { recursive: true });
  for (const name of APP_ENTRIES) {
    const from = path.join(source, name);
    if (!fs.existsSync(from)) throw new Error(`Porthold is missing ${name}.`);
    fs.cpSync(from, path.join(dest, name), { recursive: true });
  }
  return true;
}

function writeNodePath(dest) {
  fs.writeFileSync(path.join(dest, "node-path.txt"), process.execPath, "utf8");
}

function installMac(dest) {
  const apps = path.dirname(dest);
  const command = path.join(apps, "Porthold.command");
  fs.writeFileSync(command, `#!/bin/bash\ncd "$(dirname "$0")/Porthold"\n"${process.execPath}" launch.mjs\n`, { mode: 0o755 });
  const agents = path.join(os.homedir(), "Library", "LaunchAgents");
  fs.mkdirSync(agents, { recursive: true });
  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>porthold</string>
  <key>RunAtLoad</key><true/>
  <key>WorkingDirectory</key><string>${dest}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${process.execPath}</string>
    <string>launch.mjs</string>
    <string>--serve</string>
  </array>
</dict>
</plist>
`;
  const file = path.join(agents, "porthold.plist");
  fs.writeFileSync(file, plist, "utf8");
  spawn("launchctl", ["load", file], { detached: true, stdio: "ignore" }).unref();
}

export async function setup({ source, open = true } = {}) {
  if (!nodeReady()) throw new Error("Porthold needs Node 18 or newer.");
  if (process.platform === "win32" && !process.env.LOCALAPPDATA) {
    throw new Error("Local AppData is missing, so Porthold has nowhere permanent to stay.");
  }
  const dest = permanentFolder({
    platform: process.platform,
    home: os.homedir(),
    localAppData: process.env.LOCALAPPDATA || "",
  });
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  copyApp(source, dest);
  writeNodePath(dest);
  installRules();
  if (process.platform === "win32") await installWindowsApp();
  if (process.platform === "darwin") installMac(dest);
  await ensureServer(dest);
  if (open) openWindow();
  return {
    agents: AGENTS,
    prompts: AGENTS.map((ai) => existingPortsPrompt(ai)),
  };
}
