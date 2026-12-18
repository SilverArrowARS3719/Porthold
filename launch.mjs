import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { PORTHOLD_PORT } from "./lib/constants.js";
import { resolveAppFolder } from "./lib/setup.js";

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

function browserCandidates() {
  const local = process.env.LOCALAPPDATA || "";
  const programFiles = process.env.ProgramFiles || "";
  const programFilesX86 = process.env["ProgramFiles(x86)"] || "";
  return [
    path.join(local, "Google", "Chrome", "Application", "chrome.exe"),
    path.join(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
    path.join(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe"),
    path.join(programFiles, "Microsoft", "Edge", "Application", "msedge.exe"),
  ].filter((file) => file && existsSync(file));
}

async function isUp() {
  try {
    const response = await fetch(page, { signal: AbortSignal.timeout(700) });
    return response.status < 500;
  } catch {
    return false;
  }
}

async function ensureServer(folder) {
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

function openWindow() {
  const browser = browserCandidates()[0];
  if (process.platform === "win32" && browser) {
    const child = spawn(browser, [`--app=${page}`], { detached: true, stdio: "ignore", windowsHide: true });
    child.unref();
    return;
  }
  if (process.platform === "darwin") {
    spawn("open", [page], { detached: true, stdio: "ignore" }).unref();
    return;
  }
  if (process.platform === "win32") {
    spawn("cmd", ["/c", "start", "", page], { detached: true, stdio: "ignore", windowsHide: true }).unref();
    return;
  }
  spawn("xdg-open", [page], { detached: true, stdio: "ignore" }).unref();
}

export async function installWindowsApp() {
  if (process.platform !== "win32") return { ok: false, skipped: true };
  const folder = appFolder();
  const shortcut = path.join(process.env.APPDATA || "", "Microsoft", "Windows", "Start Menu", "Programs", "Porthold.lnk");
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
  await execFileAsync("powershell.exe", ["-NoProfile", "-Command", script], {
    env: {
      ...process.env,
      PORTHOLD_LNK: shortcut,
      PORTHOLD_VBS: path.join(folder, "open.vbs"),
      PORTHOLD_HOME: folder,
      PORTHOLD_ICO: path.join(folder, "public", "porthold.ico"),
    },
  });
  return { ok: true, shortcut };
}

const launchedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (launchedDirectly) {
  await ensureServer(here);
  openWindow();
}
