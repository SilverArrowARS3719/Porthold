import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function exists(file) {
  try {
    return fs.existsSync(file);
  } catch {
    return false;
  }
}

function roaming(home) {
  if (path.resolve(home) === path.resolve(os.homedir()) && process.env.APPDATA) return process.env.APPDATA;
  if (process.platform === "win32") return path.join(home, "AppData", "Roaming");
  if (process.platform === "darwin") return path.join(home, "Library", "Application Support");
  return path.join(home, ".config");
}

export function foundOnComputer(label, home = os.homedir()) {
  const root = home || os.homedir();
  const app = roaming(root);
  const marks = {
    "Grok Build": [path.join(root, ".cursor"), path.join(app, "Cursor")],
    Cursor: [path.join(root, ".cursor"), path.join(app, "Cursor")],
    Claude: [path.join(root, ".claude"), path.join(root, ".claude.json"), path.join(app, "Claude")],
    Codex: [path.join(root, ".codex")],
    ChatGPT: [path.join(root, ".codex"), path.join(app, "ChatGPT")],
    "T3 Code": [path.join(root, ".t3"), path.join(app, "T3 Code"), path.join(root, ".agents")],
    Ghostty: [path.join(root, ".config", "ghostty"), path.join(app, "Ghostty")],
    Antigravity: [path.join(root, ".gemini", "antigravity"), path.join(root, ".gemini", "config"), path.join(app, "Antigravity")],
    Gemini: [path.join(root, ".gemini")],
    Windsurf: [path.join(root, ".codeium", "windsurf"), path.join(app, "Windsurf")],
    OpenCode: [path.join(root, ".config", "opencode")],
    Cline: [path.join(root, ".cline"), path.join(root, "Documents", "Cline")],
    "Roo Code": [path.join(root, ".roo")],
    Continue: [path.join(root, ".continue")],
    Manus: [path.join(root, ".manus"), path.join(root, ".config", "manus"), path.join(app, "Manus")],
  };
  return (marks[label] || []).some((item) => exists(item));
}
