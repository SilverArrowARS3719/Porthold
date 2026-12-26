import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import { MAX_PORTS_PER_AI, PORTHOLD_PORT, PORT_MAX, PORT_MIN, REPO_URL, inRange } from "./constants.js";
import { setupPayload } from "./setup.js";

const execFileAsync = promisify(execFile);

const AI_ALIASES = new Map([
  ["grok", "Grok Build"],
  ["grok build", "Grok Build"],
  ["grokbuild", "Grok Build"],
  ["cursor", "Grok Build"],
  ["claude", "Claude"],
  ["codex", "Codex"],
]);

function fail(status, error) {
  return { status, body: { ok: false, error } };
}

function normalizeAi(value) {
  const raw = String(value || "").trim();
  if (!raw) return { error: "Say which AI is logging this." };
  const known = AI_ALIASES.get(raw.toLowerCase());
  return { ai: known || raw.slice(0, 40) };
}

function portOf(token) {
  const colon = token.lastIndexOf(":");
  if (colon !== -1) return Number(token.slice(colon + 1));
  const dot = token.lastIndexOf(".");
  if (dot !== -1) return Number(token.slice(dot + 1));
  return NaN;
}

let lastScan = new Set();

async function scanListening() {
  const args = process.platform === "win32" ? ["-ano"] : ["-an", "-p", "tcp"];
  const { stdout } = await execFileAsync("netstat", args, {
    timeout: 8000,
    windowsHide: true,
    maxBuffer: 8 * 1024 * 1024,
  });
  const found = new Set();
  for (const line of stdout.split(/\r?\n/)) {
    if (!/LISTEN/i.test(line)) continue;
    for (const token of line.trim().split(/\s+/)) {
      const port = portOf(token);
      if (inRange(port)) {
        found.add(port);
        break;
      }
    }
  }
  lastScan = found;
  return found;
}

function pushEvent(data, event) {
  data.events.push({ at: new Date().toISOString(), ...event });
  if (data.events.length > 40) data.events.splice(0, data.events.length - 40);
}

function publicClaim(claim) {
  return {
    ai: claim.ai,
    project: claim.project,
    purpose: claim.purpose || "",
    claimedAt: claim.claimedAt,
  };
}

function present(data, listening) {
  let nextFree = null;
  for (let port = PORT_MIN; port <= PORT_MAX; port += 1) {
    if (!data.claims[String(port)] && !listening.has(port)) {
      nextFree = port;
      break;
    }
  }
  const claims = {};
  for (const [key, claim] of Object.entries(data.claims)) {
    if (inRange(Number(key))) claims[key] = publicClaim(claim);
  }
  const open = [...listening].filter((port) => inRange(port)).sort((a, b) => a - b);
  return {
    ok: true,
    name: "Porthold",
    repoUrl: REPO_URL,
    setup: setupPayload(),
    portMin: PORT_MIN,
    portMax: PORT_MAX,
    holdPort: PORTHOLD_PORT,
    holdUrl: `http://127.0.0.1:${PORTHOLD_PORT}`,
    maxPortsPerAi: MAX_PORTS_PER_AI,
    nextFree,
    listening: open,
    claims,
    events: data.events.slice(-20).reverse(),
  };
}

export function createRegistry(filePath) {
  let chain = Promise.resolve();
  const lock = (fn) => {
    const run = chain.then(fn, fn);
    chain = run.then(
      () => {},
      () => {}
    );
    return run;
  };

  function load() {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
      return {
        claims: parsed.claims && typeof parsed.claims === "object" ? parsed.claims : {},
        events: Array.isArray(parsed.events) ? parsed.events : [],
      };
    } catch {
      return { claims: {}, events: [] };
    }
  }

  function save(data) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  }

  async function refresh(data) {
    let listening = lastScan;
    try {
      listening = await scanListening();
    } catch {
      listening = lastScan;
    }
    for (const key of Object.keys(data.claims)) {
      const port = Number(key);
      const claim = data.claims[key];
      if (!claim || !inRange(port)) continue;
      if (listening.has(port)) {
        claim.seenListening = true;
        claim.downSince = null;
      }
    }
    return listening;
  }

  function sameProject(claim, ai, project) {
    return claim.ai === ai && claim.project.toLowerCase() === project.toLowerCase();
  }

  function portsForAi(data, ai) {
    return Object.entries(data.claims).filter(([, claim]) => claim && claim.ai === ai);
  }

  function limitError(data, ai) {
    const held = portsForAi(data, ai).length;
    return `${ai} already holds too many ports (${held}). Each AI may hold at most ${MAX_PORTS_PER_AI}. Use a port this project already has.`;
  }

  function nextFreePort(data, listening) {
    for (let candidate = PORT_MIN; candidate <= PORT_MAX; candidate += 1) {
      if (!data.claims[String(candidate)] && !listening.has(candidate)) return candidate;
    }
    return null;
  }

  async function commit(mutator) {
    return lock(async () => {
      const data = load();
      const before = JSON.stringify({ claims: data.claims, events: data.events });
      const listening = await refresh(data);
      const result = mutator(data, listening);
      const after = JSON.stringify({ claims: data.claims, events: data.events });
      if (after !== before) save(data);
      return { ...result, state: present(data, listening) };
    });
  }

  return {
    snapshot() {
      return commit(() => ({ status: 200 }));
    },
    claim(input) {
      return commit((data, listening) => {
        const named = normalizeAi(input.ai);
        if (named.error) return fail(400, named.error);
        const ai = named.ai;
        const project = String(input.project || "").trim().slice(0, 80);
        if (!project) return fail(400, "Give it a project name.");
        const folder = String(input.path || "").trim().slice(0, 400);
        const purpose = String(input.purpose || "").trim().slice(0, 80);
        const requested = input.port == null || input.port === "" ? null : Number(input.port);
        if (requested != null && !inRange(requested)) {
          return fail(400, "Porthold hands out ports from 3000 to 9999.");
        }

        if (requested == null) {
          const existing = Object.entries(data.claims).find(([, claim]) => sameProject(claim, ai, project));
          if (existing) {
            const [portKey, claim] = existing;
            if (folder) claim.path = folder;
            const port = Number(portKey);
            return {
              status: 200,
              body: {
                ok: true,
                reused: true,
                port,
                url: `http://localhost:${port}`,
                ai,
                project: claim.project,
                status: listening.has(port) ? "in-use" : "reserved",
                message: `Already logged. Start the server on http://localhost:${port} only.`,
              },
            };
          }
        }

        let port = requested;
        if (port == null) {
          if (portsForAi(data, ai).length >= MAX_PORTS_PER_AI) {
            return fail(409, limitError(data, ai));
          }
          port = nextFreePort(data, listening);
          if (!port) {
            return fail(409, "Every port from 3000 to 9999 is taken.");
          }
        } else {
          const holder = data.claims[String(port)];
          const taken = (holder && !sameProject(holder, ai, project)) || (!holder && listening.has(port));
          if (taken) {
            if (portsForAi(data, ai).length >= MAX_PORTS_PER_AI) {
              return fail(409, limitError(data, ai));
            }
            port = nextFreePort(data, listening);
            if (!port) {
              return fail(409, "Every port from 3000 to 9999 is taken.");
            }
          } else if (!holder && portsForAi(data, ai).length >= MAX_PORTS_PER_AI) {
            return fail(409, limitError(data, ai));
          }
        }

        const previous = data.claims[String(port)];
        data.claims[String(port)] = {
          ai,
          project,
          purpose: purpose || previous?.purpose || "",
          path: folder,
          claimedAt: previous?.claimedAt || new Date().toISOString(),
          seenListening: listening.has(port),
          downSince: null,
        };
        pushEvent(data, { type: "claimed", port, ai, project });
        const status = listening.has(port) ? "in-use" : "reserved";
        return {
          status: 200,
          body: {
            ok: true,
            reused: false,
            port,
            url: `http://localhost:${port}`,
            ai,
            project,
            status,
            message: `Logged ${port} for ${ai} · ${project}. Start the server on http://localhost:${port} only.`,
          },
        };
      });
    },
    adopt(entries) {
      return commit((data, listening) => {
        const logged = [];
        for (const entry of entries || []) {
          const port = Number(entry.port);
          if (!inRange(port) || !listening.has(port)) continue;
          const ai = String(entry.ai || "").trim();
          const project = String(entry.project || entry.purpose || "").trim().slice(0, 80);
          const purpose = String(entry.purpose || "").trim().slice(0, 80);
          const existing = data.claims[String(port)];
          if (existing) {
            if (!existing.purpose && purpose) existing.purpose = purpose;
            if ((!existing.project || existing.project === existing.ai) && project) existing.project = project;
            continue;
          }
          if (!ai || !project) continue;
          if (portsForAi(data, ai).length >= MAX_PORTS_PER_AI) continue;
          data.claims[String(port)] = {
            ai,
            project,
            purpose,
            path: "",
            claimedAt: new Date().toISOString(),
            seenListening: true,
            downSince: null,
          };
          pushEvent(data, { type: "claimed", port, ai, project });
          logged.push({ port, ai, project });
        }
        return { status: 200, body: { ok: true, logged } };
      });
    },
    release(input) {
      return commit((data, listening) => {
        const port = Number(input.port);
        if (!inRange(port)) return fail(400, "Porthold hands out ports from 3000 to 9999.");
        const claim = data.claims[String(port)];
        if (!claim) {
          return {
            status: 200,
            body: { ok: true, released: false, message: "That port was not logged." },
          };
        }
        if (!input.force) {
          return fail(409, `Port ${port} stays logged for ${claim.ai} and ${claim.project}. Clear it in Porthold if another AI should use it.`);
        }
        delete data.claims[String(port)];
        pushEvent(data, {
          type: "released",
          port,
          ai: claim.ai,
          project: claim.project,
        });
        const stillUp = listening.has(port);
        return {
          status: 200,
          body: {
            ok: true,
            released: true,
            port,
            stillListening: stillUp,
            message: stillUp
              ? `Cleared the log for ${port}. Something is still running there, so Porthold will not hand it out.`
              : `Cleared ${port}. It is free.`,
          },
        };
      });
    },
  };
}
