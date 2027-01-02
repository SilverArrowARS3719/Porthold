// Every project port from 3000 through 9999. Porthold reads this range as one sheet.
export const PORT_MIN = 3000;
export const PORT_MAX = 9999;

export function inRange(port) {
  return Number.isInteger(port) && port >= PORT_MIN && port <= PORT_MAX;
}

// One AI may hold this many logged ports on this computer.
export const MAX_PORTS_PER_AI = 3;

export const HINTS = {
  3000: "Next.js, React, a lot of Node apps",
  3001: "Usual fallback for 3000",
  4173: "Vite preview",
  4200: "Angular",
  4321: "Astro",
  5000: "Flask. On a Mac, AirPlay often holds this.",
  5173: "Vite",
  5174: "Usual fallback for Vite",
  5500: "Live Server",
  8000: "Django and Python",
  8080: "Generic web servers",
  8888: "Jupyter",
  9000: "PHP and other dev servers",
};

// Porthold itself stays outside the sheet so a project never takes its address.
export const PORTHOLD_PORT = 24767;

// Public GitHub repo. The page turns this into the download link.
export const REPO_URL = "https://github.com/SilverArrowARS3719/Porthold";
export const REPO_ZIP = "https://github.com/SilverArrowARS3719/Porthold/archive/refs/heads/main.zip";

// The download website lives in this repo. The app reads version.json from there.
export const WEBSITE_REPO = "https://github.com/SilverArrowARS3719/Porthold-Website";
export const UPDATE_FEED = "https://raw.githubusercontent.com/SilverArrowARS3719/Porthold-Website/main/version.json";

export const RESERVE_MS = 3 * 60 * 1000;
export const DOWN_MS = 8 * 1000;

export const PLATFORM_LABEL = {
  win32: "Windows",
  darwin: "Mac",
  linux: "Linux",
};
