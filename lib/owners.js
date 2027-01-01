import { execFile } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { inRange } from "./constants.js";
import { normalizeAgent } from "./agents.js";

const execFileAsync = promisify(execFile);
const cwdHelper = path.join(path.dirname(fileURLToPath(import.meta.url)), "cwd-win.ps1");
const GENERIC = /^(vite|next|webpack|react-scripts|astro|remix|nuxt|ng|angular|node|npm|npx|python|python3|bin|dist|src|lib|server|index)$/i;

function portOf(token) {
  const colon = token.lastIndexOf(":");
  if (colon !== -1) return Number(token.slice(colon + 1));
  const dot = token.lastIndexOf(".");
  if (dot !== -1) return Number(token.slice(dot + 1));
  return NaN;
}

export function portsFromNetstat(stdout) {
  const found = new Map();
  for (const line of String(stdout || "").split(/\r?\n/)) {
    if (!/LISTEN/i.test(line)) continue;
    const parts = line.trim().split(/\s+/);
    const pid = Number(parts[parts.length - 1]);
    for (const token of parts) {
      const port = portOf(token);
      if (inRange(port)) {
        found.set(port, Number.isInteger(pid) ? pid : 0);
        break;
      }
    }
  }
  return found;
}

export async function listeningPids() {
  if (process.platform === "win32") {
    const { stdout } = await execFileAsync("netstat", ["-ano"], {
      timeout: 8000,
      windowsHide: true,
      maxBuffer: 8 * 1024 * 1024,
    });
    return portsFromNetstat(stdout);
  }
  const { stdout } = await execFileAsync("lsof", ["-nP", "-iTCP", "-sTCP:LISTEN"], {
    timeout: 8000,
    maxBuffer: 8 * 1024 * 1024,
  }).catch(() => ({ stdout: "" }));
  const found = new Map();
  for (const line of stdout.split(/\r?\n/).slice(1)) {
    const parts = line.trim().split(/\s+/);
    const pid = Number(parts[1]);
    const host = parts.find((part) => part.includes(":")) || "";
    const port = portOf(host);
    if (inRange(port) && Number.isInteger(pid)) found.set(port, pid);
  }
  return found;
}

async function processTable() {
  const table = new Map();
  try {
    if (process.platform === "win32") {
      const { stdout } = await execFileAsync(
        "powershell.exe",
        ["-NoProfile", "-Command", "Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress"],
        { timeout: 15000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 },
      );
      const rows = JSON.parse(stdout || "[]");
      for (const row of Array.isArray(rows) ? rows : [rows]) {
        table.set(Number(row.ProcessId), {
          pid: Number(row.ProcessId),
          parent: Number(row.ParentProcessId),
          name: row.Name || "",
          command: row.CommandLine || "",
        });
      }
      return table;
    }
    const { stdout } = await execFileAsync("ps", ["-axo", "pid=,ppid=,command="], { timeout: 8000, maxBuffer: 8 * 1024 * 1024 });
    for (const line of stdout.split(/\r?\n/)) {
      const match = line.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/);
      if (!match) continue;
      table.set(Number(match[1]), {
        pid: Number(match[1]),
        parent: Number(match[2]),
        name: match[3].split(/\s+/)[0] || "",
        command: match[3],
      });
    }
  } catch {
    return table;
  }
  return table;
}

export function chainFor(pid, table) {
  const chain = [];
  let id = pid;
  const seen = new Set();
  while (id && table.has(id) && !seen.has(id) && chain.length < 16) {
    seen.add(id);
    const row = table.get(id);
    chain.push(row);
    id = row.parent;
  }
  return chain;
}

function aiFromText(text, agents) {
  if (text.includes("claude")) return "Claude";
  if (text.includes("chatgpt") || text.includes("chat gpt")) return "ChatGPT";
  if (text.includes("codex")) return "Codex";
  if (text.includes("antigravity") || text.includes("anti-gravity")) return "Antigravity";
  if (text.includes("windsurf") || text.includes("codeium")) return "Windsurf";
  if (text.includes("gemini")) return "Gemini";
  if (text.includes("opencode") || text.includes("open code")) return "OpenCode";
  if (text.includes("cline")) return "Cline";
  if (text.includes("roo code") || text.includes("roocode")) return "Roo Code";
  if (text.includes("t3 code") || text.includes("t3code")) return "T3 Code";
  if (text.includes("manus")) return "Manus";
  if (text.includes("cursor") || text.includes("grok")) return "Grok Build";
  const names = [...new Set(agents.map((name) => normalizeAgent(name)).filter(Boolean))];
  names.sort((a, b) => b.length - a.length);
  for (const name of names) {
    if (text.includes(name.toLowerCase())) return name;
  }
  return "";
}

function folderName(cwd) {
  const base = path.basename(String(cwd || "").replace(/[\\/]+$/, ""));
  if (!base) return "";
  const me = path.basename(os.homedir()).toLowerCase();
  if (base.toLowerCase() === me) return "";
  if (GENERIC.test(base)) return "";
  if (/^(windows|system32|syswow64|program files|program files \(x86\)|users|appdata|local|roaming|programs|onedrive|desktop|documents)$/i.test(base)) {
    return "";
  }
  return base.slice(0, 80);
}

function purposeFrom(chain) {
  const text = chain.map((row) => `${row.name} ${row.command}`).join(" ").toLowerCase();
  if (/\bvite\b/.test(text)) return "Vite";
  if (/\bnext\b/.test(text)) return "Next.js";
  if (text.includes("react-scripts")) return "React";
  if (/\bastro\b/.test(text)) return "Astro";
  if (text.includes("webpack")) return "Webpack";
  if (text.includes("ng serve") || text.includes("@angular")) return "Angular";
  return chain[0]?.name ? chain[0].name.replace(/\.exe$/i, "") : "";
}

export function identify(chain, agents = [], table = null, pid = 0, cwd = "") {
  let ai = "";
  for (const row of chain) {
    ai = aiFromText(`${row.name} ${row.command}`.toLowerCase(), agents);
    if (ai) break;
  }
  const project = folderName(cwd) || projectFrom(chain);
  return { ai, project, purpose: purposeFrom(chain) };
}

function pathsFrom(command) {
  const parts = String(command || "").match(/"[^"]+"|'[^']+'|\S+/g) || [];
  return parts.map((part) => part.replace(/^["']|["']$/g, "")).filter((part) => /[\\/]/.test(part));
}

function projectFrom(chain) {
  const me = path.basename(os.homedir()).toLowerCase();
  const skip = /^(windows|system32|program files|program files \(x86\)|users|appdata|local|roaming|programs|onedrive|desktop|documents|nodejs|node_modules|dist|lib|src|bin)$/i;
  for (const row of chain) {
    for (const item of pathsFrom(row.command)) {
      const bits = item.replace(/[\\/]+$/, "").split(/[\\/]/).filter(Boolean);
      const modules = bits.findIndex((bit) => bit.toLowerCase() === "node_modules");
      if (modules > 0) {
        const project = bits[modules - 1];
        if (project && project.toLowerCase() !== me && !skip.test(project) && !GENERIC.test(project)) {
          return project.slice(0, 80);
        }
      }
      const base = bits.at(-1) || "";
      if (!base || base.toLowerCase() === me || /^(node|node\.exe|npm|npx|vite|next|python|python3)$/i.test(base)) continue;
      if (/\.(exe|dll|cmd|bat|ps1)$/i.test(base)) continue;
      if (/\.(js|mjs|cjs|ts|py)$/i.test(base)) {
        for (let index = bits.length - 2; index >= 0; index -= 1) {
          const parent = bits[index];
          if (!parent || parent.toLowerCase() === me || skip.test(parent) || GENERIC.test(parent)) continue;
          return parent.slice(0, 80);
        }
        continue;
      }
      if (!skip.test(base) && !GENERIC.test(base)) return base.slice(0, 80);
    }
  }
  return "";
}

async function workingFolders(pids) {
  const folders = new Map();
  const ids = [...new Set(pids.filter((pid) => Number.isInteger(pid) && pid > 0))];
  if (!ids.length) return folders;
  try {
    if (process.platform === "win32") {
      const { stdout } = await execFileAsync(
        "powershell.exe",
        ["-NoProfile", "-File", cwdHelper, "-ProcessId", ids.join(",")],
        { timeout: 15000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 },
      );
      for (const line of stdout.split(/\r?\n/)) {
        const tab = line.indexOf("\t");
        if (tab === -1) continue;
        const pid = Number(line.slice(0, tab));
        const cwd = line.slice(tab + 1).trim();
        if (Number.isInteger(pid) && cwd) folders.set(pid, cwd);
      }
      return folders;
    }
    for (const pid of ids) {
      const { stdout } = await execFileAsync("lsof", ["-a", "-p", String(pid), "-d", "cwd", "-Fn"], {
        timeout: 4000,
        maxBuffer: 1024 * 1024,
      }).catch(() => ({ stdout: "" }));
      const line = stdout.split(/\r?\n/).find((item) => item.startsWith("n"));
      if (line) folders.set(pid, line.slice(1));
    }
  } catch {
    return folders;
  }
  return folders;
}

export function claimsFromOwners(owners) {
  return (owners || [])
    .filter((row) => row && Number.isInteger(Number(row.port)))
    .map((row) => ({
      port: Number(row.port),
      ai: String(row.ai || "").trim() || "This computer",
      project: String(row.project || row.purpose || `Port ${row.port}`).trim().slice(0, 80),
      purpose: String(row.purpose || "").trim().slice(0, 80),
    }));
}

export async function readOwners(agents = []) {
  const pids = await listeningPids();
  const table = await processTable();
  const folders = await workingFolders([...pids.values()]);
  const owners = [];
  for (const [port, pid] of pids) {
    const found = identify(chainFor(pid, table), agents, table, pid, folders.get(pid) || "");
    owners.push({ port, ...found });
  }
  return owners.sort((a, b) => a.port - b.port);
}
