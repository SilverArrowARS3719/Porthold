import { detectOS, downloadLabel, requestedOS } from "./os.js";

const detected = detectOS({
  userAgent: navigator.userAgent,
  platform: navigator.platform,
  uaPlatform: navigator.userAgentData?.platform || "",
});
const os = requestedOS(location.search, detected);

for (const link of document.querySelectorAll("[data-download]")) {
  link.href = "download.html";
  link.removeAttribute("download");
  link.textContent = downloadLabel(os);
}

for (const card of document.querySelectorAll("[data-choice]")) {
  card.classList.toggle("match", card.dataset.choice === os);
}

async function copyText(text, button) {
  const label = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
  } catch {
    button.textContent = "Copy failed";
  }
  setTimeout(() => {
    button.textContent = label;
  }, 1400);
}

for (const button of document.querySelectorAll("[data-copy]")) {
  button.addEventListener("click", () => {
    const target = document.querySelector(button.getAttribute("data-copy"));
    copyText((target?.textContent || button.getAttribute("data-copy-text") || "").trim(), button);
  });
}
