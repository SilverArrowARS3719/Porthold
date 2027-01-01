const HINTS = {
  3000: "Next.js, React, a lot of Node apps",
  3001: "Usual fallback for 3000",
  4173: "Vite preview",
  4200: "Angular",
  4321: "Astro",
  5000: "Flask. AirPlay on macOS often holds this.",
  5173: "Vite",
  5174: "Usual fallback for Vite",
  5500: "Live Server",
  8000: "Django and Python",
  8080: "Generic web servers",
  8888: "Jupyter",
  9000: "PHP and other dev servers",
};

const STATUS = { free: "Free", "in-use": "In use", reserved: "Held", occupied: "Taken" };
const STATUS_RANK = { "in-use": 0, reserved: 1, occupied: 2, free: 3 };
const ROW = 30;

const nextPort = document.querySelector("#next-port");
const summary = document.querySelector("#summary");
const viewport = document.querySelector("#viewport");
const canvas = document.querySelector("#canvas");
const rowsEl = document.querySelector("#rows");
const filterInput = document.querySelector("#filter");
const showAll = document.querySelector("#show-all");
const showHeld = document.querySelector("#show-held");
const events = document.querySelector("#events");
const form = document.querySelector("#claim-form");
const aiInput = document.querySelector("#ai");
const aiButton = document.querySelector("#ai-button");
const aiMenu = document.querySelector("#ai-menu");
const projectInput = document.querySelector("#project");
const purposeInput = document.querySelector("#purpose");
const portInput = document.querySelector("#port");
const formNote = document.querySelector("#form-note");
const installButton = document.querySelector("#install");
const tabs = document.querySelector("#tabs");
const ruleView = document.querySelector("#rule-view");
const rulePath = document.querySelector("#rule-path");
const askOther = document.querySelector("#ask-other");

let rules = [];
let activeRule = "grok";
let state = null;
let rows = [];
let heldOnly = false;
let paintQueued = false;
let sortKey = "port";
let sortDir = "ascending";
let aiMenuKey = "";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function when(iso) {
  if (!iso) return "";
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

function note(text, kind) {
  formNote.textContent = text || "";
  formNote.className = `form-note${kind ? ` ${kind}` : ""}`;
}

function aiClass(name) {
  const key = String(name || "").toLowerCase();
  if (key === "grok build") return "grok";
  if (key === "claude") return "claude";
  if (key === "codex") return "codex";
  return "";
}

function aiChoices(agents) {
  const names = ["Grok Build", "Claude", "Codex", "ChatGPT", "Cursor", "T3 Code", "Ghostty", "Antigravity", "Gemini", "Windsurf", "OpenCode", "Cline", "Roo Code", "Continue", "Manus"];
  for (const name of agents || []) {
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

function setAi(name) {
  const next = name || "Grok Build";
  aiInput.value = next;
  aiButton.textContent = next;
  for (const option of aiMenu.querySelectorAll("[role=option]")) {
    option.setAttribute("aria-selected", option.dataset.ai === next ? "true" : "false");
  }
}

function closeAiMenu() {
  aiMenu.hidden = true;
  aiButton.setAttribute("aria-expanded", "false");
}

function openAiMenu() {
  aiMenu.hidden = false;
  aiButton.setAttribute("aria-expanded", "true");
  const selected = aiMenu.querySelector("[aria-selected=true]") || aiMenu.querySelector("[role=option]");
  selected?.focus();
}

function fillAiMenu(agents) {
  const current = aiInput.value || "Grok Build";
  const names = aiChoices(agents);
  const key = names.join("|");
  if (key === aiMenuKey && aiMenu.childElementCount) return;
  aiMenuKey = key;
  closeAiMenu();
  aiMenu.replaceChildren();
  for (const name of names) {
    const option = el("li", "", name);
    option.setAttribute("role", "option");
    option.dataset.ai = name;
    option.tabIndex = -1;
    option.setAttribute("aria-selected", name === current ? "true" : "false");
    aiMenu.append(option);
  }
  setAi(names.includes(current) ? current : names[0]);
}

function moveAi(step) {
  const options = [...aiMenu.querySelectorAll("[role=option]")];
  const index = Math.max(0, options.findIndex((option) => option === document.activeElement || option.getAttribute("aria-selected") === "true"));
  const next = options[(index + step + options.length) % options.length];
  next?.focus();
}

function buildRows() {
  if (!state) return;
  const listening = new Set(state.listening || []);
  const claims = state.claims || {};
  const query = filterInput.value.trim().toLowerCase();
  const next = [];
  let free = 0;
  let inUse = 0;
  let reserved = 0;
  let occupied = 0;
  const owners = new Map((state.owners || []).map((row) => [row.port, row]));
  for (let port = state.portMin; port <= state.portMax; port += 1) {
    const claim = claims[String(port)] || null;
    const owner = owners.get(port) || null;
    const up = listening.has(port);
    let status = "free";
    if (claim && up) status = "in-use";
    else if (claim) status = "reserved";
    else if (up) status = "occupied";
    if (status === "free") free += 1;
    else if (status === "in-use") inUse += 1;
    else if (status === "reserved") reserved += 1;
    else occupied += 1;
    if (heldOnly && status === "free") continue;
    if (query) {
      const hay = `${port} ${claim?.ai || owner?.ai || owner?.purpose || ""} ${claim?.project || owner?.project || ""} ${claim?.purpose || owner?.purpose || ""} ${STATUS[status]}`.toLowerCase();
      if (!hay.includes(query)) continue;
    }
    next.push({ port, status, claim, owner, url: `http://localhost:${port}` });
  }
  next.sort(compareRows);
  rows = next;
  canvas.style.height = `${ROW + rows.length * ROW}px`;
  summary.textContent = `${free} free · ${inUse} in use · ${reserved} held · ${occupied} taken · showing ${rows.length}`;
  paint();
}

function rowNode(item) {
  const row = el("div", `grid row ${item.status}`);
  const status = el("div", `status ${item.status}`);
  status.append(el("i"), document.createTextNode(STATUS[item.status]));
  const seenAi = item.claim?.ai || item.owner?.ai || item.owner?.purpose || "";
  const ai = el("div", `ai ${aiClass(seenAi)}`, seenAi);
  const projectText = item.claim
    ? [item.claim.project, item.claim.purpose].filter(Boolean).join(" · ")
    : item.status === "occupied"
      ? [item.owner?.project, item.owner?.purpose].filter(Boolean).join(" · ") || "Listening. Nobody logged this."
      : HINTS[item.port] || "";
  const project = el("div", item.claim ? "project" : "hint", projectText);
  const since = el("div", "meta", item.claim ? when(item.claim.claimedAt) : "");
  const actions = el("div", "actions");
  if (item.status === "in-use") {
    const open = el("a", "text-btn", "Open");
    open.href = item.url;
    open.target = "_blank";
    open.rel = "noreferrer";
    actions.append(open);
  }
  if (item.status === "occupied") {
    const nameIt = el("button", "text-btn", "Name");
    nameIt.type = "button";
    nameIt.addEventListener("click", () => {
      portInput.value = String(item.port);
      projectInput.focus();
    });
    actions.append(nameIt);
  }
  if (item.claim) {
    const clear = el("button", "text-btn", "Clear");
    clear.type = "button";
    clear.title = "Clears the log. Does not stop the server.";
    clear.addEventListener("click", () => clearPort(item));
    actions.append(clear);
  }
  row.append(el("div", "port", String(item.port)), status, ai, project, since, actions);
  return row;
}

function paint() {
  const height = viewport.clientHeight || 400;
  const start = Math.max(0, Math.floor(Math.max(0, viewport.scrollTop - ROW) / ROW) - 8);
  const end = Math.min(rows.length, Math.ceil((viewport.scrollTop + height) / ROW) + 12);
  rowsEl.style.transform = `translateY(${start * ROW}px)`;
  rowsEl.replaceChildren();
  for (let index = start; index < end; index += 1) rowsEl.append(rowNode(rows[index]));
}

function schedulePaint() {
  if (paintQueued) return;
  paintQueued = true;
  requestAnimationFrame(() => {
    paintQueued = false;
    paint();
  });
}

function renderEvents(list) {
  events.replaceChildren();
  if (!list?.length) {
    events.append(el("p", "empty", "Nothing logged yet."));
    return;
  }
  for (const item of list) {
    let text = item.detail || item.type;
    if (item.type === "claimed") text = `${item.ai} logged ${item.port} for ${item.project}`;
    else if (item.type === "released") text = `${item.ai} cleared ${item.port}`;
    else if (item.type === "expired") {
      text = item.detail === "Never started"
        ? `${item.port} came back. ${item.project} never started.`
        : `${item.port} came back. ${item.project} had stopped.`;
    }
    events.append(el("p", "event", `${text} · ${when(item.at)}`));
  }
}

function chosenAgents() {
  const names = [...document.querySelectorAll("#agent-picks input[type=checkbox]:checked")].map((box) => box.value);
  const other = document.querySelector("#other-agent")?.value.trim();
  if (other) names.push(other);
  return names;
}

let picksReady = false;

function fillAgentPicks(agents) {
  const saved = new Set(agents || []);
  if (saved.has("Grok Build")) saved.add("Cursor");
  if (picksReady || !saved.size) return;
  picksReady = true;
  for (const box of document.querySelectorAll("#agent-picks input[type=checkbox]")) {
    box.checked = saved.has(box.value);
  }
  const known = new Set(["Grok Build", "Claude", "Codex", "ChatGPT", "Cursor", "T3 Code", "Ghostty", "Antigravity", "Gemini", "Windsurf", "OpenCode", "Cline", "Roo Code", "Continue", "Manus"]);
  const extra = [...saved].filter((name) => !known.has(name));
  const other = document.querySelector("#other-agent");
  if (other && extra.length) other.value = extra.join(", ");
}

function fillAsks(next) {
  const setup = next?.setup || {};
  fillAgentPicks(next?.agents);
  askOther.textContent = setup.other || "";
}

async function copyAsk(node, button) {
  const label = button.textContent;
  try {
    await navigator.clipboard.writeText(node.textContent);
    button.textContent = "Copied";
  } catch {
    button.textContent = "Copy failed";
  }
  setTimeout(() => {
    button.textContent = label;
  }, 1200);
}

function render(next) {
  state = next;
  fillAsks(state);
  fillAiMenu(state.agents);
  nextPort.textContent = state.nextFree == null ? "Full" : String(state.nextFree);
  buildRows();
  renderEvents(state.events);
}

let drawn = "";

async function refresh() {
  const response = await fetch("/api/state", { cache: "no-store" });
  if (!response.ok) throw new Error("Porthold did not answer.");
  const next = await response.json();
  const key = JSON.stringify(next);
  if (key === drawn) return;
  drawn = key;
  render(next);
}

async function clearPort(item) {
  note("");
  const response = await fetch("/api/release", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ port: item.port, ai: item.claim.ai, force: true }),
  });
  const data = await response.json();
  note(data.message || data.error, data.ok ? "ok" : "error");
  drawn = "";
  await refresh();
}

function renderRules() {
  tabs.replaceChildren();
  for (const rule of rules) {
    const button = el("button", "", rule.installed ? `${rule.label} · installed` : rule.label);
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", rule.id === activeRule ? "true" : "false");
    button.addEventListener("click", () => {
      activeRule = rule.id;
      renderRules();
    });
    tabs.append(button);
  }
  const current = rules.find((rule) => rule.id === activeRule) || rules[0];
  if (!current) return;
  ruleView.textContent = current.content.replace(/^---[\s\S]*?---\n+/, "");
  rulePath.textContent = current.installed ? `Installed at ${current.file}` : `Will install at ${current.file}`;
}

async function loadRules() {
  const response = await fetch("/api/rules", { cache: "no-store" });
  const data = await response.json();
  rules = data.rules || [];
  renderRules();
}

function rowValue(item, key) {
  if (key === "port") return item.port;
  if (key === "status") return STATUS_RANK[item.status];
  if (key === "ai") return String(item.claim?.ai || item.owner?.ai || item.owner?.purpose || "").toLowerCase();
  if (key === "project") return String(item.claim?.project || item.owner?.project || item.owner?.purpose || "").toLowerCase();
  if (key === "since") return item.claim?.claimedAt || "";
  return item.port;
}

function compareRows(a, b) {
  const left = rowValue(a, sortKey);
  const right = rowValue(b, sortKey);
  let order = 0;
  if (left < right) order = -1;
  else if (left > right) order = 1;
  else order = a.port - b.port;
  return sortDir === "descending" ? -order : order;
}

function setSort(key) {
  if (sortKey === key) sortDir = sortDir === "ascending" ? "descending" : "ascending";
  else {
    sortKey = key;
    sortDir = key === "status" ? "descending" : "ascending";
  }
  for (const button of document.querySelectorAll(".head [data-sort]")) {
    button.setAttribute("aria-sort", button.dataset.sort === sortKey ? sortDir : "none");
  }
  viewport.scrollTop = 0;
  buildRows();
}

function setHeld(next) {
  heldOnly = next;
  showAll.setAttribute("aria-pressed", next ? "false" : "true");
  showHeld.setAttribute("aria-pressed", next ? "true" : "false");
  viewport.scrollTop = 0;
  buildRows();
}

document.querySelector("#copy-other").addEventListener("click", () => copyAsk(askOther, document.querySelector("#copy-other")));
fillAsks(null);
fillAiMenu();

aiButton.addEventListener("click", () => {
  if (aiMenu.hidden) openAiMenu();
  else closeAiMenu();
});
aiMenu.addEventListener("click", (event) => {
  event.stopPropagation();
  const option = event.target.closest("[role=option]");
  if (!option) return;
  setAi(option.dataset.ai);
  closeAiMenu();
  aiButton.focus();
});
aiButton.addEventListener("keydown", (event) => {
  if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    openAiMenu();
  }
});
aiMenu.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    closeAiMenu();
    aiButton.focus();
  } else if (event.key === "ArrowDown") {
    event.preventDefault();
    moveAi(1);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    moveAi(-1);
  } else if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    const option = document.activeElement?.closest?.("[role=option]");
    if (option) setAi(option.dataset.ai);
    closeAiMenu();
    aiButton.focus();
  }
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".ai-pick")) closeAiMenu();
});

for (const button of document.querySelectorAll(".head [data-sort]")) {
  button.setAttribute("aria-sort", button.dataset.sort === "port" ? "ascending" : "none");
  button.addEventListener("click", () => setSort(button.dataset.sort));
}
showAll.addEventListener("click", () => setHeld(false));
showHeld.addEventListener("click", () => setHeld(true));
filterInput.addEventListener("input", () => {
  viewport.scrollTop = 0;
  buildRows();
});
viewport.addEventListener("scroll", schedulePaint, { passive: true });
window.addEventListener("resize", schedulePaint);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  note("");
  const project = projectInput.value.trim();
  if (!project) {
    note("Give it a project name.", "error");
    projectInput.focus();
    return;
  }
  const port = portInput.value.trim();
  const response = await fetch("/api/claim", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ai: aiInput.value, project, purpose: purposeInput.value.trim(), port: port || undefined }),
  });
  const data = await response.json();
  note(data.message || data.error, data.ok ? "ok" : "error");
  if (data.ok) {
    projectInput.value = "";
    purposeInput.value = "";
    portInput.value = "";
    drawn = "";
    await refresh();
    const index = rows.findIndex((item) => item.port === data.port);
    if (index >= 0) viewport.scrollTop = index * ROW;
  }
});

installButton.addEventListener("click", async () => {
  installButton.disabled = true;
  installButton.textContent = "Installing";
  try {
    const agents = chosenAgents();
    if (!agents.length) throw new Error("Choose which agents use this computer.");
    const response = await fetch("/api/install-rules", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ agents }),
    });
    const data = await response.json();
    if (!data.ok) throw new Error(data.error || "Install failed.");
    rules = data.rules || [];
    renderRules();
    const installed = data.app ? "Rules are installed on this computer." : "Rules are installed on this computer.";
    note(installed, "ok");
  } catch (error) {
    note(error.message, "error");
  } finally {
    installButton.disabled = false;
    installButton.textContent = "Install on this computer";
  }
});

const updateBanner = document.querySelector("#update-banner");
const updateDialog = document.querySelector("#update-dialog");
const updateForm = document.querySelector("#update-form");
const updatePassword = document.querySelector("#update-password");
const updateNote = document.querySelector("#update-note");
const updateOpen = document.querySelector("#update-open");
const updateCancel = document.querySelector("#update-cancel");

async function checkForUpdate() {
  try {
    const response = await fetch("/api/update");
    const data = await response.json();
    updateBanner.hidden = !data.available;
  } catch {
    updateBanner.hidden = true;
  }
}

updateOpen.addEventListener("click", () => {
  updateNote.textContent = "";
  updatePassword.value = "";
  updateDialog.showModal();
  updatePassword.focus();
});
updateCancel.addEventListener("click", () => updateDialog.close());
updateForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = updatePassword.value;
  if (!password) {
    updateNote.textContent = "Please type in your password to update the app.";
    updateNote.className = "form-note error";
    return;
  }
  updateNote.textContent = "Updating…";
  updateNote.className = "form-note";
  try {
    const response = await fetch("/api/update", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await response.json();
    if (!data.ok) throw new Error(data.error || "Please type in your password to update the app.");
    updateNote.textContent = data.message || "Porthold is updated.";
    updateNote.className = "form-note";
    if (data.updated) setTimeout(() => location.reload(), 1200);
    else updateDialog.close();
  } catch (error) {
    updateNote.textContent = error.message;
    updateNote.className = "form-note error";
  }
});

const connectDialog = document.querySelector("#connect-dialog");
const connectList = document.querySelector("#connect-list");
const connectNote = document.querySelector("#connect-note");
const connectAllButton = document.querySelector("#connect-all");
const connectOpen = document.querySelector("#connect-open");

let mcpSnippet = null;

function renderConnect(board) {
  connectList.replaceChildren();
  mcpSnippet = board.snippet || mcpSnippet;
  const jsonView = document.querySelector("#mcp-json");
  if (jsonView && mcpSnippet) jsonView.textContent = JSON.stringify(mcpSnippet.json, null, 2);
  for (const agent of board.agents || []) {
    const row = el("div", "connect-row");
    const name = el("strong", "", agent.label);
    const found = el("span", `connect-pill${agent.found ? " found" : ""}`, agent.found ? "Found here" : "Not found yet");
    const status = el("span", `connect-pill${agent.connected ? " on" : ""}`, agent.connected ? "Connected" : "Needs connect");
    row.append(name, found, status);
    connectList.append(row);
  }
}

async function loadConnect(openIfNew) {
  const response = await fetch("/api/connect", { cache: "no-store" });
  const board = await response.json();
  renderConnect(board);
  if (openIfNew && !board.seen) connectDialog.showModal();
  return board;
}

connectOpen.addEventListener("click", () => {
  connectNote.textContent = "";
  loadConnect(false).then(() => connectDialog.showModal()).catch(() => {
    connectNote.textContent = "Porthold could not read the AI connections.";
    connectNote.className = "form-note error";
    connectDialog.showModal();
  });
});

connectAllButton.addEventListener("click", async () => {
  connectAllButton.disabled = true;
  connectAllButton.textContent = "Connecting";
  connectNote.textContent = "";
  connectNote.className = "form-note";
  try {
    const response = await fetch("/api/connect", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    const board = await response.json();
    if (!board.ok) throw new Error(board.error || "Could not connect the AIs.");
    renderConnect(board);
    const ready = (board.agents || []).filter((agent) => agent.connected).length;
    connectNote.textContent = `${ready} of ${(board.agents || []).length} AIs are connected on this computer.`;
    connectNote.className = "form-note ok";
    loadRules().catch(() => {});
  } catch (error) {
    connectNote.textContent = error.message;
    connectNote.className = "form-note error";
  } finally {
    connectAllButton.disabled = false;
    connectAllButton.textContent = "Connect all";
  }
});

document.querySelector("#custom-add").addEventListener("click", async () => {
  const label = document.querySelector("#custom-agent").value.trim();
  const mcpFile = document.querySelector("#custom-mcp-file").value.trim();
  connectNote.textContent = "";
  connectNote.className = "form-note";
  try {
    if (!label) throw new Error("Name the coding agent.");
    const response = await fetch("/api/connect/custom", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ label, mcpFile }),
    });
    const board = await response.json();
    if (!board.ok) throw new Error(board.error || "Could not add that coding agent.");
    renderConnect(board);
    document.querySelector("#custom-agent").value = "";
    document.querySelector("#custom-mcp-file").value = "";
    connectNote.textContent = `${label} is connected on this computer.`;
    connectNote.className = "form-note ok";
    fillAiMenu(board.agents?.map((agent) => agent.label));
    loadRules().catch(() => {});
  } catch (error) {
    connectNote.textContent = error.message;
    connectNote.className = "form-note error";
  }
});

document.querySelector("#copy-mcp-json").addEventListener("click", () => {
  copyAsk(document.querySelector("#mcp-json"), document.querySelector("#copy-mcp-json"));
});
document.querySelector("#copy-mcp-url").addEventListener("click", async () => {
  const button = document.querySelector("#copy-mcp-url");
  const label = button.textContent;
  try {
    await navigator.clipboard.writeText(mcpSnippet?.url || "http://127.0.0.1:24767/mcp");
    button.textContent = "Copied";
  } catch {
    button.textContent = "Copy failed";
  }
  setTimeout(() => {
    button.textContent = label;
  }, 1200);
});

connectDialog.addEventListener("close", () => {
  fetch("/api/connect/seen", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => {});
});

refresh().catch(() => {
  summary.textContent = "Porthold isn't answering.";
});
checkForUpdate().catch(() => {});
loadRules().catch(() => {
  ruleView.textContent = "Could not load the rules.";
});
loadConnect(true).catch(() => {});
setInterval(() => {
  refresh().catch(() => {});
}, 2000);
