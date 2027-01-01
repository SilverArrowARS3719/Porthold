import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PORTHOLD_PORT } from "./lib/constants.js";
import { createRegistry } from "./lib/registry.js";
import { installWindowsApp, restartServer } from "./launch.mjs";
import { loadAgents, parseAgents, saveAgents } from "./lib/agents.js";
import { CONNECT_AGENTS } from "./lib/connect.js";
import { addCustomAgent, allConnectAgents } from "./lib/custom-agents.js";
import { handleMcp } from "./lib/mcp.js";
import { readOwners } from "./lib/owners.js";
import { connectAll, connectBoard, installRules, markConnectSeen, rulesStatus } from "./lib/rules.js";
import { macAppBundle } from "./lib/setup.js";
import { applyUpdate, checkUpdate } from "./lib/update.js";

let ownerCache = { at: 0, key: "", rows: [] };

async function ownersFor(agents) {
  const key = agents.join("|");
  if (Date.now() - ownerCache.at < 8000 && ownerCache.key === key) return ownerCache.rows;
  try {
    const rows = await readOwners(agents);
    ownerCache = { at: Date.now(), key, rows };
    return rows;
  } catch {
    return ownerCache.rows;
  }
}

function claimsFromOwners(owners) {
  return (owners || [])
    .filter((row) => row.ai)
    .map((row) => ({
      port: row.port,
      ai: row.ai,
      project: row.project || row.purpose || `Port ${row.port}`,
      purpose: row.purpose || "",
    }));
}

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, "public");
const registry = createRegistry(path.join(os.homedir(), ".local-host-keepr", "registry.json"));

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
};

function send(res, status, body, type = "application/json; charset=utf-8") {
  const payload = typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 100_000) {
        reject(Object.assign(new Error("That request is too large."), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("Send JSON."), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function serveStatic(res, pathname) {
  const rel = decodeURIComponent(pathname).replace(/^[/\\]+/, "");
  const file = path.resolve(publicDir, rel || "index.html");
  const rootPath = path.resolve(publicDir);
  if (file !== rootPath && !file.startsWith(rootPath + path.sep)) {
    send(res, 403, { ok: false, error: "Forbidden." });
    return;
  }
  fs.readFile(file, (error, data) => {
    if (error) {
      send(res, 404, { ok: false, error: "Not found." });
      return;
    }
    send(res, 200, data, types[path.extname(file)] || "application/octet-stream");
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  try {
    if (req.method === "GET" && url.pathname === "/api/state") {
      const agents = loadAgents();
      const owners = await ownersFor(agents);
      await registry.adopt(claimsFromOwners(owners));
      const result = await registry.snapshot();
      send(res, 200, { ...result.state, agents, owners });
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/update") {
      send(res, 200, await checkUpdate(root));
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/update") {
      const body = await readBody(req);
      try {
        const result = await applyUpdate({ password: body.password, folder: root });
        send(res, 200, result);
        if (result.updated) {
          setTimeout(() => {
            restartServer(root).catch(() => {});
          }, 400);
        }
      } catch (error) {
        send(res, 400, { ok: false, error: error.message || "Please type in your password to update the app." });
      }
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/rules") {
      send(res, 200, { ok: true, rules: rulesStatus(allConnectAgents()) });
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/connect") {
      send(res, 200, connectBoard());
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/connect") {
      const body = await readBody(req);
      const agents = parseAgents(body.agents || allConnectAgents());
      const chosen = agents.length ? agents : allConnectAgents();
      saveAgents(chosen);
      const written = installRules(chosen);
      send(res, 200, { ok: true, written, ...connectBoard() });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/connect/custom") {
      const body = await readBody(req);
      try {
        addCustomAgent(body);
        const label = parseAgents(body.label)[0];
        saveAgents([...loadAgents(), label]);
        installRules([label], undefined, undefined, { replace: false });
        send(res, 200, { ok: true, ...connectBoard() });
      } catch (error) {
        send(res, 400, { ok: false, error: error.message || "Could not add that coding agent." });
      }
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/connect/seen") {
      markConnectSeen();
      send(res, 200, { ok: true, seen: true });
      return;
    }
    if (req.method === "GET" && url.pathname === "/mcp") {
      send(res, 200, { ok: true, name: "porthold", transport: "streamable-http" });
      return;
    }
    if (req.method === "POST" && url.pathname === "/mcp") {
      const body = await readBody(req);
      const messages = Array.isArray(body) ? body : [body];
      const answers = [];
      for (const message of messages) {
        const answer = await handleMcp(message);
        if (answer) answers.push(answer);
      }
      if (!answers.length) {
        res.writeHead(202, { "Cache-Control": "no-store" });
        res.end();
        return;
      }
      send(res, 200, Array.isArray(body) ? answers : answers[0]);
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/install-rules") {
      const body = await readBody(req);
      const agents = saveAgents(parseAgents(body.agents || []));
      if (!agents.length) {
        send(res, 400, { ok: false, error: "Choose which agents use this computer." });
        return;
      }
      const written = installRules(agents);
      const app = process.platform === "win32"
        ? await installWindowsApp()
        : { ok: process.platform === "darwin" && fs.existsSync(macAppBundle({ home: os.homedir() })) };
      send(res, 200, { ok: true, written, app: app.ok, rules: rulesStatus(agents) });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/claim") {
      const body = await readBody(req);
      const result = await registry.claim(body);
      send(res, result.status, result.body);
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/release") {
      const body = await readBody(req);
      const result = await registry.release(body);
      send(res, result.status, result.body);
      return;
    }
    if (req.method === "GET") {
      const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
      serveStatic(res, pathname);
      return;
    }
    send(res, 405, { ok: false, error: "That action is not available." });
  } catch (error) {
    send(res, error.status || 500, { ok: false, error: error.status ? error.message : "Porthold hit a problem." });
  }
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Port ${PORTHOLD_PORT} is already in use. Porthold stays on ${PORTHOLD_PORT} so every rule points at the same place.`
    );
    process.exit(1);
  }
  console.error(error);
  process.exit(1);
});

setInterval(() => {
  registry.snapshot().catch(() => {});
}, 3000);

server.listen(PORTHOLD_PORT, "127.0.0.1", () => {
  try {
    connectAll();
    saveAgents(allConnectAgents());
  } catch (error) {
    console.error(error.message || "Porthold could not connect the AIs on this computer.");
  }
  console.log(`Porthold   http://127.0.0.1:${PORTHOLD_PORT}`);
});
