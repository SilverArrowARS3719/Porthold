import { execFile } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { inRange } from "./constants.js";
import { normalizeAgent } from "./agents.js";

const execFileAsync = promisify(execFile);

function portOf(token) {
  const colon = token.lastIndexOf(":");
  if (colon !== -1) return Number(token.slice(colon + 1));
  const dot = token.lastIndexOf(".");
  if (dot !== -1) return Number(token.slice(dot + 1));
  return NaN;
}

export async function listeningPids() {
  const found = new Map();
  if (process.platform === "win32") {
    const { stdout } = await execFileAsync("netstat", ["-ano", "-p", "tcp"], {
      timeout: 8000,
      windowsHide: true,
      maxBuffer: 8 * 1024 * 1024,
    });
    for (const line of stdout.split(/\r?\n/)) {
      if (!/LISTEN/i.test(line)) continue;
      const parts = line.trim().split(/\s+/);
      const pid = Number(parts[parts.length - 1]);
      for (const token of parts) {
        const port = portOf(token);
        if (inRange(port) && Number.isInteger(pid)) {
          found.set(port, pid);
          break;
        }
      }
    }
    return found;
  }
  const { stdout } = await execFileAsync("lsof", ["-nP", "-iTCP", "-sTCP:LISTEN"], {
    timeout: 8000,
    maxBuffer: 8 * 1024 * 1024,
  }).catch(() => ({ stdout: "" }));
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
  if (text.includes("codex")) return "Codex";
  if (text.includes("cursor") || text.includes("grok")) return "Grok Build";
  const names = [...new Set(agents.map((name) => normalizeAgent(name)).filter(Boolean))];
  names.sort((a, b) => b.length - a.length);
  for (const name of names) {
    if (text.includes(name.toLowerCase())) return name;
  }
  return "";
}

export function identify(chain, agents = []) {
  let ai = "";
  for (const row of chain) {
    ai = aiFromText(`${row.name} ${row.command}`.toLowerCase(), agents);
    if (ai) break;
  }
  const project = projectFrom(chain);
  const purpose = chain[0]?.name ? chain[0].name.replace(/\.exe$/i, "") : "";
  return { ai, project, purpose };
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
        if (project && project.toLowerCase() !== me) return project.slice(0, 80);
      }
      const base = bits.at(-1) || "";
      if (!base || base.toLowerCase() === me || /^(node|node\.exe|npm|npx|vite|next|python|python3)$/i.test(base)) continue;
      if (/\.(js|mjs|cjs|ts|py)$/i.test(base)) {
        for (let index = bits.length - 2; index >= 0; index -= 1) {
          const parent = bits[index];
          if (!parent || parent.toLowerCase() === me || skip.test(parent)) continue;
          return parent.slice(0, 80);
        }
        continue;
      }
      if (!skip.test(base)) return base.slice(0, 80);
    }
  }
  return "";
}

export async function readOwners(agents = []) {
  const pids = await listeningPids();
  const table = await processTable();
  const owners = [];
  for (const [port, pid] of pids) {
    const found = identify(chainFor(pid, table), agents);
    owners.push({ port, ...found });
  }
  return owners.sort((a, b) => a.port - b.port);
}
