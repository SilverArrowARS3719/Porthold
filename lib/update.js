import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copyApp } from "./install.js";
import { REPO_ZIP, UPDATE_FEED } from "./constants.js";
import { macAppBundle } from "./setup.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export function currentVersion(folder = root) {
  const pkg = JSON.parse(fs.readFileSync(path.join(folder, "package.json"), "utf8"));
  return String(pkg.version || "0.0.0");
}

export function newerThan(latest, current) {
  const a = String(latest).split(".").map((part) => Number(part) || 0);
  const b = String(current).split(".").map((part) => Number(part) || 0);
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i += 1) {
    if ((a[i] || 0) > (b[i] || 0)) return true;
    if ((a[i] || 0) < (b[i] || 0)) return false;
  }
  return false;
}

function feedUrl() {
  return process.env.PORTHOLD_UPDATE_FEED || UPDATE_FEED;
}

async function readFeed() {
  const local = path.join(root, "update-feed.json");
  if (fs.existsSync(local)) {
    return JSON.parse(fs.readFileSync(local, "utf8"));
  }
  const response = await fetch(feedUrl(), { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("Porthold could not check for updates.");
  return response.json();
}

export async function checkUpdate(folder = root) {
  const current = currentVersion(folder);
  try {
    const feed = await readFeed();
    const latest = String(feed.version || current);
    const manual = false;
    return {
      ok: true,
      current,
      latest,
      available: !manual && newerThan(latest, current),
      notes: feed.notes || "",
      windows: feed.windows || "",
      mac: feed.mac || "",
    };
  } catch {
    return { ok: true, current, latest: current, available: false, notes: "", windows: "", mac: "" };
  }
}

export function passwordRequired(password) {
  return String(password || "").length > 0;
}

export function checkPassword(password, username = os.userInfo().username) {
  if (!passwordRequired(password)) {
    throw new Error("Please type in your password to update the app.");
  }
  if (process.platform === "win32") {
    const script = `
$pass = [Console]::In.ReadToEnd()
Add-Type -AssemblyName System.DirectoryServices.AccountManagement
$ok = $false
foreach ($kind in @("Machine", "Domain")) {
  try {
    $ctx = New-Object System.DirectoryServices.AccountManagement.PrincipalContext([System.DirectoryServices.AccountManagement.ContextType]::$kind)
    if ($ctx.ValidateCredentials($env:USERNAME, $pass)) { $ok = $true; break }
  } catch {}
}
if (-not $ok) { exit 2 }
`;
    const result = spawnSync("powershell", ["-NoProfile", "-Command", script], {
      input: String(password),
      encoding: "utf8",
      windowsHide: true,
    });
    if (result.status !== 0) throw new Error("That password did not match. Please type in your password to update the app.");
    return true;
  }
  if (process.platform === "darwin") {
    const result = spawnSync("dscl", [".", "-authonly", username, String(password)], { encoding: "utf8" });
    if (result.status !== 0) throw new Error("That password did not match. Please type in your password to update the app.");
    return true;
  }
  throw new Error("Porthold updates on a Mac or a Windows PC.");
}

function downloadFile(url, dest) {
  return fetch(url, { signal: AbortSignal.timeout(30000) }).then(async (response) => {
    if (!response.ok) throw new Error("Porthold could not download the update.");
    fs.writeFileSync(dest, Buffer.from(await response.arrayBuffer()));
  });
}

function extractZip(zipPath, dest) {
  fs.mkdirSync(dest, { recursive: true });
  if (process.platform === "win32") {
    const result = spawnSync(
      "powershell",
      ["-NoProfile", "-Command", `Expand-Archive -Path ${JSON.stringify(zipPath)} -DestinationPath ${JSON.stringify(dest)} -Force`],
      { encoding: "utf8", windowsHide: true },
    );
    if (result.status !== 0) throw new Error("Porthold could not open the update.");
    return;
  }
  const result = spawnSync("unzip", ["-o", zipPath, "-d", dest], { encoding: "utf8" });
  if (result.status !== 0) throw new Error("Porthold could not open the update.");
}

function findApp(folder) {
  if (fs.existsSync(path.join(folder, "server.js"))) return folder;
  for (const name of fs.readdirSync(folder)) {
    const next = path.join(folder, name);
    if (fs.statSync(next).isDirectory() && fs.existsSync(path.join(next, "server.js"))) return next;
  }
  throw new Error("The update is missing Porthold.");
}

function zipUrl(file) {
  const raw = String(file || "");
  if (raw.endsWith(".zip") || raw.endsWith(".ZIP")) return raw;
  if (/github\.com\/.+\/Porthold\/?$/i.test(raw) || !raw) return REPO_ZIP;
  return raw;
}

function pullGit(folder) {
  if (!fs.existsSync(path.join(folder, ".git"))) return false;
  const result = spawnSync("git", ["-C", folder, "pull", "--ff-only"], { encoding: "utf8", windowsHide: true });
  return result.status === 0;
}

function rebuildMac(folder) {
  if (process.platform !== "darwin") return;
  const bundle = macAppBundle({ home: os.homedir() });
  const result = spawnSync("bash", [path.join(folder, "mac", "build.sh"), folder, bundle], {
    cwd: folder,
    encoding: "utf8",
  });
  if (result.status !== 0) throw new Error("Porthold updated, but the Mac app could not be rebuilt.");
}

export async function applyUpdate({ password, folder = root } = {}) {
  checkPassword(password);
  const update = await checkUpdate(folder);
  if (!update.available) return { ok: true, updated: false, version: update.current, message: "Porthold is already up to date." };
  if (pullGit(folder)) {
    rebuildMac(folder);
    return { ok: true, updated: true, version: currentVersion(folder), message: "Porthold is updated. The sheet will reopen." };
  }
  const file = zipUrl(process.platform === "darwin" ? update.mac : update.windows);
  if (!file) throw new Error("The update file is missing.");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "porthold-update-"));
  try {
    const zipPath = path.join(work, "update.zip");
    const sourceUrl = /^https?:/i.test(file) ? file : new URL(file, feedUrl()).href;
    if (fs.existsSync(file)) fs.copyFileSync(file, zipPath);
    else await downloadFile(sourceUrl, zipPath);
    const extracted = path.join(work, "open");
    extractZip(zipPath, extracted);
    copyApp(findApp(extracted), folder);
    rebuildMac(folder);
    return { ok: true, updated: true, version: update.latest, message: "Porthold is updated. The sheet will reopen." };
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}
