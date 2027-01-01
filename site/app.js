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
