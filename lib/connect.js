import os from "node:os";
import path from "node:path";

export const CONNECT_AGENTS = [
  "Grok Build",
  "Claude",
  "Codex",
  "ChatGPT",
  "Cursor",
  "T3 Code",
  "Ghostty",
  "Antigravity",
  "Gemini",
  "Windsurf",
  "OpenCode",
  "Cline",
  "Roo Code",
  "Continue",
  "Manus",
];

function homeDir(home) {
  return home || os.homedir();
}

function grokRule(home) {
  return {
    id: "grok",
    rel: [".cursor", "rules", "localhost-keepr.mdc"],
    file: path.join(home, ".cursor", "rules", "localhost-keepr.mdc"),
    mode: "overwrite",
    grok: true,
  };
}

function sharedAgents(home) {
  return {
    id: "shared",
    rel: [".agents", "AGENTS.md"],
    file: path.join(home, ".agents", "AGENTS.md"),
    mode: "block",
  };
}

function claudeFile(home) {
  return {
    id: "claude",
    rel: [".claude", "CLAUDE.md"],
    file: path.join(home, ".claude", "CLAUDE.md"),
    mode: "block",
  };
}

function claudeRule(home) {
  return {
    id: "claude-rule",
    rel: [".claude", "rules", "porthold.md"],
    file: path.join(home, ".claude", "rules", "porthold.md"),
    mode: "overwrite",
  };
}

function codexFile(home) {
  return {
    id: "codex",
    rel: [".codex", "AGENTS.md"],
    file: path.join(home, ".codex", "AGENTS.md"),
    mode: "block",
  };
}

function geminiAgents(home) {
  return {
    id: "gemini-agents",
    rel: [".gemini", "AGENTS.md"],
    file: path.join(home, ".gemini", "AGENTS.md"),
    mode: "block",
  };
}

function geminiFile(home) {
  return {
    id: "gemini",
    rel: [".gemini", "GEMINI.md"],
    file: path.join(home, ".gemini", "GEMINI.md"),
    mode: "block",
  };
}

const TARGETS = {
  "Grok Build": (home) => [grokRule(home), sharedAgents(home)],
  Cursor: (home) => [grokRule(home), sharedAgents(home)],
  Claude: (home) => [claudeFile(home), claudeRule(home)],
  Codex: (home) => [codexFile(home)],
  ChatGPT: (home) => [codexFile(home), sharedAgents(home)],
  "T3 Code": (home) => [
    sharedAgents(home),
    claudeFile(home),
    claudeRule(home),
    codexFile(home),
    grokRule(home),
    geminiAgents(home),
    {
      id: "opencode",
      rel: [".config", "opencode", "AGENTS.md"],
      file: path.join(home, ".config", "opencode", "AGENTS.md"),
      mode: "block",
    },
  ],
  Ghostty: (home) => [sharedAgents(home)],
  Antigravity: (home) => [
    geminiAgents(home),
    geminiFile(home),
    {
      id: "antigravity-config-agents",
      rel: [".gemini", "config", "AGENTS.md"],
      file: path.join(home, ".gemini", "config", "AGENTS.md"),
      mode: "block",
    },
    {
      id: "antigravity-config-gemini",
      rel: [".gemini", "config", "GEMINI.md"],
      file: path.join(home, ".gemini", "config", "GEMINI.md"),
      mode: "block",
    },
    {
      id: "antigravity-rule",
      rel: [".gemini", "config", "rules", "porthold.md"],
      file: path.join(home, ".gemini", "config", "rules", "porthold.md"),
      mode: "overwrite",
      frontmatter: true,
    },
  ],
  Gemini: (home) => [geminiFile(home), geminiAgents(home)],
  Windsurf: (home) => [
    {
      id: "windsurf",
      rel: [".codeium", "windsurf", "memories", "global_rules.md"],
      file: path.join(home, ".codeium", "windsurf", "memories", "global_rules.md"),
      mode: "block",
    },
  ],
  OpenCode: (home) => [
    {
      id: "opencode",
      rel: [".config", "opencode", "AGENTS.md"],
      file: path.join(home, ".config", "opencode", "AGENTS.md"),
      mode: "block",
    },
    sharedAgents(home),
  ],
  Cline: (home) => [
    {
      id: "cline",
      rel: ["Documents", "Cline", "Rules", "porthold.md"],
      file: path.join(home, "Documents", "Cline", "Rules", "porthold.md"),
      mode: "overwrite",
    },
    {
      id: "cline-home",
      rel: [".cline", "rules", "porthold.md"],
      file: path.join(home, ".cline", "rules", "porthold.md"),
      mode: "overwrite",
    },
  ],
  "Roo Code": (home) => [
    {
      id: "roo",
      rel: [".roo", "rules", "porthold.md"],
      file: path.join(home, ".roo", "rules", "porthold.md"),
      mode: "overwrite",
    },
  ],
  Continue: (home) => [
    {
      id: "continue",
      rel: [".continue", "rules", "porthold.md"],
      file: path.join(home, ".continue", "rules", "porthold.md"),
      mode: "overwrite",
    },
  ],
  Manus: (home) => [
    {
      id: "manus",
      rel: [".manus", "AGENTS.md"],
      file: path.join(home, ".manus", "AGENTS.md"),
      mode: "block",
    },
    {
      id: "manus-rule",
      rel: [".porthold", "agents", "manus.md"],
      file: path.join(home, ".porthold", "agents", "manus.md"),
      mode: "overwrite",
    },
    sharedAgents(home),
  ],
};

export function extraCodexOverride(home = os.homedir()) {
  return path.join(homeDir(home), ".codex", "AGENTS.override.md");
}

export function targetsFor(label, home = os.homedir()) {
  const root = homeDir(home);
  const known = TARGETS[label];
  if (known) return known(root).map((item) => ({ ...item, label }));
  const slug = String(label || "agent")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "agent";
  return [
    {
      id: slug,
      label,
      rel: [".porthold", "agents", `${slug}.md`],
      file: path.join(root, ".porthold", "agents", `${slug}.md`),
      mode: "overwrite",
    },
    { ...sharedAgents(root), label },
  ];
}

export function allTargets(agents, home = os.homedir()) {
  const wanted = Array.isArray(agents) && agents.length ? agents : CONNECT_AGENTS;
  const seen = new Set();
  const out = [];
  for (const label of wanted) {
    for (const item of targetsFor(label, home)) {
      const key = item.file.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

export function primaryTarget(label, home = os.homedir()) {
  return targetsFor(label, home)[0];
}
