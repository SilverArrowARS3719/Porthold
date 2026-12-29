import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { installWindowsApp, openWindow, restartServer } from "../launch.mjs";
import { chosenAgents } from "./agents.js";
import { connectAll, installRules } from "./rules.js";
import { AGENTS, askAgentsPrompt, macAppBundle, permanentFolder } from "./setup.js";

export const APP_ENTRIES = ["server.js", "keepr.mjs", "launch.mjs", "open.vbs", "serve.vbs", "install.sh", "install.ps1", "package.json", "README.md", "lib", "public", "mac"];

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

function run(command, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error("Porthold could not build the Mac app."));
    });
  });
}

async function installMac(dest) {
  const apps = path.dirname(dest);
  const bundle = macAppBundle({ home: os.homedir() });
  const command = path.join(apps, "Porthold.command");
  fs.writeFileSync(command, `#!/bin/bash\nopen "$HOME/Applications/Porthold.app"\n`, { mode: 0o755 });
  await run("bash", [path.join(dest, "mac", "build.sh"), dest, bundle], dest);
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

export async function setup({ source, open = true, ai, also } = {}) {
  if (!nodeReady()) throw new Error("Porthold needs Node 18 or newer.");
  if (process.platform !== "win32" && process.platform !== "darwin") {
    throw new Error("Porthold installs on a Mac or a Windows PC. Run this on that computer.");
  }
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
  const agents = chosenAgents({ ai, also });
  if (ai && agents.length) installRules(agents);
  else connectAll();
  if (process.platform === "win32") await installWindowsApp();
  if (process.platform === "darwin") await installMac(dest);
  await restartServer(dest);
  if (open) openWindow();
  return {
    agents: agents.length ? agents : AGENTS,
    asked: Boolean(ai),
    ask: askAgentsPrompt(ai || "YOUR NAME"),
  };
}
