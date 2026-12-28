export function detectOS({ userAgent = "", platform = "", uaPlatform = "" } = {}) {
  const hay = `${uaPlatform} ${platform} ${userAgent}`;
  if (/windows|win32|win64/i.test(hay)) return "windows";
  if (/mac|iphone|ipad|ipod/i.test(hay)) return "mac";
  return "other";
}

export function requestedOS(search, detected) {
  const asked = new URLSearchParams(search).get("os");
  if (asked === "mac" || asked === "windows" || asked === "other") return asked;
  return detected;
}

export function downloadLabel(os) {
  if (os === "mac") return "Download for Mac";
  if (os === "windows") return "Download for Windows";
  return "Download";
}
