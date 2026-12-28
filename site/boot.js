(function () {
  var hay = ((navigator.userAgentData && navigator.userAgentData.platform) || "") + " " + navigator.platform + " " + navigator.userAgent;
  var os = /windows|win32|win64/i.test(hay) ? "windows" : /mac|iphone|ipad|ipod/i.test(hay) ? "mac" : "other";
  var asked = new URLSearchParams(location.search).get("os");
  if (asked === "mac" || asked === "windows" || asked === "other") os = asked;
  var label = os === "mac" ? "Download for Mac" : os === "windows" ? "Download for Windows" : "Download";
  var href = os === "mac" ? "downloads/Porthold-Mac.zip" : os === "windows" ? "downloads/Porthold-Windows.zip" : "download.html";
  var file = href.split("/").pop();
  document.querySelectorAll("[data-download]").forEach(function (link) {
    link.textContent = label;
    link.href = href;
    if (os === "other") link.removeAttribute("download");
    else link.setAttribute("download", file);
  });
})();
