(function () {
  var hay = ((navigator.userAgentData && navigator.userAgentData.platform) || "") + " " + navigator.platform + " " + navigator.userAgent;
  var os = /windows|win32|win64/i.test(hay) ? "windows" : /mac|iphone|ipad|ipod/i.test(hay) ? "mac" : "other";
  var asked = new URLSearchParams(location.search).get("os");
  if (asked === "mac" || asked === "windows" || asked === "other") os = asked;
  var label = os === "mac" ? "Get Mac install steps" : os === "windows" ? "Get Windows install steps" : "Get install steps";
  document.querySelectorAll("[data-download]").forEach(function (link) {
    link.textContent = label;
    link.href = "download.html";
    link.removeAttribute("download");
  });
})();
