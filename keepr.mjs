import path from "node:path";
import { fileURLToPath } from "node:url";
import { PORTHOLD_PORT } from "./lib/constants.js";
import { installWindowsApp } from "./launch.mjs";
import { setup } from "./lib/install.js";
import { homePlace, installRules } from "./lib/rules.js";

const base = `http://127.0.0.1:${PORTHOLD_PORT}`;

function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      out._.push(token);
      continue;
    }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next == null || next.startsWith("--")) out[key] = true;
    else {
      out[key] = next;
      i += 1;
    }
  }
  return out;
}

function help() {
  console.log(`Porthold

  node keepr.mjs claim --ai "Claude" --project "Name" --path "/path/to/project"
  node keepr.mjs release --ai "Claude" --port 5173
  node keepr.mjs status
  node keepr.mjs install
  node keepr.mjs setup
`);
}

async function call(pathname, options) {
  try {
    const response = await fetch(`${base}${pathname}`, options);
    const data = await response.json();
    return data;
  } catch {
    console.error("Porthold is not running on this computer.");
    console.error("Start it with: node server.js");
    console.error(`Then open http://127.0.0.1:${PORTHOLD_PORT}`);
    process.exit(1);
  }
}

const parsed = args(process.argv.slice(2));
const command = parsed._[0];

if (!command || command === "help") {
  help();
  process.exit(command ? 0 : 1);
}

if (command === "setup") {
  try {
    const result = await setup({
      source: path.dirname(fileURLToPath(import.meta.url)),
      open: !parsed["no-open"],
    });
    console.log("Porthold is installed and stays on this computer.");
    console.log(`The sheet is ${base}`);
    console.log("Ask each agent to log the ports it already has:");
    for (const prompt of result.prompts) {
      console.log("");
      console.log(prompt);
    }
    process.exit(0);
  } catch (error) {
    console.error(error.message || "Porthold could not be installed.");
    process.exit(1);
  }
}

if (command === "install") {
  const written = installRules();
  for (const item of written) console.log(`${item.label}  ${homePlace(item.file)}`);
  if (process.platform === "win32") {
    const app = await installWindowsApp();
    if (app.ok) console.log("Start menu  Porthold");
  }
  process.exit(0);
}

if (command === "status") {
  const data = await call("/api/state");
  const listening = new Set(data.listening || []);
  const claims = data.claims || {};
  const held = new Set([...listening, ...Object.keys(claims).map(Number)]);
  console.log(data.name);
  console.log(data.nextFree == null ? "Next free: none" : `Next free: ${data.nextFree}`);
  const ports = [...held].sort((a, b) => a - b);
  if (!ports.length) console.log("Nothing held between 3000 and 9999.");
  for (const port of ports) {
    const claim = claims[String(port)];
    const status = claim && listening.has(port) ? "in-use" : claim ? "starting" : "taken";
    const who = claim ? `${claim.ai}  ${claim.project}` : "";
    console.log(`${String(port).padEnd(6)} ${status.padEnd(10)} ${who}`);
  }
  process.exit(0);
}

if (command === "claim") {
  const data = await call("/api/claim", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ai: parsed.ai,
      project: parsed.project,
      path: parsed.path || "",
      port: parsed.port,
    }),
  });
  console.log(JSON.stringify(data, null, 2));
  process.exit(data.ok ? 0 : 1);
}

if (command === "release") {
  const data = await call("/api/release", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ai: parsed.ai, port: parsed.port }),
  });
  console.log(JSON.stringify(data, null, 2));
  process.exit(data.ok ? 0 : 1);
}

help();
process.exit(1);
