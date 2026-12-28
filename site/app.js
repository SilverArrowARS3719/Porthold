import { detectOS, downloadLabel, requestedOS } from "./os.js";

const detected = detectOS({
  userAgent: navigator.userAgent,
  platform: navigator.platform,
  uaPlatform: navigator.userAgentData?.platform || "",
});
const os = requestedOS(location.search, detected);

async function loadManifest() {
  try {
    const response = await fetch("downloads/manifest.json", { cache: "no-store" });
    if (response.ok) return response.json();
  } catch {
    // The page still has the default zip links.
  }
  return {
    mac: { file: "Porthold-Mac.zip", label: "Mac", kind: "zip" },
    windows: { file: "Porthold-Windows.zip", label: "Windows", kind: "zip" },
  };
}

function fileHref(entry) {
  return `downloads/${entry.file}`;
}

function applyDownload(link, osName, manifest) {
  if (osName === "mac") {
    link.href = fileHref(manifest.mac);
    link.setAttribute("download", manifest.mac.file);
    link.textContent = downloadLabel("mac");
    return;
  }
  if (osName === "windows") {
    link.href = fileHref(manifest.windows);
    link.setAttribute("download", manifest.windows.file);
    link.textContent = downloadLabel("windows");
    return;
  }
  link.href = "download.html";
  link.removeAttribute("download");
  link.textContent = downloadLabel("other");
}

const manifest = await loadManifest();

for (const link of document.querySelectorAll("[data-download]")) {
  applyDownload(link, os, manifest);
}

const macLink = document.querySelector("[data-mac-file]");
if (macLink) {
  macLink.href = fileHref(manifest.mac);
  macLink.setAttribute("download", manifest.mac.file);
  const note = document.querySelector("[data-mac-note]");
  if (note && manifest.mac.kind === "dmg") {
    note.textContent = "Open the disk image, then run Install Porthold. Porthold.app goes in Applications inside the home directory.";
  }
}

const windowsLink = document.querySelector("[data-windows-file]");
if (windowsLink) {
  windowsLink.href = fileHref(manifest.windows);
  windowsLink.setAttribute("download", manifest.windows.file);
}

for (const card of document.querySelectorAll("[data-choice]")) {
  card.classList.toggle("match", card.dataset.choice === os);
}

if (document.body.classList.contains("auto-download") && (os === "mac" || os === "windows")) {
  const entry = os === "mac" ? manifest.mac : manifest.windows;
  const auto = document.createElement("a");
  auto.href = fileHref(entry);
  auto.download = entry.file;
  auto.hidden = true;
  document.body.append(auto);
  auto.click();
}
