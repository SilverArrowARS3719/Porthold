// Builds site/downloads/Porthold-Setup.exe. Needs Windows and Inno Setup 6.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { APP_ENTRIES } from "../lib/install.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const NODE_VERSION = "v22.24.0";
const work = path.join(root, "dist", "win");
const stage = path.join(work, "stage");

if (process.platform !== "win32") throw new Error("Build Porthold-Setup.exe on Windows.");

function findCompiler() {
  const places = [
    path.join(process.env.LOCALAPPDATA || "", "Programs", "Inno Setup 6", "ISCC.exe"),
    path.join(process.env["ProgramFiles(x86)"] || "", "Inno Setup 6", "ISCC.exe"),
    path.join(process.env.ProgramFiles || "", "Inno Setup 6", "ISCC.exe"),
  ];
  const found = places.find((file) => fs.existsSync(file));
  if (!found) throw new Error("Inno Setup 6 is needed to build the installer.");
  return found;
}

async function download(url, dest) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not download ${url}`);
  fs.writeFileSync(dest, Buffer.from(await response.arrayBuffer()));
}

async function runtime() {
  const exe = path.join(work, "node", `node-${NODE_VERSION}-win-x64`, "node.exe");
  if (fs.existsSync(exe)) return exe;
  fs.mkdirSync(work, { recursive: true });
  const zip = path.join(work, "node.zip");
  await download(`https://nodejs.org/dist/${NODE_VERSION}/node-${NODE_VERSION}-win-x64.zip`, zip);
  const sums = await (await fetch(`https://nodejs.org/dist/${NODE_VERSION}/SHASUMS256.txt`)).text();
  const { createHash } = await import("node:crypto");
  const hash = createHash("sha256").update(fs.readFileSync(zip)).digest("hex");
  if (!sums.includes(`${hash}  node-${NODE_VERSION}-win-x64.zip`)) throw new Error("The Node download did not match its checksum.");
  const unzip = spawnSync("powershell", ["-NoProfile", "-Command", `Expand-Archive -LiteralPath "${zip}" -DestinationPath "${path.join(work, "node")}" -Force`], { stdio: "inherit" });
  if (unzip.status !== 0 || !fs.existsSync(exe)) throw new Error("Could not unpack Node.");
  return exe;
}

const node = await runtime();
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });
for (const name of APP_ENTRIES) {
  const from = path.join(root, name);
  if (!fs.existsSync(from)) throw new Error(`Porthold is missing ${name}.`);
  fs.cpSync(from, path.join(stage, name), { recursive: true });
}
// The installer carries its own runtime, so Porthold opens on any Windows PC.
fs.copyFileSync(node, path.join(stage, "node.exe"));
fs.copyFileSync(path.join(root, "public", "porthold.ico"), path.join(stage, "porthold.ico"));

const out = path.join(root, "site", "downloads", "Porthold-Setup.exe");
fs.rmSync(out, { force: true });
const built = spawnSync(findCompiler(), ["/Q", path.join(root, "windows", "Porthold.iss")], { stdio: "inherit", cwd: root });
if (built.status !== 0 || !fs.existsSync(out)) throw new Error("The installer did not build.");
fs.rmSync(path.join(root, "site", "downloads", "Porthold-Windows.zip"), { force: true });
console.log(`Porthold-Setup.exe  ${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);
