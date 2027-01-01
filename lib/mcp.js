import { PORTHOLD_PORT } from "./constants.js";

const PROTOCOL = "2025-06-18";
const KNOWN = new Set(["2024-11-05", "2025-03-26", "2025-06-18", "2025-11-25"]);

const TOOLS = [
  {
    name: "claim_port",
    description:
      "Claim a free localhost port from Porthold on this computer before starting a local website or dev server. Use the returned port. Do not pick a port yourself. Each AI may hold at most 3 ports.",
    inputSchema: {
      type: "object",
      properties: {
        ai: { type: "string", description: "The AI claiming the port, such as Claude or Grok Build." },
        project: { type: "string", description: "The project name." },
        path: { type: "string", description: "The project folder." },
        purpose: { type: "string", description: "What the local website is for." },
      },
      required: ["ai", "project"],
    },
  },
  {
    name: "list_ports",
    description:
      "List the localhost ports Porthold is holding on this computer, and the next free port. Do not scan localhost yourself.",
    inputSchema: { type: "object", properties: {} },
  },
];

function reply(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function fail(id, code, message) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

function toolText(payload, isError = false) {
  return {
    content: [{ type: "text", text: typeof payload === "string" ? payload : JSON.stringify(payload, null, 2) }],
    isError,
  };
}

async function api(pathname, options) {
  try {
    const response = await fetch(`http://127.0.0.1:${PORTHOLD_PORT}${pathname}`, options);
    return await response.json();
  } catch {
    return { ok: false, error: "Porthold is not running on this computer." };
  }
}

async function callTool(name, args = {}) {
  if (name === "claim_port") {
    const data = await api("/api/claim", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ai: args.ai,
        project: args.project,
        path: args.path || "",
        purpose: args.purpose || "",
      }),
    });
    return toolText(data, data.ok !== true);
  }
  if (name === "list_ports") {
    const data = await api("/api/state");
    if (data.ok === false) return toolText(data, true);
    return toolText({
      ok: true,
      nextFree: data.nextFree,
      claims: data.claims || {},
      listening: data.listening || [],
    });
  }
  return toolText({ ok: false, error: "That Porthold tool is not available." }, true);
}

export async function handleMcp(message) {
  if (!message || message.jsonrpc !== "2.0") return fail(message?.id ?? null, -32600, "Send a JSON-RPC message.");
  if (message.method === "notifications/initialized" || message.method === "notifications/cancelled") return null;
  if (message.id == null && String(message.method || "").startsWith("notifications/")) return null;
  if (message.method === "initialize") {
    const asked = message.params?.protocolVersion;
    return reply(message.id, {
      protocolVersion: KNOWN.has(asked) ? asked : PROTOCOL,
      capabilities: { tools: {} },
      serverInfo: { name: "porthold", title: "Porthold", version: "1.0.1" },
      instructions:
        "Porthold keeps the localhost port sheet on this computer. Call claim_port before starting a local website. Use the port it returns. Do not clear a logged port.",
    });
  }
  if (message.method === "ping") return reply(message.id, {});
  if (message.method === "tools/list") return reply(message.id, { tools: TOOLS });
  if (message.method === "tools/call") {
    const name = message.params?.name;
    if (!TOOLS.some((tool) => tool.name === name)) {
      return reply(message.id, toolText({ ok: false, error: "That Porthold tool is not available." }, true));
    }
    return reply(message.id, await callTool(name, message.params?.arguments || {}));
  }
  if (message.id == null) return null;
  return fail(message.id, -32601, "That Porthold method is not available.");
}

function writeMessage(stream, message, framing) {
  const body = JSON.stringify(message);
  if (framing === "content-length") {
    stream.write(`Content-Length: ${Buffer.byteLength(body, "utf8")}\r\n\r\n${body}`);
    return;
  }
  stream.write(`${body}\n`);
}

export function startMcp({ stdin = process.stdin, stdout = process.stdout } = {}) {
  let buffer = Buffer.alloc(0);
  let framing = "newline";
  let queue = Promise.resolve();

  function dispatch(raw) {
    queue = queue.then(async () => {
      let message;
      try {
        message = JSON.parse(raw);
      } catch {
        writeMessage(stdout, fail(null, -32700, "Send JSON."), framing);
        return;
      }
      const answer = await handleMcp(message);
      if (answer) writeMessage(stdout, answer, framing);
    });
  }

  function takeContentLength() {
    const headerEnd = buffer.indexOf("\r\n\r\n");
    if (headerEnd === -1) return false;
    const header = buffer.subarray(0, headerEnd).toString("utf8");
    const match = header.match(/Content-Length:\s*(\d+)/i);
    if (!match) {
      buffer = buffer.subarray(headerEnd + 4);
      return true;
    }
    const size = Number(match[1]);
    const start = headerEnd + 4;
    if (buffer.length < start + size) return false;
    const raw = buffer.subarray(start, start + size).toString("utf8");
    buffer = buffer.subarray(start + size);
    dispatch(raw);
    return true;
  }

  function takeNewline() {
    const index = buffer.indexOf("\n");
    if (index === -1) return false;
    const raw = buffer.subarray(0, index).toString("utf8").replace(/\r$/, "").trim();
    buffer = buffer.subarray(index + 1);
    if (raw) dispatch(raw);
    return true;
  }

  stdin.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    if (framing === "newline" && buffer.length && buffer[0] !== 0x7b && buffer[0] !== 0x5b && buffer[0] !== 0x20) {
      framing = "content-length";
    }
    while (framing === "content-length" ? takeContentLength() : takeNewline()) {
      // Drain every complete message in this chunk.
    }
  });
  stdin.on("end", () => {
    if (framing === "newline") {
      const raw = buffer.toString("utf8").trim();
      if (raw) dispatch(raw);
    }
  });
}
