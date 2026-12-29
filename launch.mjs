import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { PORTHOLD_PORT } from "./lib/constants.js";
import { macAppBundle, resolveAppFolder } from "./lib/setup.js";

const execFileAsync = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));
const page = `http://127.0.0.1:${PORTHOLD_PORT}/`;

export function appFolder() {
  return resolveAppFolder({
    platform: process.platform,
    home: os.homedir(),
    localAppData: process.env.LOCALAPPDATA || "",
    here,
    exists: existsSync,
  });
}

export function browserCandidates({
  localAppData = process.env.LOCALAPPDATA || "",
  programFiles = process.env.ProgramFiles || "",
  programFilesX86 = process.env["ProgramFiles(x86)"] || "",
  exists = existsSync,
} = {}) {
  return [
    path.join(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe"),
    path.join(programFiles, "Microsoft", "Edge", "Application", "msedge.exe"),
    path.join(localAppData, "Google", "Chrome", "Application", "chrome.exe"),
    path.join(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
  ].filter((file) => file && exists(file));
}

async function isUp() {
  try {
    const response = await fetch(page, { signal: AbortSignal.timeout(700) });
    return response.status < 500;
  } catch {
    return false;
  }
}

async function listenerPid() {
  const args = process.platform === "win32" ? ["-ano"] : ["-an", "-p", "tcp"];
  const { stdout } = await execFileAsync("netstat", args, { timeout: 8000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
  for (const line of stdout.split(/\r?\n/)) {
    if (!/LISTEN/i.test(line) || !line.includes(String(PORTHOLD_PORT))) continue;
    const parts = line.trim().split(/\s+/);
    const pid = Number(parts[parts.length - 1]);
    if (Number.isInteger(pid) && pid > 0) return pid;
  }
  return 0;
}

export async function restartServer(folder) {
  if (await isUp()) {
    const pid = await listenerPid();
    if (pid) {
      try {
        process.kill(pid);
      } catch {
        // The old sheet can stay up if this process cannot stop it.
      }
      for (let attempt = 0; attempt < 20; attempt += 1) {
        if (!(await isUp())) break;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
  }
  await ensureServer(folder);
}

export async function ensureServer(folder) {
  if (await isUp()) return;
  const child = spawn(process.execPath, ["server.js"], {
    cwd: folder,
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  child.unref();
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (await isUp()) return;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error("Porthold did not start.");
}

export function openWindow() {
  const browser = browserCandidates()[0];
  if (process.platform === "win32" && browser) {
    const child = spawn(browser, [`--app=${page}`], { detached: true, stdio: "ignore", windowsHide: true });
    child.unref();
    return;
  }
  if (process.platform === "darwin") {
    const shared = "/Applications/Porthold.app";
    const app = existsSync(shared) ? shared : macAppBundle({ home: os.homedir() });
    if (!existsSync(app)) throw new Error("Porthold.app is missing from Applications. Run setup on this Mac.");
    spawn("open", [app], { detached: true, stdio: "ignore" }).unref();
    return;
  }
  if (process.platform === "win32") {
    spawn("cmd", ["/c", "start", "", page], { detached: true, stdio: "ignore", windowsHide: true }).unref();
    return;
  }
  spawn("xdg-open", [page], { detached: true, stdio: "ignore" }).unref();
}

async function writeShortcut(shortcut, scriptName) {
  const folder = appFolder();
  const script = `
$shell = New-Object -ComObject WScript.Shell
$lnk = $shell.CreateShortcut($env:PORTHOLD_LNK)
$lnk.TargetPath = Join-Path $env:SystemRoot 'System32\\wscript.exe'
$lnk.Arguments = '//B "' + $env:PORTHOLD_VBS + '"'
$lnk.WorkingDirectory = $env:PORTHOLD_HOME
$lnk.WindowStyle = 7
$lnk.Description = 'Porthold'
$lnk.IconLocation = $env:PORTHOLD_ICO
$lnk.Save()
`;
  await execFileAsync("powershell.exe", ["-NoProfile", "-Command", script], {
    env: {
      ...process.env,
      PORTHOLD_LNK: shortcut,
      PORTHOLD_VBS: path.join(folder, scriptName),
      PORTHOLD_HOME: folder,
      PORTHOLD_ICO: path.join(folder, "public", "porthold.ico"),
    },
  });
}

export async function installWindowsApp() {
  if (process.platform !== "win32") return { ok: false, skipped: true };
  const shortcut = path.join(process.env.APPDATA || "", "Microsoft", "Windows", "Start Menu", "Programs", "Porthold.lnk");
  await writeShortcut(shortcut, "open.vbs");
  const startupDir = path.join(process.env.APPDATA || "", "Microsoft", "Windows", "Start Menu", "Programs", "Startup");
  const { mkdirSync } = await import("node:fs");
  mkdirSync(startupDir, { recursive: true });
  await writeShortcut(path.join(startupDir, "Porthold.lnk"), "serve.vbs");
  const pin = `
$apps = New-Object -ComObject Shell.Application
$programs = $apps.Namespace((Split-Path $env:PORTHOLD_LNK))
$item = $programs.ParseName((Split-Path $env:PORTHOLD_LNK -Leaf))
if ($item) {
  foreach ($verb in @($item.Verbs())) {
    $name = $verb.Name -replace '&', ''
    if ($name -match 'Pin to taskbar' -or $name -match 'Pin to Start') { try { $verb.DoIt() } catch {} }
  }
}
`;
  await execFileAsync("powershell.exe", ["-NoProfile", "-Command", pin], {
    env: { ...process.env, PORTHOLD_LNK: shortcut },
  });
  return { ok: true, shortcut };
}

const launchedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (launchedDirectly) {
  await ensureServer(here);
  if (!process.argv.includes("--serve")) openWindow();
}
